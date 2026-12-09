/**
 * Builds app/radix.css: Radix Themes' components.css and utilities.css with
 * the rules this app can never match taken out.
 *
 * Both files style every Radix component and every value of every layout
 * prop, about 55 KB gzipped, and every page waits for that stylesheet. The
 * app uses about thirty components and a handful of props, so:
 *
 * - components.css keeps a rule unless every component class it names
 *   (`.rt-Avatar`, `.rt-TabsList`...) belongs to a component nothing renders.
 *   "Renders" is worked out from Radix's own build: start at the modules for
 *   the components the app imports, follow their relative imports, and
 *   collect every `rt-Xxx` class name they contain. A component that uses
 *   another internally (IconButton uses BaseButton) brings its classes along.
 * - utilities.css keeps the rules for a prop (`rt-r-mb-*` for `mb`) when that
 *   prop is written on a Radix component in app/, or set by one of the Radix
 *   modules above.
 *
 * - Both files repeat every prop's rules once per breakpoint (`.sm\:rt-r-size-6`
 *   inside `@media (min-width: 768px)`), which was over half of what the two
 *   rules above left. Those are kept only for a prop the app gives a
 *   responsive value at that breakpoint: `size={{ initial: "5", sm: "6" }}`
 *   keeps `sm` for `size`. Write a responsive value as an object on the prop,
 *   or give it an `initial` key if it has to live in a variable (that keeps
 *   its breakpoints for every prop, since the prop is not known).
 *
 * Everything else (resets, variants, sizes, keyframes, at-rules) is kept.
 * The build runs this before `next build`, and a test fails when the
 * committed copy is stale, so a newly used component or prop is never left
 * unstyled.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postcss from "postcss";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const THEMES = path.join(ROOT, "node_modules/@radix-ui/themes");
const DIST = path.join(THEMES, "dist/esm");
export const OUTPUT = path.join(ROOT, "app/radix.css");

export function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (/\.(tsx?|jsx?)$/.test(entry.name) && !/\.test\./.test(entry.name)) out.push(p);
  }
  return out;
}

const kebab = (name) => name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();

/** Each Radix import in app/, by its exported name, with the local name it goes by. */
export function radixImports(files) {
  const names = new Map();
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']@radix-ui\/themes["']/g)) {
      for (const part of m[1].split(",")) {
        const [imported, local] = part.replace(/\btype\b/, "").trim().split(/\s+as\s+/);
        if (imported) names.set(local?.trim() || imported, imported.trim());
      }
    }
  }
  return names;
}

/** The Radix modules the app's imports reach, following relative imports. */
function reachableModules(exported) {
  const seen = new Set();
  const queue = [];
  for (const name of exported) {
    const file = path.join(DIST, "components", `${kebab(name)}.js`);
    if (!fs.existsSync(file)) throw new Error(`No Radix module for ${name} (looked for ${file})`);
    queue.push(file);
  }
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file)) continue;
    seen.add(file);
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(/(?:from|import)\s*["'](\.{1,2}\/[^"']+)["']/g)) {
      queue.push(path.resolve(path.dirname(file), m[1]));
    }
  }
  return [...seen];
}

/** Prop name to the utility class prefixes it can produce, from Radix's prop definitions. */
function utilityPropClasses() {
  const map = new Map();
  for (const file of walk(DIST).filter((f) => /\.props?\.js$/.test(f))) {
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(/([A-Za-z]+):\{[^{}]*?className:"(rt-r-[a-z-]+)"/g)) {
      if (!map.has(m[1])) map.set(m[1], new Set());
      map.get(m[1]).add(m[2]);
    }
  }
  return map;
}

/** Attribute names written on Radix elements in app/ (`<Flex gap=...>`, `<Dialog.Content maxWidth=...>`). */
export function propsUsedInApp(files, localNames) {
  const used = new Set();
  const tag = new RegExp(`<(?:${[...localNames].join("|")})(?:\\.[A-Za-z]+)?\\b([^<>]*(?:\\{[^{}]*(?:\\{[^{}]*\\}[^{}]*)*\\}[^<>]*)*)>`, "g");
  for (const file of files.filter((f) => f.endsWith(".tsx"))) {
    const src = fs.readFileSync(file, "utf8");
    for (const m of src.matchAll(tag)) {
      for (const a of m[1].matchAll(/(?:^|\s)([A-Za-z]+)=/g)) used.add(a[1]);
    }
  }
  return used;
}

const BREAKPOINTS = ["xs", "sm", "md", "lg", "xl"];

/**
 * The breakpoints each prop is given a value at in app/, from the responsive
 * objects written there. "*" holds the breakpoints of objects that are not
 * written straight onto a prop, which could reach any of them.
 */
