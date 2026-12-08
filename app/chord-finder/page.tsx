import type { Metadata } from "next";
import Tool from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/chord-finder" },
  title: "Chord Finder",
  description: "Click notes on the fretboard and see every chord they spell.",
};

export default Tool;
