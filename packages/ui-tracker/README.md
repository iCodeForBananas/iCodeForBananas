# ui-tracker

Click, page and section-view tracking for the browser, driven by data
attributes. No dependencies, no framework. Written to be lifted out of this
repo as a package: nothing in `src/` imports from the app.

## Tagging

```html
<button data-track="songwriter.save">Save</button>
<section data-track-view="songwriter.drum-loops"><h2>Drum loops</h2>…</section>
```

- `data-track` names a control. Every click on it, or inside it, is recorded.
  Untagged controls still count, as `auto.<role>.<label>`.
- `data-track-view` names a view: a section, panel, dialog, menu or page root.
  It is recorded once per page view, when half of it (or half the screen) is
  on screen, including elements mounted later.
- `data-track-label` overrides the label read off either.

## Use

```ts
import { createOutbox, createTracker } from "@icodeforbananas/ui-tracker";

const outbox = createOutbox({
  send: async (batch) => (await fetch("/events", { method: "POST", body: JSON.stringify(batch) })).ok,
});

const tracker = createTracker({
  context: (path) => (path.startsWith("/shop") ? "Shop" : "Other"), // stored as `workspace`
  ignore: (path) => path.startsWith("/admin"),
  transports: [outbox.transport],
});

tracker.start();  // once the DOM exists
outbox.start();
router.onNavigate((path) => tracker.page(path));
```

`tracker.track(action, label)` and `tracker.section(name, label)` record what
a click listener or observer can't see. `tracker.events()`, `clear()` and
`subscribe()` read this device's copy, which is kept in localStorage (capped,
newest last) unless `storage: null`.

## Events

```ts
{ t, session, kind: "click" | "view" | "section", action, label, path, workspace }
```

A session ends after 30 minutes with nothing recorded (`sessionGapMs`).

## In this repo

`app/analytics/_lib/tracker.ts` configures it; `scripts/tag-clicks.mjs`
adds both attributes across the app and its test fails on anything untagged.
To publish: drop `"private": true`, add a build step (tsc to `dist/`), and
point `main`/`types` there.
