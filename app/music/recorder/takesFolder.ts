import { openDB } from "idb";
import { safeFileName } from "./wav";
import { takeFileExtension, type Take } from "./takesStore";

/**
 * A folder on this computer that takes are written into as they finish, so
 * they are ordinary files on disk rather than something to download one at a
 * time. This is the browser's File System Access API: the person picks a
 * folder once, the browser asks them to allow it, and the page can then write
 * there. It exists in Chrome and Edge on a computer; elsewhere the Recorder
 * saves each take as a download (`downloadTake`).
 *
 * The choice is remembered (the folder's handle can be kept in IndexedDB),
 * but the permission is not: after a reload the browser wants a click before
 * the page may write again, which is what `folderAccess` with `ask` is for.
 */

type Access = "granted" | "prompt" | "denied";

/** The parts of the API TypeScript's DOM types do not carry yet. */
interface FolderHandle extends FileSystemDirectoryHandle {
  queryPermission?: (options: { mode: "readwrite" }) => Promise<Access>;
  requestPermission?: (options: { mode: "readwrite" }) => Promise<Access>;
}
type Picker = (options: { mode: "readwrite"; id: string; startIn?: string }) => Promise<FolderHandle>;

export type TakesFolder = FileSystemDirectoryHandle;

export const folderSupported = (): boolean => typeof window !== "undefined" && "showDirectoryPicker" in window;

const store = () =>
  openDB("recorder-folder", 1, {
    upgrade(database) {
      database.createObjectStore("kv");
    },
  });

/** The folder picked on an earlier visit, if any. */
export async function savedFolder(): Promise<TakesFolder | null> {
  if (!folderSupported()) return null;
  try {
    return ((await (await store()).get("kv", "folder")) as TakesFolder | undefined) ?? null;
  } catch {
    return null;
  }
}

/** Ask for a folder. Null when the picker is closed without choosing one. */
export async function chooseFolder(): Promise<TakesFolder | null> {
  try {
    const picker = (window as unknown as { showDirectoryPicker: Picker }).showDirectoryPicker;
    const folder = await picker({ mode: "readwrite", id: "recorder-takes", startIn: "music" });
    await (await store()).put("kv", folder, "folder");
    return folder;
  } catch {
    return null;
  }
}

export async function forgetFolder(): Promise<void> {
  try {
    await (await store()).delete("kv", "folder");
  } catch {}
}

/**
 * Whether the page may write to the folder now. With `ask` the browser shows
 * its prompt, which it only does in answer to a click.
 */
export async function folderAccess(folder: TakesFolder, ask = false): Promise<boolean> {
  const handle = folder as FolderHandle;
  try {
    if ((await handle.queryPermission?.({ mode: "readwrite" })) === "granted") return true;
    return ask ? (await handle.requestPermission?.({ mode: "readwrite" })) === "granted" : false;
  } catch {
    return false;
  }
}

/**
 * A name nothing in `taken` has, by adding " (2)", " (3)"... before the
 * extension. A second take with the same name must not replace the first.
 */
export function freeName(name: string, taken: ReadonlySet<string>): string {
  const lower = new Set([...taken].map((n) => n.toLowerCase()));
  if (!lower.has(name.toLowerCase())) return name;
  const dot = name.lastIndexOf(".");
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  for (let n = 2; ; n++) {
    const candidate = `${stem} (${n})${ext}`;
    if (!lower.has(candidate.toLowerCase())) return candidate;
  }
}

/** The file names a take is saved under: one per file, labelled when there are several. */
export const takeFileNames = (take: Take): string[] =>
  take.files.map((f) => `${safeFileName(take.name)}${take.files.length > 1 ? ` - ${f.label}` : ""}.${takeFileExtension(f.blob)}`);

/** Write a take's files into the folder. Returns the names they were written as. */
export async function writeTake(folder: TakesFolder, take: Take): Promise<string[]> {
  const taken = new Set<string>();
  for await (const name of (folder as unknown as { keys(): AsyncIterable<string> }).keys()) taken.add(name);
  const names = takeFileNames(take);
  const written: string[] = [];
  for (let i = 0; i < take.files.length; i++) {
    const name = freeName(names[i], taken);
    taken.add(name);
    const file = await folder.getFileHandle(name, { create: true });
    const out = await file.createWritable();
    await out.write(take.files[i].blob);
    await out.close();
    written.push(name);
  }
  return written;
}

/**
 * Save a take's files the way every browser can: as downloads, which land in
 * the device's Downloads folder (or wherever the browser is set to put them).
 * For phones and browsers without folder access.
 */
export function downloadTake(take: Take): void {
  takeFileNames(take).forEach((name, i) => {
    const url = URL.createObjectURL(take.files[i].blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    // Long enough for the browser to start reading it.
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  });
}
