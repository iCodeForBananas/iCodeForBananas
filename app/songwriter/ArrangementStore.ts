"use client";

// Local-first arrangement track storage.
// IndexedDB is primary (works offline); the backend plus S3 is the cloud sync target.

// ── Types ─────────────────────────────────────────────────────────────────────

export interface LocalTrack {
  id:          string;
  sheetId:     string;
  name:        string;
  type:        "guitar" | "vocals" | "other";
  mimeType:    string;
  blob:        Blob;
  durationSec: number;
  volume:      number;        // 0–1
  muted:       boolean;
  offsetMs:    number;        // latency compensation (playback start shift)
  createdAt:   number;        // Date.now()
  syncedAt:    number | null; // null = pending sync
  storagePath: string | null; // S3 key once synced
}

// ── IndexedDB ─────────────────────────────────────────────────────────────────

const DB_NAME = "iCFB_arrangements";
const DB_VER  = 1;
const STORE   = "tracks";

let _db: IDBDatabase | null = null;

async function openDB(): Promise<IDBDatabase> {
  if (_db) return _db;
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex("sheetId",  "sheetId",  { unique: false });
    };
    req.onsuccess = () => { _db = req.result; resolve(_db!); };
    req.onerror   = () => reject(req.error);
  });
}

export async function getTracksForSheet(sheetId: string): Promise<LocalTrack[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly")
      .objectStore(STORE).index("sheetId").getAll(sheetId);
    req.onsuccess = () =>
      resolve((req.result as LocalTrack[]).sort((a, b) => a.createdAt - b.createdAt));
    req.onerror = () => reject(req.error);
  });
}

export async function saveTrack(track: LocalTrack): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(track);
    tx.oncomplete = () => resolve();
    tx.onerror    = () => reject(tx.error);
  });
}

export async function updateTrackMeta(
  id: string,
  patch: Partial<Omit<LocalTrack, "id" | "sheetId" | "blob">>,
): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx    = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const get   = store.get(id);
    get.onsuccess = () => {
      const t = get.result as LocalTrack | undefined;
      if (t) store.put({ ...t, ...patch });
    };
    tx.oncomplete = () => resolve();
    tx.onerror    = () => reject(tx.error);
  });
}

export async function removeTrackFromDB(id: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror    = () => reject(tx.error);
  });
}

async function getUnsyncedTracks(): Promise<LocalTrack[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
    req.onsuccess = () =>
      resolve((req.result as LocalTrack[]).filter(t => t.syncedAt === null));
    req.onerror = () => reject(req.error);
  });
}

// ── Cloud sync ───────────────────────────────────────────────────────────────
// Rows go to the backend's arrangement_tracks table; the audio itself goes to
// S3 through short-lived URLs from /api/arrangement-audio, which signs only
// paths under the signed-in user's own prefix.

function mimeToExt(mime: string): string {
  if (mime.startsWith("audio/mp4"))  return "m4a";
  if (mime.startsWith("audio/ogg"))  return "ogg";
  return "webm";
}

async function signedAudio(
  op: "put" | "get" | "delete",
  path: string,
  contentType?: string
): Promise<{ url?: string; contentType?: string }> {
  const res = await fetch("/api/arrangement-audio", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ op, path, contentType }),
  });
  if (!res.ok) throw new Error(`audio ${op} ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function signedInBackend() {
  const { createClient } = await import("@/utils/backend/client");
  const backend = createClient();
  if (!backend) return null;
  const { data } = await backend.auth.getSession();
  const user = data?.session?.user;
  return user ? { backend, user } : null;
}

/** Upload any unsynced local tracks. Safe to call repeatedly. */
export async function syncToCloud(): Promise<void> {
  if (typeof window === "undefined") return;
  const signedIn = await signedInBackend();
  if (!signedIn) return;
  const { backend, user } = signedIn;

  for (const track of await getUnsyncedTracks()) {
    const ext  = mimeToExt(track.mimeType);
    const path = `${user.id}/${track.sheetId}/${track.id}.${ext}`;

    try {
      const { url, contentType } = await signedAudio("put", path, track.mimeType);
      const put = await fetch(url!, { method: "PUT", headers: { "content-type": contentType! }, body: track.blob });
      if (!put.ok) throw new Error(`S3 ${put.status}`);
    } catch (err) {
      console.warn("[arrangement] upload failed", err instanceof Error ? err.message : err);
      continue;
    }

    const { error: dbErr } = await backend.from("arrangement_tracks").upsert({
      id:           track.id,
      sheet_id:     track.sheetId,
      user_id:      user.id,
      name:         track.name,
      type:         track.type,
      mime_type:    track.mimeType,
      storage_path: path,
      duration_sec: track.durationSec,
      volume:       track.volume,
      muted:        track.muted,
      offset_ms:    track.offsetMs,
      created_at:   new Date(track.createdAt).toISOString(),
    });
    if (dbErr) { console.warn("[arrangement] db upsert failed", dbErr.message); continue; }

    await updateTrackMeta(track.id, { syncedAt: Date.now(), storagePath: path });
  }
}

/** Pull tracks from the cloud that aren't in local IndexedDB. */
export async function fetchFromCloud(sheetId: string): Promise<void> {
  if (typeof window === "undefined") return;
  const signedIn = await signedInBackend();
  if (!signedIn) return;
  const { backend } = signedIn;

  const { data: rows, error } = await backend
    .from("arrangement_tracks")
    .select("*")
    .eq("sheet_id", sheetId)
    .order("created_at");
  if (error || !rows) return;

  const local    = await getTracksForSheet(sheetId);
  const localIds = new Set(local.map(t => t.id));

  for (const row of rows) {
    if (localIds.has(row.id)) continue;

    let blob: Blob;
    try {
      const { url } = await signedAudio("get", row.storage_path);
      const res = await fetch(url!);
      if (!res.ok) throw new Error(`S3 ${res.status}`);
      blob = await res.blob();
    } catch (err) {
      console.warn("[arrangement] download failed", err instanceof Error ? err.message : err);
      continue;
    }

    await saveTrack({
      id:          row.id,
      sheetId:     row.sheet_id,
      name:        row.name,
      type:        row.type as LocalTrack["type"],
      mimeType:    row.mime_type ?? "audio/webm",
      blob,
      durationSec: row.duration_sec,
      volume:      row.volume,
      muted:       row.muted,
      offsetMs:    row.offset_ms,
      createdAt:   new Date(row.created_at).getTime(),
      syncedAt:    Date.now(),
      storagePath: row.storage_path,
    });
  }
}

/** Delete a track from the cloud (if synced) and from local IndexedDB. */
export async function deleteTrackEverywhere(track: LocalTrack): Promise<void> {
  if (track.storagePath) {
    const signedIn = await signedInBackend();
    if (signedIn) {
      await signedAudio("delete", track.storagePath).catch((err) =>
        console.warn("[arrangement] audio delete failed", err instanceof Error ? err.message : err)
      );
      await signedIn.backend.from("arrangement_tracks").delete().eq("id", track.id);
    }
  }
  await removeTrackFromDB(track.id);
}
