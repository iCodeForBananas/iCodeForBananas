import type { Metadata } from "next";
import { pageMetadata } from "@/app/lib/seo";
import ToolCards from "@/app/components/workspace/ToolCards";
import { EDUCATION_TOOLS } from "./educationTools";

export const metadata: Metadata = pageMetadata({
  path: "/education/tools",
  title: "All Education Tools",
  description: "Every learning game and tool in iCodeForBananas Education: Space Math, Letter Monster, Brainy Bloom and Learning Progress.",
});

/** The Education workspace's main view: every tool in one list. */
export default function EducationToolsPage() {
  return (
    <main data-track-view='education-tools.page' className='mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-5 py-8 sm:px-6 sm:py-12'>
      <div className='flex flex-col gap-2'>
        <h1 className='font-display text-24 font-semibold text-ink-primary sm:text-32'>Education tools</h1>
        <p className='max-w-2xl text-15 text-ink-muted'>Pick a game to play, or check how a learner is doing.</p>
      </div>
      <ToolCards tools={EDUCATION_TOOLS} track='education-tools.tool' />
    </main>
  );
}
