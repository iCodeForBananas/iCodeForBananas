"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/app/hooks/useAuth";
import { track } from "@/app/lib/analytics";
import type { LeadSheet } from "./shared";
import { defaultSections } from "./defaultTemplate";
import { cacheChanges, cacheSheet, cacheSheetList, forgetSheet, getCachedSheetList, getCachedSheetIds } from "./offlineCache";
import { forgetWrite, trackWrite, writesSettled } from "./pendingWrites";
import {
  loadDensity,
  loadSortOrder,
  saveDensity,
  saveSortOrder,
  searchLibrary,
  sortLibrary,
  type Density,
  type SortOrder,
} from "./library";
import type { Visibility } from "./sharing";
import { warmOfflineLibrary } from "./offlineWarm";
import { allLabels, hasLabel } from "./labels";

/** The backend SDK loads on first use, so the home page draws before it arrives. */
const loadClient = async () => (await import("@/utils/backend/client")).createClient();

/**
 * The song library's data and the actions that mutate it — one place, so the
 * full-page library route and the reference's inline library drawer read and
 * write the exact same way and can never drift apart. Each caller gets its
 * own fetch on mount (the two surfaces are never mounted at once — different
 * routes, and the drawer only exists on a page a route change already
 * unmounts), so this is "one implementation" rather than "one live store",
 * which is what keeping them from drifting actually requires here.
 */
/**
 * The last list this page session saw, so going back to the library draws it
 * at once rather than after the round trip; it is refreshed behind the scenes.
 */
let memoryList: { userId: string; sheets: LeadSheet[] } | null = null;

/**
 * The device's saved list, read as soon as this module loads rather than
 * after the signed-in user is known, so the first render that has a user
 * usually finds it already read. Used once, and only while the saved songs
 * are as they were when it was read: this module also loads with a song's
 * page, and by the time the library opens from there the song may have been
 * edited or deleted.
 */
let earlyCachedList: Promise<LeadSheet[] | null> | null =
  typeof window !== "undefined" ? getCachedSheetList().catch(() => null) : null;
const earlyReadAt = cacheChanges();

/** Take a song out of the remembered list: it was deleted from another page. */
export function forgetInLibrary(id: string): void {
  if (memoryList) memoryList = { ...memoryList, sheets: memoryList.sheets.filter((s) => s.id !== id) };
}

