"use client";

import { DropdownMenu } from "@radix-ui/themes";
import { Sparkles } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { useSongbookPortal } from "./portal";
import styles from "./songwriter.module.css";

const FEEDBACK_OPTIONS: { label: string; prompt: string }[] = [
  {
    label: "Rhyme check",
    prompt:
      "Review this song's rhyme scheme. Do the rhymes land naturally, or do any feel forced? Suggest specific improvements where the rhyming could be stronger.",
  },
  {
    label: "Lyric flow",
    prompt:
      "Analyze the lyric flow and rhythm of this song. Are there any lines that feel choppy, awkward, or hard to sing? Suggest smoother alternatives where needed.",
  },
  {
    label: "Chord progression",
    prompt:
      "Review the chord progression in this song. Is it well-suited to the genre and emotional feel? Suggest any alternate progressions that might work better or add more interest.",
  },
  {
    label: "Hook strength",
    prompt:
      "Evaluate the hook and chorus of this song. Is it memorable and earworm-worthy? What makes it stick (or not), and how could it be improved?",
  },
  {
    label: "Overall songwriting",
    prompt:
      "Give me comprehensive feedback on this song as a complete piece — lyrics, chord progression, structure, hook, and overall feel. I'm going for something catchy and memorable.",
  },
  {
    label: "Line rewrite suggestions",
    prompt:
      "Go through this song line by line and suggest at least 2–3 alternative versions for any lines that could be punchier, more vivid, or more singable.",
  },
];

/**
 * The song's Get Feedback button, on its preview: pick what to ask about and
 * a new Claude chat opens with that question and the song already written in.
 * It lives where the song is read, since that is the version being asked
 * about: what is saved, not what is half typed in the editor.
 */
export default function FeedbackMenu({
  song,
}: {
  song: { title?: string | null; key?: string | null; sections: { label: string; content: string }[] };
}) {
  const portal = useSongbookPortal();

  const ask = (prompt: string) => {
    const content = song.sections.map((s) => `[${s.label}]\n${s.content}`.trim()).join("\n\n");
    const fullPrompt = `${prompt}\n\n---\nSong: ${song.title || "Untitled"}\nKey: ${song.key || "Unknown"}\n\n${content}`;
    window.open(`https://claude.ai/new?q=${encodeURIComponent(fullPrompt)}`, "_blank");
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        <Button data-track='songwriter.feedback-menu.get-feedback' variant='secondary' size='lg' aria-label='Get feedback' title='Get feedback' data-testid='feedback'>
          <Sparkles className='w-5 h-5' />
          <span className={styles.hideSm}>Feedback</span>
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content data-track-view='songwriter.feedback-menu.dropdown-menu' container={portal} align='end'>
        {FEEDBACK_OPTIONS.map((o) => (
          <DropdownMenu.Item key={o.label} onSelect={() => ask(o.prompt)}>
            {o.label}
          </DropdownMenu.Item>
        ))}
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
}
