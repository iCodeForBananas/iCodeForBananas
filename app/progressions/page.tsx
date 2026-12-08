import type { Metadata } from "next";
import Tool from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/progressions" },
  title: "Chord Progressions",
  description: "Chord progressions by feeling, in your key and on your tuning.",
};

export default Tool;
