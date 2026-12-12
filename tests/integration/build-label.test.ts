import { describe, it, expect, afterAll, beforeAll } from "vitest";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { startServer, type RunningServer } from "../../src/server/app.js";
import { ServerProcess, freePort } from "./process.js";
import { Cluster } from "./cluster.js";

const PAGE = '<!doctype html><html><head><meta charset="UTF-8" /><title>Guandan</title></head><body>app</body></html>';
const labelOf = (html: string) => /<meta name="build-label" content="([^"]*)"/.exec(html)?.[1] ?? null;

describe("BUILD_LABEL: the server puts the label in the app's page (section 4.1, R75)", () => {
  let dir: string;
  const servers: RunningServer[] = [];
  beforeAll(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "web-"));
    await fs.mkdir(path.join(dir, "assets"));
    await fs.writeFile(path.join(dir, "index.html"), PAGE);
    await fs.writeFile(path.join(dir, "assets", "a.html"), PAGE);
  });
  afterAll(() => Promise.all(servers.map((s) => s.close())));
  const serve = async (buildLabel?: string) => {
    const s = await startServer({ port: 0, testMode: false, webDir: dir, buildLabel });
    servers.push(s);
    return s;
  };

  it("adds the label to every page of the app, in the head", async () => {
    const s = await serve("oa-2");
    for (const p of ["/", "/about", "/play/t1?token=x", "/tables/t1"]) {
      const html = await (await fetch(s.url + p)).text();
      expect(labelOf(html)).toBe("oa-2");
      expect(html.indexOf("build-label")).toBeLessThan(html.indexOf("</head>"));
      expect(html).toContain("<body>app</body>");
    }
    // Other files are served as they are.
    expect(await (await fetch(s.url + "/assets/a.html")).text()).toBe(PAGE);
  });

  it("escapes the label, so it can't add markup to the page", async () => {
    const s = await serve('x"><script>alert(1)</script>&');
    const html = await (await fetch(s.url + "/")).text();
    expect(html).not.toContain("<script>alert");
    expect(labelOf(html)).toBe("x&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&amp;");
  });

  it("adds nothing when the label is missing or empty", async () => {
    for (const label of [undefined, "", "  "]) {
      const s = await serve(label);
      expect(await (await fetch(s.url + "/")).text()).toBe(PAGE);
    }
  });
});

describe("BUILD_LABEL from the environment", () => {
  const proc = new ServerProcess(0, { BUILD_LABEL: "oa-2", DATABASE_URL: "" });
  beforeAll(async () => {
    (proc as { port: number }).port = await freePort();
    await proc.start();
  }, 30000);
  afterAll(() => proc.stop());

  it("one server shows it", async () => {
    expect(labelOf(await (await fetch(proc.url + "/")).text())).toBe("oa-2");
  });
});

describe("BUILD_LABEL through the proxy", () => {
  const cluster = new Cluster({ BUILD_LABEL: "oa-2" });
  beforeAll(() => cluster.start(), 60000);
  afterAll(() => cluster.stop(), 20000);

  it("every copy's page has it", async () => {
    expect(labelOf(await (await fetch(cluster.url + "/about")).text())).toBe("oa-2");
    for (const c of cluster.copies) expect(labelOf(await (await fetch(c.url + "/")).text())).toBe("oa-2");
  });
});
