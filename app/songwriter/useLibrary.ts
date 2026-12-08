"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/app/hooks/useAuth";
import { track } from "@/app/lib/analytics";
import type { LeadSheet } from "./shared";
import { defaultSections } from "./defaultTemplate";
import { cacheSheet, cacheSheetList, forgetSheet, getCachedSheetList, getCachedSheetIds } from "./offlineCache";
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
 * usually finds it already read. Used once; later loads read afresh.
 */
let earlyCachedList: Promise<LeadSheet[] | null> | null =
  typeof window !== "undefined" ? getCachedSheetList().catch(() => null) : null;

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
      const early = earlyCachedList;
      earlyCachedList = null;
      const cached = await (early ?? getCachedSheetList()).catch(() => null);
      if (cached?.length) {
        setSheets((current) => (current.length ? current : cached));
        setListReady(true);
      }
    }
    try {
      const { data, error } = await (await getSb())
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

  async function setVisibility(sheet: LeadSheet, visibility: Visibility) {
    const { error } = await (await getSb()).from("lead_sheets").update({ visibility }).eq("id", sheet.id);
    if (error) {
      setFavoriteError("Could not change who can see that song.");
      return;
    }
    setSheets((current) => current.map((s) => (s.id === sheet.id ? { ...s, visibility } : s)));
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

  async function deleteSheet(id: string) {
    await (await getSb()).from("lead_sheets").delete().eq("id", id);
    setSheets((prev) => prev.filter((s) => s.id !== id));
    await forgetSheet(id).catch(() => {});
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
 */
export async function insertSheet(
  userId: string,
  init: Partial<Pick<LeadSheet, "title" | "key" | "general_notes" | "sections">> = {},
  source = "library"
): Promise<string | null> {
  const sb = await loadClient();
  if (!sb) return null;
  const { data } = await sb
    .from("lead_sheets")
    .insert({
      user_id: userId,
      title: "Untitled",
      key: "",
      tempo: null,
      general_notes: "",
      sections: defaultSections(),
      ...init,
    })
    .select("id")
    .single();
  if (data?.id) track("song_create", { source });
  return data?.id ?? null;
}