export function useLeadSheetLibrary() {
  const { user, loading: authLoading } = useAuth();
  const [sheets, setSheets] = useState<LeadSheet[]>([]);
  /** A list is in hand: remembered, cached, or from the server. */
  const [listReady, setListReady] = useState(false);
  const [offline, setOffline] = useState(false);
  const [cachedIds, setCachedIds] = useState<Set<string>>(new Set());
  const [favoriteError, setFavoriteError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [pickedLabel, setLabelFilter] = useState<string | null>(null);
  const [density, setDensityState] = useState<Density>("comfortable");
  const [sortOrder, setSortOrderState] = useState<SortOrder>("alphabetical");

  useEffect(() => {
    setDensityState(loadDensity());
    setSortOrderState(loadSortOrder());
  }, []);

  const setDensity = (next: Density) => {
    setDensityState(next);
    saveDensity(next);
  };
  const setSortOrder = (next: SortOrder) => {
    setSortOrderState(next);
    saveSortOrder(next);
  };

  const getSb = async () => (await loadClient())!;

  async function loadSheets() {
    if (!user) return;
    // Something to show straight away: this visit's last list, or failing
    // that the device's offline copy. The fetch below then replaces it.
    if (memoryList?.userId === user.id) {
      setSheets(memoryList.sheets);
      setListReady(true);
    } else {
      const early = cacheChanges() === earlyReadAt ? earlyCachedList : null;
      earlyCachedList = null;
      const cached = await (early ?? getCachedSheetList()).catch(() => null);
      if (cached?.length) {
        setSheets((current) => (current.length ? current : cached));
        setListReady(true);
      }
    }
    try {
      // The SDK starts loading now; a create, save or delete this tab sent a
      // moment ago lands first, so the list is read with it applied.
      const sb = getSb();
      await writesSettled();
      const { data, error } = await (await sb)
        .from("lead_sheets")
        .select("*")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      setSheets(data ?? []);
      setListReady(true);
      loaded.current = true;
      setOffline(false);
      await cacheSheetList(data ?? []);
      setCachedIds(await getCachedSheetIds());
      warmOfflineLibrary((data ?? []).map((s) => s.id));
    } catch {
      const cached = await getCachedSheetList();
      setSheets(cached ?? []);
      setListReady(true);
      setOffline(true);
      setCachedIds(await getCachedSheetIds());
    }
  }

  // Keep the remembered list in step with every change made here (favorite,
  // delete, visibility), once the server's list has arrived.
  const loaded = useRef(false);
  useEffect(() => {
    if (user && loaded.current) memoryList = { userId: user.id, sheets };
  }, [user, sheets]);

  useEffect(() => {
    if (user) loadSheets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  async function createSheet(): Promise<string | null> {
    if (!user) return null;
    return insertSheet(user.id);
  }

  /** Shown at once; put back if the server turns it down. */
  async function setVisibility(sheet: LeadSheet, visibility: Visibility) {
    setFavoriteError(null);
    setSheets((current) => current.map((s) => (s.id === sheet.id ? { ...s, visibility } : s)));
    try {
      const { error } = await (await getSb()).from("lead_sheets").update({ visibility }).eq("id", sheet.id);
      if (error) throw error;
      await cacheSheet({ ...sheet, visibility });
    } catch {
      setSheets((current) => current.map((s) => (s.id === sheet.id ? { ...s, visibility: sheet.visibility } : s)));
      setFavoriteError("Could not change who can see that song.");
    }
  }

  /** Move a song to Finished on the pipeline, or back out of it. */
  async function setFinished(sheet: LeadSheet, finished: boolean) {
    const metadata = { ...(sheet.metadata ?? {}), finished };
    setSheets((prev) => prev.map((s) => (s.id === sheet.id ? { ...s, metadata } : s)));
    try {
      const { error } = await (await getSb()).from("lead_sheets").update({ metadata }).eq("id", sheet.id);
      if (error) throw error;
      await cacheSheet({ ...sheet, metadata });
    } catch {
      setSheets((prev) => prev.map((s) => (s.id === sheet.id ? sheet : s)));
      setFavoriteError("Couldn't move that song: check your connection and try again.");
    }
  }

  /** Replace a song's labels with a clean comma-separated string ("" for none). */
  async function setLabels(sheet: LeadSheet, labels: string) {
    const metadata = { ...(sheet.metadata ?? {}), labels };
    setFavoriteError(null);
    setSheets((prev) => prev.map((s) => (s.id === sheet.id ? { ...s, metadata } : s)));
    try {
      const { error } = await (await getSb()).from("lead_sheets").update({ metadata }).eq("id", sheet.id);
      if (error) throw error;
      await cacheSheet({ ...sheet, metadata });
    } catch {
      setSheets((prev) => prev.map((s) => (s.id === sheet.id ? sheet : s)));
      setFavoriteError("Couldn't save those labels: check your connection and try again.");
    }
  }

  async function toggleFavorite(sheet: LeadSheet) {
    const next = !sheet.metadata?.favorite;
    const metadata = { ...(sheet.metadata ?? {}), favorite: next };
    setFavoriteError(null);
    setSheets((prev) => prev.map((s) => (s.id === sheet.id ? { ...s, metadata } : s)));
    try {
      const { error } = await (await getSb()).from("lead_sheets").update({ metadata }).eq("id", sheet.id);
      if (error) throw error;
      await cacheSheet({ ...sheet, metadata });
    } catch {
      setSheets((prev) => prev.map((s) => (s.id === sheet.id ? sheet : s)));
      setFavoriteError("Couldn't save that favorite — check your connection and try again.");
    }
  }

  /** Gone from the list at once; back in its place if the delete fails. */
  async function deleteSheet(id: string) {
    const sheet = sheets.find((s) => s.id === id);
    setFavoriteError(null);
    setSheets((prev) => prev.filter((s) => s.id !== id));
    const deleted = (async () => {
      const { error } = await (await getSb()).from("lead_sheets").delete().eq("id", id);
      if (error) throw error;
    })();
    if (await trackWrite(id, deleted)) {
      await forgetSheet(id).catch(() => {});
      return;
    }
    forgetWrite(id);
    if (sheet) setSheets((prev) => (prev.some((s) => s.id === id) ? prev : [...prev, sheet]));
    setFavoriteError("Couldn't delete that song: check your connection and try again.");
  }

  const sortedSheets = useMemo(() => sortLibrary(sheets, sortOrder), [sheets, sortOrder]);
  /** Every label in use, for the filter row and the dialog's suggestions. */
  const libraryLabels = useMemo(() => allLabels(sheets), [sheets]);
  // A filter on a label that has since left its last song filters nothing.
  const labelFilter = pickedLabel && libraryLabels.some((l) => l.toLowerCase() === pickedLabel.toLowerCase()) ? pickedLabel : null;
  const visibleSheets = useMemo(() => {
    const found = searchLibrary(sortedSheets, query);
    return labelFilter ? found.filter((s) => hasLabel(s.metadata, labelFilter)) : found;
  }, [sortedSheets, query, labelFilter]);

  return {
    user,
    authLoading,
    listReady,
    sheets,
    sortedSheets,
    visibleSheets,
    offline,
    cachedIds,
    favoriteError,
    query,
    setQuery,
    libraryLabels,
    labelFilter,
    setLabelFilter,
    density,
    setDensity,
    sortOrder,
    setSortOrder,
    loadSheets,
    createSheet,
    setVisibility,
    toggleFavorite,
    setFinished,
    setLabels,
    deleteSheet,
  };
}

/**
 * Add a song to a user's library and return its id. The default template unless told otherwise; the
 * progressions tool passes a title, key and first verse.
 *
 * The id is made here and the song is put in the device's copy first, so the
 * caller can open it straight away: the editor and the preview draw from that
 * copy and wait for the insert (pendingWrites) before asking the server. If
 * the insert fails they say so and go back to the library. With no
 * connection there is nothing to wait for, so that is refused here instead.
 */
export async function insertSheet(
  userId: string,
  init: Partial<Pick<LeadSheet, "title" | "key" | "general_notes" | "sections">> = {},
  source = "library"
): Promise<string | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return null;
  const sb = await loadClient();
  if (!sb) return null;
  const now = new Date().toISOString();
  const row = {
    id: crypto.randomUUID(),
    user_id: userId,
    title: "Untitled",
    key: "",
    tempo: null,
    general_notes: "",
    sections: defaultSections(),
    created_at: now,
    updated_at: now,
    ...init,
  };
  const attempt = async (): Promise<boolean> => {
    const { error } = await sb.from("lead_sheets").insert(row);
    // 23505: the first try did land and only its answer was lost.
    return !error || error.code === "23505";
  };
  const inserted = (async () => {
    if (await attempt().catch(() => false)) return true;
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return attempt();
  })();
  void trackWrite(row.id, inserted).then((ok) => {
    if (ok) track("song_create", { source });
  });
  await cacheSheet({ ...row, metadata: {}, visibility: "private" } as LeadSheet).catch(() => {});
  return row.id;
}
