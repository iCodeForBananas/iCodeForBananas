import type { Metadata } from "next";
import Home from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: "Music Tools",
  description: "Write songs, record takes, and learn the guitar fretboard. Free music tools that run in the browser.",
  keywords: ["songwriting", "lead sheets", "recorder", "music theory", "guitar", "chord progressions"],
  openGraph: {
    title: "Music Tools",
    description: "Write songs, record takes, and learn the guitar fretboard. Free music tools that run in the browser.",
    type: "website",
  },
};

export default Home;
