import type { Metadata } from "next";
import Tool from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/circle-of-fifths" },
  title: "Circle of Fifths",
  description: "The circle of fifths, with a chord diagram for every key.",
};

export default Tool;
