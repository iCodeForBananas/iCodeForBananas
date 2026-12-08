import type { Metadata } from "next";
import Tuner from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/tuner" },
  title: "Tuner",
  description: "A guitar tuner in the browser: play a string and see how sharp or flat it is, in standard and open tunings.",
  keywords: ["guitar tuner", "online tuner", "drop D tuner", "open G tuning", "chromatic tuner"],
  openGraph: {
    title: "Tuner",
    description: "A guitar tuner in the browser: play a string and see how sharp or flat it is.",
    type: "website",
  },
};

export default function TunerPage() {
  return <Tuner />;
}
