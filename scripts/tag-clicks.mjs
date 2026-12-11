/**
 * Adds a `data-track` name to every clickable element in the app's JSX, for
 * the Analytics workspace's click recorder (app/analytics/_components/ClickTracker.tsx).
 *
 *   node scripts/tag-clicks.mjs          tag everything untagged
 *   node scripts/tag-clicks.mjs --check  list untagged elements, exit 1 if any
 *
 * A name is `<scope>.<what>`: the scope from the file's path
 * (app/songwriter/TopBar.tsx -> songwriter.top-bar), the rest from the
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
const SKIP_DIRS = [join(APP, "components", "ui"), join(APP, "api"), join(APP, "og")];

const ALWAYS = new Set(["button", "a", "Link", "select", "textarea", "summary", "Button", "ToggleButton", "IconButton"]);
const HANDLERS = new Set(["onClick", "onPointerDown", "onPointerUp", "onMouseDown", "onDoubleClick", "onTap"]);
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

/** app/songwriter/[id]/edit/page-client.tsx -> songwriter.edit */
export function scopeOf(relPath) {
  const parts = relPath
    .replace(/\.tsx$/, "")
    .split(/[\\/]/)
    .filter((p) => p !== "app" && p !== "components" && p !== "lib" && !/^\[.*\]$/.test(p) && !/^\(.*\)$/.test(p));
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
  const edits = [];
  // Names already chosen by hand in this file count toward uniqueness.
  for (const m of source.matchAll(/data-track=['"]([^'"]+)['"]/g)) used.set(m[1], 1);

  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const a = attrs(node);
      // asChild hands its props to the child, which is tagged in its own right.
      if (!a.has("data-track") && !a.has("asChild") && isInteractive(node, a)) {
        let name = `${scope}.${nameFor(node, a)}`;
        const n = used.get(name) ?? 0;
        used.set(name, n + 1);
        if (n) name = `${name}-${n + 1}`;
        const at = node.typeArguments ? node.typeArguments.end + 1 : node.tagName.end;
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart());
        // A tag whose attributes start on the next line gets its own line too,
        // indented like them and with the file's own line ending there.
        const next = source.slice(at).match(/^(\r?\n)([ \t]*)\S/);
        const text = next ? `${next[1]}${next[2]}data-track='${name}'` : ` data-track='${name}'`;
        edits.push({ at, text, line: line + 1, name });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  if (!edits.length) return [];
  if (write) {
    let out = source;
    for (const e of [...edits].sort((x, y) => y.at - x.at)) out = out.slice(0, e.at) + e.text + out.slice(e.at);
    writeFileSync(path, out);
  }
  return edits.map((e) => `${rel}:${e.line} ${e.name}`);
}

/** Every clickable element without a data-track, as "file:line name". Writes nothing. */
export function untagged() {
  return walk(APP).flatMap((p) => processFile(p, false));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const found = walk(APP).flatMap((p) => processFile(p));
  if (CHECK) {
    for (const f of found) console.log(f);
    console.log(found.length ? `${found.length} untagged clickable elements.` : "Every clickable element is tagged.");
    process.exit(found.length ? 1 : 0);
  }
  console.log(`Tagged ${found.length} elements.`);
}
