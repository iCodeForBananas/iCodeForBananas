/**
 * Tags the app's JSX for the tracker (packages/ui-tracker, set up in
 * app/analytics/_lib/tracker.ts):
 *
 *   data-track       on every clickable element: a click step in a journey
 *   data-track-view  on every view: each page's outermost element, and every
 *                    section, form, nav, aside, dialog, popover and menu,
 *                    recorded as seen when it comes on screen
 *
 *   node scripts/tag-clicks.mjs          tag everything untagged
 *   node scripts/tag-clicks.mjs --check  list untagged elements, exit 1 if any
 *
 * A name is `<scope>.<what>`: the scope from the file's path
 * (app/music/songwriter/TopBar.tsx -> songwriter.top-bar), the rest from the
 * element's aria-label, title, static text, href, placeholder, name or click
 * handler, in that order. Elements that already carry data-track are left
 * alone, so a hand-picked name survives later runs. Edits are inserted on the
 * tag's own line, so a file keeps its line endings.
 */
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

// fileURLToPath rather than .pathname, which reads "/C:/…" on Windows.
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const APP = join(ROOT, "app");
const CHECK = process.argv.includes("--check");

/** Wrappers that spread caller props onto the real element: the caller names it. */
/** app/<workspace>/<tool>: the workspace folder is not part of a name, so names read as before the split. */
const WORKSPACE_DIRS = ["music", "workout", "trading", "education"];
const SKIP_DIRS = [join(APP, "components", "ui"), join(APP, "api"), join(APP, "og")];

const ALWAYS = new Set(["button", "a", "Link", "select", "textarea", "summary", "Button", "ToggleButton", "IconButton"]);
const HANDLERS = new Set(["onClick", "onPointerDown", "onPointerUp", "onMouseDown", "onDoubleClick", "onTap"]);
/** Containers whose appearance is a step worth reporting. */
const VIEW_TAGS = new Set(["section", "main", "aside", "nav", "form", "dialog"]);
const VIEW_COMPONENTS = /^(Dialog|AlertDialog|Popover|DropdownMenu|HoverCard|ContextMenu)\.Content$/;
const VIEW_ROLES = new Set(["dialog", "alertdialog", "region", "menu", "tabpanel"]);
/** Files whose default export is a whole page. */
const PAGE_FILE = /(^|\/)(page|page-client)\.tsx$|(Content|App|Page|Client)\.tsx$/;
const ROLES = new Set(["button", "link", "tab", "menuitem", "menuitemradio", "menuitemcheckbox", "option", "switch", "checkbox", "radio", "slider"]);

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (SKIP_DIRS.includes(p)) continue;
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx") && !p.endsWith(".test.tsx")) out.push(p);
  }
  return out;
}

