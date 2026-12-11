# Analytics

Everything for click tracking and the User Journeys view lives here.

- `page.tsx`, `AnalyticsClient.tsx`: the `/analytics` route. Sign-in is required;
  signed-out visitors get a sign-in prompt and never load the view's code.
- `_components/ClickTracker.tsx`: mounted once in `app/layout.tsx`; records a page
  view per route change and every click on an interactive control.
- `_components/AnalyticsContent.tsx`: the view (intentions, funnels, journeys, sessions).
- `_lib/clickTracking.ts`: naming clicked controls and storing events in localStorage.
- `_lib/journey.ts`: pure functions from events to sessions, funnels and intentions.

Outside this folder: the `Analytics` mode and link in `app/components/Header.tsx`,
the `data-track` names on controls across the app, and `scripts/tag-clicks.mjs`,
which adds them. `app/lib/analytics.ts` is unrelated: it sends GA4 events.
