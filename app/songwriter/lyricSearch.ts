import { asSectionHeader, isChordName } from "./songText";

/** The parts of a song the lyric search reads. */
export interface SearchableSong {
  id: string;
  title: string;
  sections: { label?: string; content?: string }[];
}

export interface LyricMatch {
  /** The line as it reads, chords taken out. */
  line: string;
  /** Where the query sits in `line`, for highlighting. */
  start: number;
  end: number;
  /** The section it's in, e.g. "Chorus". */
  section: string;
}

export interface SongMatches {
  id: string;
  title: string;
  matches: LyricMatch[];
  /** All matching lines, of which `matches` shows the first few. */
  total: number;
}

/** A line as it's sung: inline [chords] removed and spaces closed up. */
export function lyricOf(line: string): string {
  return line
    .replace(/\[[^\[\]]*\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Lower case, curly quotes straightened, so "don’t" finds "don't". */
const fold = (s: string) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');

/**
 * Every line of every song, other than `excludeId`, whose words contain the
 * query, ignoring case and chords. Songs with the most matching lines come
 * first; each keeps its first `perSong` lines to show.
 */
export function searchLyrics(
  songs: SearchableSong[],
  query: string,
  { excludeId, perSong = 3 }: { excludeId?: string; perSong?: number } = {}
): SongMatches[] {
  const q = fold(query.replace(/\s+/g, " ").trim());
  if (q.length < 2) return [];
  const results: SongMatches[] = [];
  for (const song of songs) {
    if (song.id === excludeId) continue;
    const matches: LyricMatch[] = [];
    let total = 0;
    for (const section of song.sections ?? []) {
      for (const raw of (section.content ?? "").split("\n")) {
        if (asSectionHeader(raw) !== null) continue;
        const line = lyricOf(raw);
        const at = fold(line).indexOf(q);
        if (at < 0) continue;
        total++;
        if (matches.length < perSong) {
          matches.push({ line, start: at, end: at + q.length, section: section.label ?? "" });
        }
      }
    }
    if (total > 0) results.push({ id: song.id, title: song.title || "Untitled", matches, total });
  }
  return results.sort((a, b) => b.total - a.total || a.title.localeCompare(b.title));
}

/** Where else a line turns up. */
export interface DuplicateSource {
  id: string;
  title: string;
  section: string;
}

export interface DuplicateLine {
  /** The line as it reads in the song being written. */
  line: string;
  /** The other songs that have it, each once. */
  songs: DuplicateSource[];
}

/** A line reduced to its words, so punctuation and case don't hide a repeat. */
const wordsOf = (line: string) =>
  fold(lyricOf(line))
    .replace(/[^\p{L}\p{N}' ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/** A line that is only chord names ("G  D  Em") has no lyric to repeat. */
const isChordLine = (line: string) => {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  return tokens.length > 0 && tokens.every(isChordName);
};

/**
 * Every lyric line of `text` that another song already has, word for word,
 * in the order they come in the song. Chords, case and punctuation are
 * ignored. Lines shorter than `minWords` are skipped: "oh, oh" and "yeah"
 * repeat everywhere and mean nothing.
 */
export function duplicateLyrics(
  text: string,
  songs: SearchableSong[],
  { excludeId, minWords = 3 }: { excludeId?: string; minWords?: number } = {}
): DuplicateLine[] {
  const elsewhere = new Map<string, DuplicateSource[]>();
  for (const song of songs) {
    if (song.id === excludeId) continue;
    for (const section of song.sections ?? []) {
      for (const raw of (section.content ?? "").split("\n")) {
        if (asSectionHeader(raw.trim()) !== null) continue;
        const key = wordsOf(raw);
        if (!key) continue;
        const found = elsewhere.get(key) ?? [];
        if (!found.some((s) => s.id === song.id)) {
          found.push({ id: song.id, title: song.title || "Untitled", section: section.label ?? "" });
        }
        elsewhere.set(key, found);
      }
    }
  }
  const out: DuplicateLine[] = [];
  const seen = new Set<string>();
  for (const raw of text.split("\n")) {
    if (asSectionHeader(raw.trim()) !== null || isChordLine(raw)) continue;
    const key = wordsOf(raw);
    if (seen.has(key) || key.split(" ").length < minWords) continue;
    seen.add(key);
    const found = elsewhere.get(key);
    if (found) out.push({ line: lyricOf(raw), songs: found });
  }
  return out;
}