export function slug(text) {
  return String(text)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .split("-")
    .slice(0, 5)
    .join("-")
    .replace(/(-(the|a|an|for|of|and|or|with))+$/, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

/** app/music/songwriter/[id]/edit/page-client.tsx -> songwriter.edit */
export function scopeOf(relPath) {
  const parts = relPath
    .replace(/\.tsx$/, "")
    .split(/[\\/]/)
    .filter((p, i) => !(i === 1 && WORKSPACE_DIRS.includes(p)))
    .filter((p) => p !== "app" && p !== "components" && p !== "lib" && !p.startsWith("_") && !/^\[.*\]$/.test(p) && !/^\(.*\)$/.test(p));
  const last = parts[parts.length - 1];
  if (/^(page|page-client|layout|index)$/.test(last) || parts.length > 1 && /(Content|App|Page|Client)$/.test(last) && slug(last).startsWith(slug(parts[parts.length - 2]))) {
    parts.pop();
  }
  const s = parts.map(slug).filter((p, i, all) => p && p !== all[i - 1]);
  return (s.length ? s : ["home"]).join(".");
}

function tagName(node) {
  return node.tagName.getText();
}

function attrs(node) {
  const map = new Map();
  for (const a of node.attributes.properties) {
    if (ts.isJsxAttribute(a)) map.set(a.name.getText(), a.initializer);
  }
  return map;
}

/** A string literal attribute's value, or null. */
function literal(init) {
  if (!init) return null;
  if (ts.isStringLiteral(init)) return init.text;
  if (ts.isJsxExpression(init) && init.expression) {
    const e = init.expression;
    if (ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e)) return e.text;
    if (ts.isTemplateExpression(e)) return e.head.text || null;
  }
  return null;
}

function isInteractive(node, a) {
  const name = tagName(node);
  if (ALWAYS.has(name)) return true;
  if (name === "input") return literal(a.get("type")) !== "hidden";
  if ([...a.keys()].some((k) => HANDLERS.has(k))) return true;
  const role = literal(a.get("role"));
  return !!role && ROLES.has(role);
}

/** The text a person sees inside the element, when it is written out in the JSX. */
function staticText(node) {
  const parent = node.parent;
  if (!ts.isJsxElement(parent)) return "";
  let text = "";
  const visit = (n) => {
    if (ts.isJsxText(n)) text += ` ${n.getText()}`;
    else if (ts.isJsxExpression(n) && n.expression && ts.isStringLiteral(n.expression)) text += ` ${n.expression.text}`;
    else ts.forEachChild(n, visit);
  };
  parent.children.forEach(visit);
  return text.replace(/\s+/g, " ").trim();
}

/** handleSave -> save; () => setOpen(true) -> set-open; onPick -> pick. */
function handlerName(init) {
  if (!init || !ts.isJsxExpression(init) || !init.expression) return null;
  let e = init.expression;
  const trim = (n) => n.replace(/^(handle|on|set)(?=[A-Z])/, "");
  const calleeName = (c) => {
    if (ts.isIdentifier(c)) return c.text;
    if (ts.isPropertyAccessExpression(c)) return c.name.text;
    return null;
  };
  if (ts.isIdentifier(e) || ts.isPropertyAccessExpression(e)) return trim(calleeName(e));
  if (ts.isArrowFunction(e) || ts.isFunctionExpression(e)) {
    let body = e.body;
    if (ts.isBlock(body)) {
      const first = body.statements.find((s) => ts.isExpressionStatement(s) || ts.isIfStatement(s));
      if (!first) return null;
      body = ts.isExpressionStatement(first) ? first.expression : first.expression;
    }
    while (ts.isVoidExpression(body) || ts.isParenthesizedExpression(body) || ts.isAwaitExpression(body)) body = body.expression;
    if (ts.isCallExpression(body)) {
      const n = calleeName(body.expression);
      return n && !["preventDefault", "stopPropagation"].includes(n) ? trim(n) : null;
    }
    if (ts.isBinaryExpression(body) && ts.isCallExpression(body.right)) return trim(calleeName(body.right.expression) ?? "") || null;
  }
  return null;
}

function isView(node, a) {
  const name = tagName(node);
  if (VIEW_TAGS.has(name) || VIEW_COMPONENTS.test(name)) return true;
  const role = literal(a.get("role"));
  return !!role && VIEW_ROLES.has(role);
}

/** The first heading written out inside the element, if any. */
function headingText(node) {
  const parent = node.parent;
  if (!ts.isJsxElement(parent)) return "";
  let found = "";
  const visit = (n) => {
    if (found) return;
    if (ts.isJsxElement(n)) {
      const t = n.openingElement.tagName.getText();
      if (/^(h[1-4]|Heading|Dialog\.Title|AlertDialog\.Title)$/.test(t)) {
        found = staticText(n.openingElement);
        if (found) return;
      }
    }
    ts.forEachChild(n, visit);
  };
  parent.children.forEach(visit);
  return found;
}

function viewNameFor(node, a, isPageRoot) {
  const labelledBy = literal(a.get("aria-labelledby"));
  const candidates = [
    literal(a.get("aria-label")),
    labelledBy && labelledBy.replace(/[-_](h|heading|title|label)$/i, ""),
    headingText(node),
    literal(a.get("title")),
    literal(a.get("id")),
    isPageRoot ? "page" : null,
    tagName(node).replace(/\.Content$/, ""),
  ];
  for (const c of candidates) {
    const s = c && slug(c);
    if (s) return s;
  }
  return "view";
}

/** The outermost intrinsic element a page file's default export returns. */
function pageRoot(sf, rel) {
  if (!PAGE_FILE.test(rel)) return null;
  let fn = null;
  let exportedName = null;
  for (const st of sf.statements) {
    if (ts.isFunctionDeclaration(st) && st.modifiers?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)) fn = st;
    if (ts.isExportAssignment(st) && ts.isIdentifier(st.expression)) exportedName = st.expression.text;
  }
  if (!fn && exportedName) fn = sf.statements.find((st) => ts.isFunctionDeclaration(st) && st.name?.text === exportedName) ?? null;
  if (!fn?.body) return null;
  // The last top-level return: early returns are loading and error states.
  const ret = [...fn.body.statements].reverse().find((st) => ts.isReturnStatement(st) && st.expression);
  let e = ret?.expression;
  while (e && ts.isParenthesizedExpression(e)) e = e.expression;
  while (e && ts.isJsxFragment(e)) e = e.children.find((c) => ts.isJsxElement(c) || ts.isJsxSelfClosingElement(c));
  if (!e) return null;
  const open = ts.isJsxElement(e) ? e.openingElement : ts.isJsxSelfClosingElement(e) ? e : null;
  return open && /^[a-z]/.test(open.tagName.getText()) && !/^(script|style|link|meta)$/.test(open.tagName.getText()) ? open : null;
}

