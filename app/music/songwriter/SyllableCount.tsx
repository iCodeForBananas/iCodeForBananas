import { lineSyllables } from "./syllables";

/**
 * Edit mode's count of the syllables sung in a line, set after its last word.
 * Lines that sit in the same spot of a song scan best with the same count.
 */
export default function SyllableCount({ line }: { line: string }) {
  const n = lineSyllables(line);
  if (n === 0) return null;
  return (
    <span
      title={`${n} syllable${n === 1 ? "" : "s"}`}
      aria-label={`${n} syllable${n === 1 ? "" : "s"}`}
      className='ml-2 inline-block select-none rounded-full bg-surface-raised px-1.5 align-middle font-sans text-[0.7em] leading-normal tabular-nums text-ink-muted print:hidden'
    >
      {n}
    </span>
  );
}
