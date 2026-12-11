/**
 * ui-tracker: click, page and section-view tracking driven by data
 * attributes. No dependencies and no framework.
 *
 *   const tracker = createTracker({ context: (path) => areaOf(path) });
 *   tracker.start();          // once, after the DOM exists
 *   tracker.page();           // on every route change
 *
 * Tag controls with data-track="area.action" and sections, dialogs and
 * panels with data-track-view="area.section". See README.md.
 */
export { createTracker, DEFAULTS, type Tracker, type TrackerOptions } from "./tracker";
export { createOutbox, type Outbox, type OutboxOptions } from "./outbox";
export { actionOf, INTERACTIVE_SELECTOR, labelOf, sectionLabelOf, slug, tidy, type Nameable } from "./naming";
export { browserStorage, cap, readArray, sessionId, writeArray } from "./storage";
export type { KeyValueStore, TrackerEvent, TrackerEventKind, Transport } from "./types";
