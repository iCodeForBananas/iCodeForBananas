import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fromRow, toRow } from "./remote";
import type { UiEvent } from "./journey";

const e: UiEvent = { t: 1.6, session: "s", kind: "click", action: "a", label: "x".repeat(300), path: "/p", workspace: "Music" };

describe("toRow / fromRow", () => {
  it("clips fields to the table's checks and rounds the time", () => {
    const r = toRow(e);
    expect(r.t).toBe(2);
    expect(r.label).toHaveLength(200);
    expect(r).not.toHaveProperty("user_id");
  });

  it("round-trips, reading t back as a number", () => {
    const back = fromRow({ ...toRow({ ...e, label: "Save" }), t: "1700000000000" as unknown as number });
    expect(back).toEqual({ ...e, t: 1700000000000, label: "Save" });
  });
});

// ─── Against a fake backend ──────────────────────────────────────────────────


const db = vi.hoisted(() => ({
  inserted: [] as unknown[][],
  failInsert: false,
  viewer: true,
  rows: [] as { t: number }[],
}));

vi.mock("@/utils/backend/client", () => ({
  createClient: () => ({
    from: () => ({
      insert: async (rows: unknown[]) => {
        if (db.failInsert) return { error: { message: "down" } };
        db.inserted.push(rows);
        return { error: null };
      },
      select: () => {
        let since = 0;
        const q = {
          gte: (_c: string, v: number) => ((since = v), q),
          order: () => q,
          range: async (from: number, to: number) => {
            const all = db.rows.filter((r) => r.t >= since).sort((a, b) => b.t - a.t);
            return { data: all.slice(from, to + 1), error: null };
          },
        };
        return q;
      },
    }),
    rpc: async () => ({ data: db.viewer, error: null }),
  }),
}));

const { flushOutbox, loadRemoteEvents, OUTBOX_KEY, queueRemote } = await import("./remote");

describe("outbox", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });
    db.inserted = [];
    db.failInsert = false;
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sends queued events in batches of 200 and empties the outbox", async () => {
    for (let i = 0; i < 450; i++) queueRemote({ ...e, t: i, label: "x" });
    await flushOutbox();
    expect(db.inserted.map((b) => b.length)).toEqual([200, 200, 50]);
    expect(localStorage.getItem(OUTBOX_KEY)).toBeNull();
  });

  it("keeps events queued when a send fails", async () => {
    queueRemote({ ...e, label: "x" });
    db.failInsert = true;
    await flushOutbox();
    expect(JSON.parse(localStorage.getItem(OUTBOX_KEY)!)).toHaveLength(1);
  });
});

describe("loadRemoteEvents", () => {
  it("pages past 1,000 rows and returns oldest first", async () => {
    db.viewer = true;
    db.rows = Array.from({ length: 2500 }, (_, i) => toRow({ ...e, t: i, label: "x" }));
    const r = await loadRemoteEvents(100);
    expect(r.status).toBe("ok");
    if (r.status !== "ok") return;
    expect(r.events).toHaveLength(2400);
    expect(r.events[0].t).toBe(100);
    expect(r.events.at(-1)!.t).toBe(2499);
  });

  it("says so when the account is not a viewer", async () => {
    db.viewer = false;
    expect(await loadRemoteEvents(0)).toEqual({ status: "not-viewer" });
  });
});
