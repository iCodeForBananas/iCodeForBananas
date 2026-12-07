"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/utils/backend/client";
import type { AppUser } from "@/utils/backend/auth";
import type { CommentAnchor, SongComment } from "./commentAnchors";

/** A song's comments and what can be done to them. Each write resolves true when it saved. */
export interface CommentStore {
  comments: SongComment[];
  /** Null anchor: a comment on the song as a whole. */
  add: (anchor: CommentAnchor | null, body: string) => Promise<boolean>;
  setResolved: (id: string, resolved: boolean) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
}

const COLUMNS =
  "id, user_id, author_name, body, created_at, resolved_at, resolved_by, section_id, section_index, line_index, line_text, quote";

/** The comments on one song, read from and written to song_comments. */
export function useSongComments(songId: string, user: AppUser | null): CommentStore {
  const [comments, setComments] = useState<SongComment[]>([]);

  const fetchComments = useCallback(async (): Promise<SongComment[]> => {
    const sb = createClient();
    if (!sb) return [];
    const { data } = await sb.from("song_comments").select(COLUMNS).eq("lead_sheet_id", songId).order("created_at");
    return (data ?? []) as SongComment[];
  }, [songId]);

  // Moving between two songs quickly can land the first song's reply after
  // the second's; the guard keeps the wrong comments off the right song.
  useEffect(() => {
    let cancelled = false;
    void fetchComments().then((rows) => {
      if (!cancelled) setComments(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [fetchComments]);

  const refresh = useCallback(async () => setComments(await fetchComments()), [fetchComments]);

  const add = useCallback(
    async (anchor: CommentAnchor | null, body: string) => {
      const sb = createClient();
      if (!sb || !user || !body.trim()) return false;
      const { error } = await sb.from("song_comments").insert({
        lead_sheet_id: songId,
        user_id: user.id,
        author_name: user.email?.split("@")[0] ?? null,
        body: body.trim(),
        ...(anchor ?? {}),
      });
      if (error) return false;
      await refresh();
      return true;
    },
    [songId, user, refresh],
  );

  const setResolved = useCallback(
    async (id: string, resolved: boolean) => {
      const sb = createClient();
      if (!sb || !user) return false;
      const patch = resolved
        ? { resolved_at: new Date().toISOString(), resolved_by: user.id }
        : { resolved_at: null, resolved_by: null };
      // Shown at once; the reread below puts it right if the save failed.
      setComments((all) => all.map((c) => (c.id === id ? { ...c, ...patch } : c)));
      const { error } = await sb.from("song_comments").update(patch).eq("id", id);
      await refresh();
      return !error;
    },
    [user, refresh],
  );

  const remove = useCallback(
    async (id: string) => {
      const sb = createClient();
      if (!sb || !user) return false;
      const { error } = await sb.from("song_comments").delete().eq("id", id);
      await refresh();
      return !error;
    },
    [user, refresh],
  );

  return { comments, add, setResolved, remove };
}