export function responsiveProps(files) {
  const used = new Map();
  const add = (prop, body) => {
    for (const m of body.matchAll(/(?:^|[\s,{])(xs|sm|md|lg|xl)\s*:/g)) {
      if (!used.has(prop)) used.set(prop, new Set());
      used.get(prop).add(m[1]);
    }
  };
  for (const file of files.filter((f) => f.endsWith(".tsx"))) {
    const src = fs.readFileSync(file, "utf8");
    const onProp = /([A-Za-z]+)=\{\{([^{}]*)\}\}/g;
    for (const m of src.matchAll(onProp)) add(m[1], m[2]);
    for (const m of src.replace(onProp, "").matchAll(/\{([^{}]*\binitial\s*:[^{}]*)\}/g)) add("*", m[1]);
  }
  return used;
}

/**
 * The app's own components that spread their props onto a Radix one (Button,
 * Bento, Input...), and those that spread onto them in turn: a prop written
 * on `<Button mt='2'>` reaches Radix just the same.
 */
export function forwardingWrappers(files) {
  const wrappers = new Set();
  const sources = files.filter((f) => f.endsWith(".tsx")).map((f) => fs.readFileSync(f, "utf8"));
  for (let pass = 0; pass < 3; pass++) {
    for (const src of sources) {
      if (!/\{\.\.\.\w+\}/.test(src)) continue;
      const wrapsRadix = /from\s*["']@radix-ui\/themes["']/.test(src) || [...wrappers].some((w) => new RegExp(`<${w}\\b[^>]*\\{\\.\\.\\.`).test(src));
      if (!wrapsRadix) continue;
      for (const m of src.matchAll(/export\s+(?:default\s+)?(?:function|const)\s+([A-Z]\w*)/g)) wrappers.add(m[1]);
    }
  }
  return wrappers;
}

export function buildRadixCss() {
  const appFiles = walk(path.join(ROOT, "app"));
  const imports = radixImports(appFiles);
  const exported = new Set([...imports.values()].filter((n) => /^[A-Z]/.test(n)));
  const modules = reachableModules(exported);

  const usedComponents = new Set();
  const moduleSource = modules.map((f) => fs.readFileSync(f, "utf8")).join("\n");
  for (const m of moduleSource.matchAll(/rt-([A-Z][A-Za-z]*)/g)) usedComponents.add(m[1]);

  const propClasses = utilityPropClasses();
  const usedProps = propsUsedInApp(appFiles, new Set([...imports.keys(), ...forwardingWrappers(appFiles)]));
  // Props Radix's own modules set on each other, as `gap:"3"` and the like.
  // Short names (`m`, `p`, `mt`) are skipped: in minified code they are
  // mostly local variables, and would keep every margin rule.
  for (const prop of propClasses.keys()) {
    if (prop.length >= 4 && new RegExp(`[{,]${prop}:"`).test(moduleSource)) usedProps.add(prop);
  }
  const keptPrefixes = [...usedProps].flatMap((p) => [...(propClasses.get(p) ?? [])]);

  const keepComponentSelector = (sel) => {
    const named = [...sel.matchAll(/\.rt-([A-Z][A-Za-z]*)/g)].map((m) => m[1]);
    return named.length === 0 || named.some((n) => usedComponents.has(n));
  };
  // `rt-r-m` must not keep `rt-r-mb-2`: a prefix only counts when a value or
  // the end of the class follows it.
  const keptPatterns = keptPrefixes.map((p) => new RegExp(`${p}(?:-|(?![a-z-]))`));
  const keepUtilitySelector = (sel) => !sel.includes("rt-r-") || keptPatterns.some((r) => r.test(sel));

  // `.sm\:rt-r-size-6`: kept when `size` is given a value at `sm` somewhere.
  const responsive = responsiveProps(appFiles);
  const responsivePatterns = new Map(BREAKPOINTS.map((bp) => [bp, []]));
  for (const [prop, breakpoints] of responsive) {
    const prefixes = prop === "*" ? ["rt-r-[a-z-]+?"] : [...(propClasses.get(prop) ?? [])];
    for (const bp of breakpoints) {
      for (const p of prefixes) responsivePatterns.get(bp).push(new RegExp(`\\.${bp}\\\\:${p}(?:-|(?![a-z-]))`));
    }
  }
  const keepResponsiveSelector = (sel) => {
    const at = [...sel.matchAll(/\.(xs|sm|md|lg|xl)\\:rt-r-/g)].map((m) => m[1]);
    return at.length === 0 || at.some((bp) => responsivePatterns.get(bp).some((r) => r.test(sel)));
  };

  const prune = (file, keep) => {
    const root = postcss.parse(fs.readFileSync(path.join(THEMES, file), "utf8"));
    root.walkRules((rule) => {
      if (rule.parent?.type === "atrule" && /keyframes/.test(rule.parent.name)) return;
      const kept = rule.selectors.filter((sel) => keep(sel) && keepResponsiveSelector(sel));
      if (kept.length === 0) rule.remove();
      else if (kept.length !== rule.selectors.length) rule.selectors = kept;
    });
    root.walkAtRules((at) => {
      if (at.nodes && at.nodes.length === 0) at.remove();
    });
    return root.toString();
  };

  return [
    "/* Generated by scripts/build-radix-css.mjs from @radix-ui/themes' components.css",
    "   and utilities.css, keeping only what this app can render. Do not edit. */",
    prune("components.css", keepComponentSelector),
    prune("utilities.css", keepUtilitySelector),
  ].join("\n");
}

export function writeRadixCss() {
  const css = buildRadixCss();
  fs.writeFileSync(OUTPUT, css);
  return css.length;
}
