"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import styles from "./songwriter.module.css";

/**
 * What the song is being written toward, and what the feedback is measured
 * against: easy to listen to, easy to sing along with, emotional. Verses earn
 * that with specific images, choruses with lines anyone can sing back.
 */
const FEEDBACK_PROMPT = `Give me feedback on this song. The goal: easy to listen to, easy to sing along with, and emotional. Verses should be built on specific, concrete imagery (real moments, places, objects from one person's life), not generic or cliché lines. Choruses should be simple, memorable, and easy to sing.

Keep it short. Bottom line first, in one or two sentences: is it working, and what is the single biggest thing holding it back?

Then, for each section, one line: what works or what doesn't. Quote any line that is generic, vague, hard to sing, or emotionally flat.

Don't rewrite my lines or suggest new ones. No preamble, no summary at the end.`;

/**
 * The song's Feedback button, on its preview: a new Claude chat opens with the
 * question and the song already written in. It lives where the song is read,
 * since that is the version being asked about: what is saved, not what is
 * half typed in the editor.
 */
export default function FeedbackButton({
  song,
}: {
  song: { title?: string | null; key?: string | null; sections: { label: string; content: string }[] };
}) {
  const ask = () => {
    const content = song.sections.map((s) => `[${s.label}]\n${s.content}`.trim()).join("\n\n");
    const fullPrompt = `${FEEDBACK_PROMPT}\n\n---\nSong: ${song.title || "Untitled"}\nKey: ${song.key || "Unknown"}\n\n${content}`;
    window.open(`https://claude.ai/new?q=${encodeURIComponent(fullPrompt)}`, "_blank");
  };

  return (
    <Button data-track='songwriter.feedback-button.feedback' variant='secondary' size='lg' aria-label='Feedback' title='Feedback' data-testid='feedback' onClick={ask}>
      <Sparkles className='w-5 h-5' />
      <span className={styles.hideSm}>Feedback</span>
    </Button>
  );
}
