// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within, act } from "@testing-library/react";
import { App } from "../../src/web/App.js";
import { LangProvider } from "../../src/web/lang.js";

// BUILD_LABEL (section 4.1, R75): the server puts it in the page as <meta name="build-label">.
function setLabel(label: string | null) {
  document.querySelectorAll('meta[name="build-label"]').forEach((m) => m.remove());
  if (label === null) return;
  const meta = document.createElement("meta");
  meta.name = "build-label";
  meta.content = label;
  document.head.appendChild(meta);
}

function show(path: string) {
  window.history.pushState({}, "", path);
  return render(
    <LangProvider>
      <App />
    </LangProvider>,
  );
}

const settle = () =>
  act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
    await new Promise((r) => setTimeout(r, 0));
  });

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ email: true, turnstileSiteKey: null }))));
  vi.stubGlobal("WebSocket", class { close() {} });
});
afterEach(() => {
  cleanup();
  setLabel(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const PAGES = ["/", "/about", "/signup", "/signin", "/forgot-password", "/tables/t1", "/play/t1?token=s1"];

describe("the build label in the nav bar (R75, BUILD_LABEL)", () => {
  for (const path of PAGES) {
    it("follows the brand on " + path + ", in lowercase, outside the brand's link", async () => {
      setLabel("OA-2");
      show(path);
      await settle();
      const bar = screen.getByRole("banner");
      const brand = within(bar).getByRole("link", { name: "Guandan" });
      const label = brand.nextElementSibling as HTMLElement;
      expect(label).toBeTruthy();
      expect(label.classList.contains("build-label")).toBe(true);
      expect(label.textContent).toBe("oa-2");
      // Still only the brand, About and the language button can be used in the bar.
      expect(bar.querySelectorAll("a, button, input, select, [role]").length).toBe(3);
    });
  }

  it("reads the same in Chinese", async () => {
    setLabel("oa-2");
    show("/about");
    await settle();
    fireEvent.click(screen.getByRole("button", { name: "中文" }));
    const bar = screen.getByRole("banner");
    const brand = within(bar).getByRole("link", { name: "掼蛋" });
    expect(brand.nextElementSibling!.textContent).toBe("oa-2");
  });

  for (const label of [null, "", "   "]) {
    it("shows nothing after the brand when the label is " + JSON.stringify(label), async () => {
      setLabel(label);
      show("/");
      await settle();
      const bar = screen.getByRole("banner");
      expect(bar.querySelector(".build-label")).toBeNull();
      expect(within(bar).getByRole("link", { name: "Guandan" }).nextElementSibling).toBeNull();
    });
  }
});
