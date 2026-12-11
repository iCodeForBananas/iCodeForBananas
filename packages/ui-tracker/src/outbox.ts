/**
 * A transport that queues events in storage and sends them in batches, on
 * a timer and when the page is hidden, so a click never waits on the
 * network. A batch the sender rejects stays queued for the next try. The
 * sender is yours: an HTTP POST, a database insert, a beacon.
 */
import { browserStorage, readArray, writeArray } from "./storage";
import type { KeyValueStore, TrackerEvent, Transport } from "./types";

export interface OutboxOptions {
  /** Sends one batch, oldest first. Resolve true when it was accepted; false or a throw keeps it queued. */
  send: (batch: TrackerEvent[]) => Promise<boolean>;
  key?: string;
  /** Unsent events kept at most, newest last. */
  maxQueued?: number;
  batchSize?: number;
  intervalMs?: number;
  storage?: KeyValueStore | null;
}

export interface Outbox {
  /** Pass this as one of the tracker's transports. */
  transport: Transport;
  /** Sends queued batches until the queue is empty or a send fails. */
  flush(): Promise<void>;
  /** Starts the periodic and on-hide flushes. Returns a stop function. */
  start(): () => void;
  /** What is waiting to go. */
  queued(): TrackerEvent[];
}

export function createOutbox(options: OutboxOptions): Outbox {
  const { send, key = "ui-tracker-outbox-v1", maxQueued = 2000, batchSize = 200, intervalMs = 15_000 } = options;
  const store = () => (options.storage !== undefined ? options.storage : browserStorage());
  const read = () => readArray<TrackerEvent>(store(), key);
  const write = (events: TrackerEvent[]) => writeArray(store(), key, events, maxQueued);
  let flushing = false;

  const flush = async () => {
    if (flushing) return;
    flushing = true;
    try {
      for (;;) {
        const batch = read().slice(0, batchSize);
        if (!batch.length) return;
        if (!(await send(batch))) return;
        // Re-read: more may have been queued while this batch was in flight.
        write(read().slice(batch.length));
      }
    } catch {
      // Offline or the receiver is down: try again on the next tick.
    } finally {
      flushing = false;
    }
  };

  return {
    transport: (e) => {
      const out = read();
      out.push(e);
      write(out);
    },
    flush,
    queued: read,
    start() {
      if (typeof window === "undefined") return () => {};
      const go = () => void flush();
      const onHide = () => document.visibilityState === "hidden" && go();
      const timer = window.setInterval(go, intervalMs);
      document.addEventListener("visibilitychange", onHide);
      window.addEventListener("pagehide", go);
      go();
      return () => {
        window.clearInterval(timer);
        document.removeEventListener("visibilitychange", onHide);
        window.removeEventListener("pagehide", go);
      };
    },
  };
}
