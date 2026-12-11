import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AnalyticsClient from "../AnalyticsClient";
import { ANALYTICS_TABS, tabById, type AnalyticsTab } from "../_lib/tabs";

// The journeys tab is /analytics itself.
export const dynamicParams = false;

export function generateStaticParams() {
  return ANALYTICS_TABS.filter((t) => t.id !== "journeys").map((t) => ({ tab: t.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ tab: string }> }): Promise<Metadata> {
  const { tab } = await params;
  return {
    alternates: { canonical: `/analytics/${tab}` },
    title: `${tabById(tab)?.text ?? "Analytics"} | Analytics`,
    robots: { index: false },
  };
}

export default async function AnalyticsTabPage({ params }: { params: Promise<{ tab: string }> }) {
  const { tab } = await params;
  if (!tabById(tab) || tab === "journeys") notFound();
  return <AnalyticsClient tab={tab as AnalyticsTab} />;
}
