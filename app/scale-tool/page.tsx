import type { Metadata } from "next";
import Tool from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/scale-tool" },
  title: "Scales",
  description: "Any scale across the whole fretboard, with CAGED positions.",
};

export default Tool;
