import { lyricOf } from "./lyricSearch";
import { asSectionHeader, isChordName } from "./songText";
import { SITE_NAME, SITE_URL } from "@/app/lib/site";

/**
 * What search engines and link previews read about a shared song. Pure, so it
 * runs on the server for metadata and is tested without a backend.
 */

export interface SeoSong {
  id: string;
  title?: string | null;
  artist?: string | null;
  key?: string | null;
  tempo?: number | null;
  time_signature?: string | null;
  general_notes?: string | null;
  sections?: { label?: string | null; content?: string | null }[] | null;
  visibility?: "private" | "unlisted" | "public" | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** Only a song its owner made public is offered to search engines. Unlisted is link-only. */
export const isIndexable = (song: Pick<SeoSong, "visibility"> | null | undefined): boolean =>
  song?.visibility === "public";

export const songPath = (id: string): string => `/music/songwriter/share/${id}`;
export const songUrl = (id: string): string => SITE_URL + songPath(id);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Song ids are UUIDs; anything else is not worth a database round trip. */
export const isSongId = (id: string): boolean => UUID_RE.test(id);

export const songTitle = (song: SeoSong): string => song.title?.trim() || "Untitled";

/** "Wagon Wheel Chords & Lyrics by Old Crow" — the words people search with. */
export function songHeadline(song: SeoSong): string {
  const artist = song.artist?.trim();
  return `${songTitle(song)} Chords & Lyrics${artist ? ` by ${artist}` : ""}`;
}

/**
 * The sung words, in order: chords, directives, comments and section header
 * lines taken out, blank and duplicate-adjacent lines dropped.
 */
export function songLyricLines(song: SeoSong): string[] {
  const out: string[] = [];
  for (const section of song.sections ?? []) {
    for (const raw of (section?.content ?? "").split("\n")) {
      const trimmed = raw.trim();
      if (!trimmed || trimmed.startsWith("{") || trimmed.startsWith("#")) continue;
      if (asSectionHeader(trimmed) !== null) continue;
      const line = lyricOf(trimmed);
      if (!line || out[out.length - 1] === line) continue;
      out.push(line);
    }
  }
  return out;
}

/** Cut at a word boundary so the snippet never ends mid-word. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return (space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:–-]+$/, "") + "…";
}

/** A meta description: what the page is, then the opening lyric as the hook. */
export function songDescription(song: SeoSong, max = 160): string {
  const facts: string[] = [];
  if (song.key?.trim()) facts.push(`key of ${song.key.trim()}`);
  if (song.tempo) facts.push(`${song.tempo} BPM`);
  const artist = song.artist?.trim();
  const lead =
    `Chords and lyrics for "${songTitle(song)}"${artist ? ` by ${artist}` : ""}` +
    (facts.length ? `, ${facts.join(", ")}` : "") +
    ".";
  const opening = songLyricLines(song).slice(0, 3).join(" / ");
  return clip(opening ? `${lead} ${opening}` : lead, max);
}

/** Distinct chord names in order of first use, for keywords and structured data. */
export function songChordNames(song: SeoSong, limit = 12): string[] {
  const seen = new Set<string>();
  for (const section of song.sections ?? []) {
    for (const m of (section?.content ?? "").matchAll(/\[([^\[\]]+)\]/g)) {
      const name = m[1].trim();
      if (name && isChordName(name)) seen.add(name);
      if (seen.size >= limit) return [...seen];
    }
  }
  return [...seen];
}

export function songKeywords(song: SeoSong): string[] {
  const title = songTitle(song);
  const artist = song.artist?.trim();
  return [
    `${title} chords`,
    `${title} lyrics`,
    artist ? `${artist} chords` : null,
    "chord chart",
    "lead sheet",
    ...songChordNames(song, 6).map((c) => `${c} chord`),
  ].filter((k): k is string => Boolean(k));
}

/**
 * schema.org MusicComposition: lets search engines know this page is a song
 * with lyrics, a key and a composer rather than a generic web page.
 */
export function songJsonLd(song: SeoSong): Record<string, unknown> {
  const url = songUrl(song.id);
  const artist = song.artist?.trim();
  const lyrics = songLyricLines(song).join("\n");
  return {
    "@context": "https://schema.org",
    "@type": "MusicComposition",
    "@id": url,
    name: songTitle(song),
    url,
    description: songDescription(song, 300),
    ...(artist ? { composer: { "@type": "Person", name: artist } } : {}),
    ...(song.key?.trim() ? { musicalKey: song.key.trim() } : {}),
    ...(song.created_at ? { dateCreated: song.created_at } : {}),
    ...(song.updated_at ? { dateModified: song.updated_at } : {}),
    ...(lyrics ? { lyrics: { "@type": "CreativeWork", text: lyrics } } : {}),
    isAccessibleForFree: true,
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
  };
}

/** Breadcrumbs: Home › Public songs › This song. */
export function songBreadcrumbJsonLd(song: SeoSong): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: SITE_NAME, item: SITE_URL + "/" },
      { "@type": "ListItem", position: 2, name: "Songs", item: SITE_URL + "/music/songs" },
      { "@type": "ListItem", position: 3, name: songTitle(song), item: songUrl(song.id) },
    ],
  };
}

/**
 * JSON for a <script type="application/ld+json">. `<` is escaped so a song
 * containing "</script>" can't close the tag early.
 */
export const jsonLdString = (data: unknown): string => JSON.stringify(data).replace(/</g, "\\u003c");
