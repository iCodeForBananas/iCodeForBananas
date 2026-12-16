import type { Metadata } from "next";
import { pageMetadata } from "@/app/lib/seo";
import WorkspaceLanding from "@/app/components/workspace/WorkspaceLanding";
import { EDUCATION_TOOLS } from "./tools/educationTools";

export const metadata: Metadata = pageMetadata({
  path: "/education",
  title: "Learning Games for Kids: Math, Spelling and Reasoning",
  description: "Free learning games for K-5: Space Math, Letter Monster spelling and Brainy Bloom reasoning, with progress tracking for parents. No ads.",
});

export default function EducationPage() {
  return (
    <WorkspaceLanding
      id='education'
      headline='Practice that feels like playing.'
      lede='Math, spelling and reasoning games that start where a child is and climb as each skill is mastered, with a progress view for grown-ups.'
      cta={{ href: "/education/tools", label: "Browse the games" }}
      tools={EDUCATION_TOOLS}
    />
  );
}
