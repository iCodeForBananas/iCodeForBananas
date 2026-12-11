/** The Analytics workspace's reports, one route each, listed as links in the header. */
export const ANALYTICS_TABS = [
  { id: "journeys", href: "/analytics", text: "Journeys" },
  { id: "time-on-page", href: "/analytics/time-on-page", text: "Time on Page" },
  { id: "hang-ups", href: "/analytics/hang-ups", text: "Hang-ups" },
  { id: "funnels", href: "/analytics/funnels", text: "Funnels" },
  { id: "sessions", href: "/analytics/sessions", text: "Sessions" },
  { id: "actions", href: "/analytics/actions", text: "Actions" },
] as const;

export type AnalyticsTab = (typeof ANALYTICS_TABS)[number]["id"];

export function tabById(id: string) {
  return ANALYTICS_TABS.find((t) => t.id === id);
}
