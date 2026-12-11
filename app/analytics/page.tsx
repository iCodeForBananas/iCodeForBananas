import type { Metadata } from "next";
import AnalyticsClient from "./AnalyticsClient";

export const metadata: Metadata = {
  alternates: { canonical: "/analytics" },
  title: "User Journeys",
  description: "Every click and page view recorded on this device, as journeys: a start-to-finish funnel with the time between each step.",
  robots: { index: false },
};

export default function AnalyticsPage() {
  return <AnalyticsClient tab='journeys' />;
}
