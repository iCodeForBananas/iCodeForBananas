/**
 * How a clicked element or a seen section gets its name and label. Pure
 * apart from reading attributes, so it runs against plain objects in tests.
 */

/** Anything a person can click that does something. `[data-track]` comes first, so tagged elements always count. */
export const INTERACTIVE_SELECTOR = [
  "[data-track]",
  "button",
  "a[href]",
  "summary",
  "select",
  "textarea",
  "input:not([type=hidden])",
  "label[for]",
  "[role=button]",
  "[role=link]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=menuitemradio]",
  "[role=menuitemcheckbox]",
  "[role=option]",
  "[role=switch]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=slider]",
  "[onclick]",
].join(",");

/** Lowercase words joined by hyphens, at most 40 characters. */
export function slug(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

/** Collapses whitespace and trims to `max` characters. */
export function tidy(text: string | null | undefined, max = 60): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** The minimum of an Element that naming needs. */
export interface Nameable {
  tagName: string;
  textContent: string | null;
  /** Rendered text, line breaks kept; absent outside a browser and on SVG. */
  innerText?: string;
  getAttribute(name: string): string | null;
  querySelector?(selectors: string): Nameable | null;
}

/** The first line a person reads on the element: a card's title rather than title and blurb run together. */
function visibleText(el: Nameable): string {
  const text = typeof el.innerText === "string" && el.innerText.trim() ? el.innerText : (el.textContent ?? "");
  return text.split(/\n+/).map((l) => l.trim()).find(Boolean) ?? "";
}

/** What a person would call this control: its accessible name, else its text. */
export function labelOf(el: Nameable, labelAttribute = "data-track-label"): string {
  return tidy(
    el.getAttribute(labelAttribute) ||
      el.getAttribute("aria-label") ||
      el.getAttribute("title") ||
      visibleText(el) ||
      el.getAttribute("placeholder") ||
      el.getAttribute("name") ||
      el.getAttribute("alt") ||
      el.getAttribute("value") ||
      "",
  );
}

/**
 * The event name for a control: its tag attribute if set, otherwise
 * `auto.<role>.<label>`, so untagged controls show up as work left to tag
 * rather than going missing.
 */
export function actionOf(el: Nameable, label = labelOf(el), attribute = "data-track"): string {
  const tagged = el.getAttribute(attribute);
  if (tagged) return tagged;
  const type = el.getAttribute("type");
  const role = el.getAttribute("role") || (type ? `${el.tagName}-${type}` : el.tagName);
  return `auto.${slug(role) || "element"}.${slug(label) || "unnamed"}`;
}

/** A section's label: set explicitly, its accessible name, or its first heading. Never its whole text. */
export function sectionLabelOf(el: Nameable, labelAttribute = "data-track-label"): string {
  const heading = el.querySelector?.("h1, h2, h3, h4, [role=heading]");
  return tidy(
    el.getAttribute(labelAttribute) || el.getAttribute("aria-label") || el.getAttribute("title") || (heading ? visibleText(heading) : ""),
  );
}
