import { LangButton, useLang } from "./lang.js";
import { t } from "./lib/i18n.js";

/** BUILD_LABEL (section 4.1), which the server puts in the page; empty when unset. */
function buildLabel(): string {
  const meta = document.querySelector('meta[name="build-label"]');
  return (meta?.getAttribute("content") ?? "").trim().toLowerCase();
}

/** The bar every page starts with (R75): the brand, BUILD_LABEL's text, the link About and the language button. */
export function NavBar() {
  const { lang } = useLang();
  const label = buildLabel();
  return (
    <header className="navbar">
      <span className="navbar-start">
        <a className="brand" href="/">
          <span className="brand-mark" aria-hidden="true">
            ♣
          </span>
          <span className="brand-name">{t(lang, "title")}</span>
        </a>
        {label && <span className="build-label">{label}</span>}
      </span>
      <span className="navbar-end">
        <a className="navbar-about" href="/about">
          {t(lang, "about")}
        </a>
        <LangButton />
      </span>
    </header>
  );
}
