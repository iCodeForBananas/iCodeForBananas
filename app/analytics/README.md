# Analytics

Everything for click tracking and the User Journeys view lives here.

- Tabs: each report is its own route, listed as a header link in the Analytics
  mode (`_lib/tabs.ts`): Journeys (`/analytics`), Time on Page, Hang-ups,
  Funnels, Sessions and Actions (`[tab]/page.tsx`). Filters carry across tabs
  in sessionStorage.
- `_lib/pageTime.ts`: time by page view. A view lasts until the next page in
  the visit, or the visit's last event; ids in paths fold to `:id`.
- `page.tsx`, `AnalyticsClient.tsx`: the `/analytics` route. Sign-in is required;
  signed-out visitors get a sign-in prompt and never load the view's code.
- `_components/ClickTracker.tsx`: mounted once in `app/layout.tsx`; starts the
  tracker and records a page view per route change.
- `_components/AnalyticsContent.tsx`: the view. It lays out:
  - `JourneyMap.tsx`: every session's intentions step by step, as a flow.
  - `HangUps.tsx`: time to the next action for each action, narrowed by intention; click
    an action for a histogram of its waits and what people did next.
  - `Bottlenecks.tsx`: the same as a table.
  - `SessionChains.tsx`: each session as a strip of steps sized by time, opening to the full chain.
  - `intentColors.ts`: one validated color per intention, light and dark.
- `_lib/tracker.ts`: this app's setup of the tracker library
  (`packages/ui-tracker`): workspaces from the header, /analytics left out, and
  an outbox to the backend. The library itself knows nothing about this app.
- `_lib/journey.ts`: pure functions from events to sessions, funnels and intentions.
- `_lib/remote.ts`: the outbox's sender into the backend's `ui_events` table
  (section views travel as `view` rows with a `section:` action prefix), and reads
  everyone's back. Schema and access rules: `migrations/20261211000000_ui_events.sql`.
  Anyone can add events; only accounts in `analytics_viewers` can read them.

Outside this folder: the `Analytics` mode and link in `app/components/Header.tsx`,
the `data-track` names on controls across the app, and `scripts/tag-clicks.mjs`,
which adds them. `app/lib/analytics.ts` is unrelated: it sends GA4 events.
