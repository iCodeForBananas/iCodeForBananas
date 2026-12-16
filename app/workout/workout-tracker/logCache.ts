/**
 * The last workout log this browser saw, per account, so the page can show it
 * on the first paint instead of waiting on the database. The fetch that
 * follows replaces it; this is only ever a head start.
 */
const KEY_PREFIX = "workout-logs:v1:";

export function loadCachedLogs<T>(userId: string, storage: Pick<Storage, "getItem"> = localStorage): T[] | null {
  try {
    const raw = storage.getItem(KEY_PREFIX + userId);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : null;
  } catch {
    return null;
  }
}

export function saveCachedLogs<T>(userId: string, logs: T[], storage: Pick<Storage, "setItem"> = localStorage): void {
  try {
    storage.setItem(KEY_PREFIX + userId, JSON.stringify(logs));
  } catch {
    // Private browsing or a full quota. The page still works from the network.
  }
}
