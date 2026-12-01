import { useSyncExternalStore } from "react";
import { openDB, type IDBPDatabase } from "idb";
import type { ChordType } from "./chordVoicings";
import { STANDARD_TUNING, tuningById } from "./tunings";

/**
 * The one set of guitar settings every tool reads, saved in IndexedDB.
 *
 * IndexedDB is asynchronous, so nothing is known at first render. `ready` says
 * when the saved values have arrived; a view that draws chords waits for it,
 * rather than drawing the defaults and then visibly swapping them. Memory is the
 * source of truth once loaded and IndexedDB only mirrors it, so a browser with
 * storage blocked still gets working settings for the visit.
 */
export interface GuitarSettings {
  rootNote: string;
  chordType: ChordType;
  useFlats: boolean;
  tuningId: string;
  /**
   * Where the fretting hand sits: position N puts the index finger at fret N.
   * null is open position, the lowest way to play each chord.
   */
  position: number | null;
}

/** Highest position the pickers offer. */
export const MAX_POSITION = 12;

const DEFAULTS: GuitarSettings = {
  rootNote: "C",
  chordType: "Major",
  useFlats: false,
  tuningId: STANDARD_TUNING.id,
  position: null,
};

const DB_NAME = "guitar-settings";
const STORE = "settings";
const RECORD_KEY = "current";

interface State {
  settings: GuitarSettings;
  ready: boolean;
}

/** What the server renders, and what the client hydrates against. */
const SERVER_STATE: State = { settings: DEFAULTS, ready: false };

/**
 * A synchronous copy of the settings in localStorage. IndexedDB can only be
 * read asynchronously, so without this every guitar tool drew nothing until
 * that read came back; with it, a returning visitor's settings are known the
 * moment the page's script runs. IndexedDB stays the record and is still read
 * on start, in case the copy is missing or stale.
 */
const MIRROR_KEY = "guitar-settings";

function readMirror(): GuitarSettings | null {
  try {
    const raw = typeof window === "undefined" ? null : localStorage.getItem(MIRROR_KEY);
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<GuitarSettings>) } : null;
  } catch {
    return null;
  }
}

function writeMirror(settings: GuitarSettings): void {
  try {
    localStorage.setItem(MIRROR_KEY, JSON.stringify(settings));
  } catch {
    // Storage blocked or full: IndexedDB still has them.
  }
}

const mirrored = readMirror();
let state: State = mirrored ? { settings: mirrored, ready: true } : SERVER_STATE;
let started = false;
let database: Promise<IDBPDatabase> | null = null;
let otherTabs: BroadcastChannel | null = null;
const listeners = new Set<() => void>();

function publish(settings: GuitarSettings): void {
  // Same values as already shown: keep the object, so nothing re-renders.
  if (state.ready && JSON.stringify(state.settings) === JSON.stringify(settings)) return;
  state = { settings, ready: true };
  for (const listener of listeners) listener();
}

function openDatabase(): Promise<IDBPDatabase> {
  database ??= openDB(DB_NAME, 1, {
    upgrade(db) {
      db.createObjectStore(STORE);
    },
  });
  return database;
}

async function loadSaved(): Promise<void> {
  try {
    const db = await openDatabase();
    const saved: Partial<GuitarSettings> | undefined = await db.get(STORE, RECORD_KEY);
    const settings = { ...DEFAULTS, ...saved };
    writeMirror(settings);
    publish(settings);
  } catch {
    publish(DEFAULTS);
  }
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  if (!started) {
    started = true;
    void loadSaved();
    // Another tab's change has to land here too, or this tab's next save would
    // write its stale copy over it.
    if (typeof BroadcastChannel !== "undefined") {
      otherTabs = new BroadcastChannel(DB_NAME);
      otherTabs.onmessage = (event: MessageEvent<GuitarSettings>) => publish(event.data);
    }
  }
  return () => listeners.delete(onChange);
}

/** Change some settings, everywhere, and save them. */
export function updateGuitarSettings(patch: Partial<GuitarSettings>): void {
  const settings = { ...state.settings, ...patch };
  writeMirror(settings);
  publish(settings);
  otherTabs?.postMessage(settings);
  openDatabase()
    .then((db) => db.put(STORE, settings, RECORD_KEY))
    .catch(() => {
      // Storage blocked — the settings still work for this visit.
    });
}

export function useGuitarSettings() {
  const { settings, ready } = useSyncExternalStore(
    subscribe,
    () => state,
    () => SERVER_STATE
  );
  return { ...settings, tuning: tuningById(settings.tuningId), ready };
}
