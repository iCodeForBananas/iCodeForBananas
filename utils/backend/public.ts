import { cache } from "react";
import { createClient as createAmplifyClient } from "@aws-amplifygen3/backend-client-js";
import { amplifyBackendUrl, amplifyPublishableKey, backendConfigured } from "@/utils/backend/config";
import { isSongId, type SeoSong } from "@/app/music/songwriter/seo";

/**
 * Server-side reads as `anon`: no cookie, no session. Row level security
 * limits it to what anyone may see (lead_sheets_select_shared), so pages
 * rendered with it can be cached and shown to crawlers without leaking a
 * private song.
 */
const anon = () => (backendConfigured ? createAmplifyClient(amplifyBackendUrl, amplifyPublishableKey) : null);

const SONG_COLUMNS =
  "id, user_id, title, artist, key, tempo, capo, time_signature, general_notes, sections, chordpro, metadata, visibility, created_at, updated_at, forked_from_id, forked_from_title, forked_from_author";

export type SharedSongRow = SeoSong & Record<string, unknown> & { id: string };

/**
 * A song anyone may read (unlisted or public), or null. Deduplicated per
 * request with `cache`, so metadata, the page and its image share one fetch.
 */
export const getSharedSong = cache(async (id: string): Promise<SharedSongRow | null> => {
  const client = anon();
  if (!client || !isSongId(id)) return null;
  try {
    const { data, error } = await client
      .from("lead_sheets")
      .select(SONG_COLUMNS)
      .eq("id", id)
      .in("visibility", ["unlisted", "public"])
      .maybeSingle();
    if (error || !data) return null;
    return data as SharedSongRow;
  } catch {
    return null;
  }
});

export interface PublicSongSummary {
  id: string;
  title: string | null;
  artist: string | null;
  key: string | null;
  updated_at: string | null;
}

/** Public songs, most recently changed first, for the sitemap and the /music/songs index. */
export async function listPublicSongs(limit = 5000): Promise<PublicSongSummary[]> {
  const client = anon();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("lead_sheets")
      .select("id, title, artist, key, updated_at")
      .eq("visibility", "public")
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (error || !data) return [];
    return data as PublicSongSummary[];
  } catch {
    return [];
  }
}
