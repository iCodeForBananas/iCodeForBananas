/**
 * Writes this tab has sent and not yet heard back about, by song id.
 *
 * The app moves on before a write lands: a new song opens in the editor while
 * its row is still being inserted, Preview opens while the last save is on
 * the wire, a deleted song leaves the library at once. The page that opens
 * next draws from the device's copy, which already has the change, and waits
 * here before asking the server, so it never reads the row from just before
 * the write and puts the old version back on screen.
 */
const writes = new Map<string, Promise<boolean>>();

/**
 * Remember a write until it settles. It counts as failed when it rejects or
 * resolves to false. A failure is kept, so a page opened after it failed
 * still finds out; a success is forgotten.
 */
export function trackWrite(id: string, write: Promise<unknown>): Promise<boolean> {
  const before = writes.get(id);
  const settled: Promise<boolean> = Promise.resolve(before ?? true).then((ok) =>
    write.then(
      (result) => ok && result !== false,
      () => false
    )
  );
  writes.set(id, settled);
  void settled.then((ok) => {
    if (ok && writes.get(id) === settled) writes.delete(id);
  });
  return settled;
}

/** Resolves once nothing is on the wire for this song: false if a write to it failed. */
export const writeSettled = (id: string): Promise<boolean> => writes.get(id) ?? Promise.resolve(true);

/** Resolves once nothing is on the wire for any song. */
export const writesSettled = (): Promise<void> => Promise.all([...writes.values()]).then(() => {});

/** Drop what is remembered about a song, once its failure has been reported. */
export const forgetWrite = (id: string): void => void writes.delete(id);
