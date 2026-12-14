"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import styles from "./songwriter.module.css";

/**
 * What the song is being written toward, and what the feedback is measured
 * against: easy to listen to, easy to sing along with, emotional. Verses earn
 * that with specific images, choruses with lines anyone can sing back.
 */
const FEEDBACK_PROMPT = `You are a blunt song critic. I'll give you a verse and chorus (lyrics, chords, tempo, capo, and sometimes a recording). This is a short-form test for Instagram, not a finished song. Only point out weaknesses. Do not fix anything, rewrite lines, suggest lyrics or chords, or compare me to other artists. No praise.

My lane: acoustic pop for mass appeal. One singer, one guitar, little production. Uptempo strumming (130-150 BPM), singalong hooks, visual imagery over stated emotion, my own perspective. Low vocal register.

Flag where this falls short:

OPENING
- Does the first 3 seconds stop a scroll, or is there dead air or a slow lead-in?
- Does the hook arrive fast enough for a 15-30 second clip?

VERSE
- Is it concrete and visual, or vague and abstract?
- Does it tell the feeling instead of showing it?
- Does it set up the chorus, or wander?
- Any filler, cliché, or forced rhymes?

CHORUS
- Is the lift from the verse obvious, or does it blur?
- Is the hook short, repeatable, and memorable after one listen?
- Could a stranger sing it back?
- Do fancy voicings soften the punch?
- Is the emotional claim big enough to carry repetition?

GROOVE AND PERFORMANCE
- Does it drive on one guitar alone?
- Is it bouncy enough to move to?
- Is the melody comfortable in a low range, or straining?
- Is there dynamic contrast between verse and chorus?

CLIP TEST
- Is there a replay reason? If not, say so.
- Would someone comment, share, or save this? If not, what's missing?

Output:
1. Verdict in one line: Hitting / Close / Not hitting
2. Top 3 weaknesses ranked by impact, each tied to a specific line or moment
3. Smaller issues as a short list
Name the problem, don't solve it.`;

/**
 * The song's Feedback button, on its preview: a new Claude chat opens with the
 * question and the song already written in. It lives where the song is read,
 * since that is the version being asked about: what is saved, not what is
 * half typed in the editor.
 */
export default function FeedbackButton({
  song,
}: {
  song: {
    title?: string | null;
    key?: string | null;
    tempo?: number | null;
    capo?: number | null;
    sections: { label: string; content: string }[];
  };
}) {
  const ask = () => {
    const content = song.sections.map((s) => `[${s.label}]\n${s.content}`.trim()).join("\n\n");
    const facts = [
      `Song: ${song.title || "Untitled"}`,
      `Key: ${song.key || "Unknown"}`,
      `Tempo: ${song.tempo ? `${song.tempo} BPM` : "Unknown"}`,
      `Capo: ${song.capo ? `fret ${song.capo}` : "none"}`,
    ].join("\n");
    const fullPrompt = `${FEEDBACK_PROMPT}\n\n---\n${facts}\n\n${content}`;
    window.open(`https://claude.ai/new?q=${encodeURIComponent(fullPrompt)}`, "_blank");
  };

  return (
    <Button data-track='songwriter.feedback-button.feedback' variant='secondary' size='lg' aria-label='Feedback' title='Feedback' data-testid='feedback' onClick={ask}>
      <Sparkles className='w-5 h-5' />
      <span className={styles.hideSm}>Feedback</span>
    </Button>
  );
}
