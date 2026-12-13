"use client";

import { useMemo, useRef, useState } from "react";
import { X } from "lucide-react";
import { Select, Text, TextField } from "@radix-ui/themes";
import { Button } from "@/app/components/ui/button";
import { cleanChord, collectChords } from "./chordReplace";
import { useSongbookPortal } from "./portal";

/**
 * Replace Chord for the song view (Play and Edit lines): pick a chord the song
 * uses, type what it should be, and every instance changes at once. The same
 * strip the Freeform editor opens from its More menu.
 */
export default function ReplaceChordBar({
  text,
  onReplace,
  onClose,
}: {
  /** The song's lines, where its chords are counted. */
  text: string;
  /** Makes every [from] a [to] in the song. */
  onReplace: (from: string, to: string) => void;
  onClose: () => void;
}) {
  const portal = useSongbookPortal();
  const chords = useMemo(() => collectChords(text), [text]);
  const [find, setFind] = useState(() => chords[0]?.chord ?? "");
  const [replaceWith, setReplaceWith] = useState("");
  const [result, setResult] = useState("");
  const input = useRef<HTMLInputElement>(null);

  // After a replace the chord picked may be gone: fall back to one still there.
  const current = chords.some((c) => c.chord === find) ? find : (chords[0]?.chord ?? "");
  const count = chords.find((c) => c.chord === current)?.count ?? 0;
  const next = cleanChord(replaceWith);
  const can = count > 0 && next.length > 0 && next !== current && !/[\[\]]/.test(next);

  const apply = () => {
    if (!can) return;
    onReplace(current, next);
    setResult(`Replaced ${count} ${count === 1 ? "instance" : "instances"} of [${current}] with [${next}]`);
    setFind(next);
    setReplaceWith("");
    input.current?.focus();
  };

  return (
    <div data-track-view='songwriter.replace-chord-bar.replace-chord' className='shrink-0 border-b border-line-subtle px-4 py-3 sm:px-6 print:hidden'>
      <div className='flex flex-wrap items-center gap-2'>
        {chords.length === 0 ? (
          <Text size='2' color='gray'>
            No chords in this song yet.
          </Text>
        ) : (
          <>
            <Select.Root
              value={current || undefined}
              onValueChange={(v) => {
                setFind(v);
                setResult("");
              }}
            >
              <Select.Trigger aria-label='Chord to replace' className='font-mono' />
              <Select.Content container={portal}>
                {chords.map(({ chord, count }) => (
                  <Select.Item key={chord} value={chord} className='font-mono'>
                    [{chord}] — {count}
                  </Select.Item>
                ))}
              </Select.Content>
            </Select.Root>
            <Text size='2' color='gray'>
              →
            </Text>
            <TextField.Root
              ref={input}
              autoFocus
              value={replaceWith}
              onChange={(e) => {
                setReplaceWith(e.target.value);
                setResult("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  apply();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  onClose();
                }
              }}
              placeholder='New chord'
              aria-label='Replace with'
              spellCheck={false}
              className='w-32 font-mono'
            />
            <Button data-track='songwriter.replace-chord-bar.replace-all' variant='secondary' onClick={apply} disabled={!can}>
              Replace All
            </Button>
            {result && (
              <Text size='1' color='gray'>
                {result}
              </Text>
            )}
          </>
        )}
        <Button data-track='songwriter.replace-chord-bar.close' size='icon' variant='ghost' onClick={onClose} aria-label='Close replace' className='ml-auto'>
          <X className='w-4 h-4' />
        </Button>
      </div>
    </div>
  );
}
