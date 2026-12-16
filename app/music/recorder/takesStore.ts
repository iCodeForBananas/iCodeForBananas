import { openDB, type DBSchema, type IDBPDatabase } from "idb";

/**
 * Finished takes, kept in IndexedDB so a reload or a closed tab doesn't lose
 * them before they've been downloaded. Nothing leaves the browser.
 */

export interface TakeFile {
  /** "Stereo", "Input 1", "Input 2". */
  label: string;
  blob: Blob;
}

export interface Take {
  id: string;
  name: string;
  createdAt: number;
  durationSec: number;
  sampleRate: number;
  bitDepth: number;
  files: TakeFile[];
  /** The Songwriter song this was recorded against, when there was one. */
  songId?: string;
  /** The folder on this computer its files were written into, by name; see takesFolder. */
  savedTo?: string;
}

interface RecorderDB extends DBSchema {
  takes: { key: string; value: Take; indexes: { createdAt: number } };
}

let dbPromise: Promise<IDBPDatabase<RecorderDB>> | null = null;

function db(): Promise<IDBPDatabase<RecorderDB>> {
  if (!dbPromise) {
    dbPromise = openDB<RecorderDB>("recorder-takes", 1, {
      upgrade(database) {
        const store = database.createObjectStore("takes", { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
      },
      blocking() {
        void dbPromise?.then((d) => d.close());
        dbPromise = null;
      },
    });
  }
  return dbPromise;
}

/** Newest first. */
export async function listTakes(): Promise<Take[]> {
  const all = await (await db()).getAllFromIndex("takes", "createdAt");
  return all.reverse();
}

export async function saveTake(take: Take): Promise<void> {
  await (await db()).put("takes", take);
}

export async function deleteTake(id: string): Promise<void> {
  await (await db()).delete("takes", id);
}

/** Takes recorded against one song, newest first. */
export async function listTakesForSong(songId: string): Promise<Take[]> {
  return (await listTakes()).filter((t) => t.songId === songId);
}

/** The file extension for a take's file: WAV from the Recorder, whatever the browser gave a sketch. */
export function takeFileExtension(blob: Blob): string {
  const t = blob.type;
  if (t.includes("wav")) return "wav";
  if (t.includes("mp4") || t.includes("aac")) return "m4a";
  if (t.includes("ogg")) return "ogg";
  if (t.includes("webm")) return "webm";
  return "wav";
}