function nameFor(node, a) {
  const tag = tagName(node);
  const candidates = [
    literal(a.get("aria-label")),
    literal(a.get("title")),
    staticText(node),
    (() => {
      const href = literal(a.get("href"));
      if (href == null) return null;
      return href === "/" ? "home" : href.split(/[/?#]/).filter(Boolean).pop();
    })(),
    literal(a.get("placeholder")),
    literal(a.get("name")),
    literal(a.get("id")),
    handlerName(a.get("onClick")) ?? handlerName(a.get("onPointerDown")) ?? handlerName(a.get("onChange")),
    tag === "input" ? `${literal(a.get("type")) ?? "text"}-input` : null,
  ];
  for (const c of candidates) {
    const s = c && slug(c);
    if (s) return s;
  }
  return slug(tag) || "element";
}

function processFile(path, write = !CHECK) {
  const rel = relative(ROOT, path).split(sep).join("/");
  const source = readFileSync(path, "utf8");
  const sf = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const scope = scopeOf(rel);
  const used = new Map();
  const usedViews = new Map();
  const edits = [];
  // Names already chosen by hand in this file count toward uniqueness.
  for (const m of source.matchAll(/data-track=['"]([^'"]+)['"]/g)) used.set(m[1], 1);
  for (const m of source.matchAll(/data-track-view=['"]([^'"]+)['"]/g)) usedViews.set(m[1], 1);
  const root = pageRoot(sf, rel);
  const unique = (map, name) => {
    const n = map.get(name) ?? 0;
    map.set(name, n + 1);
    return n ? `${name}-${n + 1}` : name;
  };
  const insert = (node, attr, name) => {
    const at = node.typeArguments ? node.typeArguments.end + 1 : node.tagName.end;
    const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
    // A tag whose attributes start on the next line gets its own line too,
    // indented like them and with the file's own line ending there.
    const next = source.slice(at).match(/^(\r?\n)([ \t]*)\S/);
    const text = next ? `${next[1]}${next[2]}${attr}='${name}'` : ` ${attr}='${name}'`;
    edits.push({ at, text, line: line + 1, name: `${attr}=${name}` });
  };

  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const a = attrs(node);
      // asChild hands its props to the child, which is tagged in its own right.
      if (!a.has("data-track") && !a.has("asChild") && isInteractive(node, a)) {
        insert(node, "data-track", unique(used, `${scope}.${nameFor(node, a)}`));
      }
      const pageRootHere = node === root;
      if (!a.has("data-track-view") && !a.has("asChild") && (pageRootHere || isView(node, a))) {
        insert(node, "data-track-view", unique(usedViews, `${scope}.${viewNameFor(node, a, pageRootHere)}`));
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  if (!edits.length) return [];
  if (write) {
    let out = source;
    // Same position: insert the later edit first so they end up in visit order.
    for (const e of edits.map((e, i) => ({ ...e, i })).sort((x, y) => y.at - x.at || y.i - x.i)) out = out.slice(0, e.at) + e.text + out.slice(e.at);
    writeFileSync(path, out);
  }
  return edits.map((e) => `${rel}:${e.line} ${e.name}`);
}

/** Every clickable element or view without its tag, as "file:line attr=name". Writes nothing. */
export function untagged() {
  return walk(APP).flatMap((p) => processFile(p, false));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const found = walk(APP).flatMap((p) => processFile(p));
  if (CHECK) {
    for (const f of found) console.log(f);
    console.log(found.length ? `${found.length} untagged elements.` : "Every clickable element and view is tagged.");
    process.exit(found.length ? 1 : 0);
  }
  console.log(`Tagged ${found.length} elements.`);
}
