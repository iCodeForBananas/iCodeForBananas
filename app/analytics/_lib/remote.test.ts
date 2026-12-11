import { beforeEach, describe, expect, it, vi } from "vitest";
import { fromRow, toRow } from "./remote";
import type { UiEvent } from "./journey";

const e: UiEvent = { t: 1.6, session: "s", kind: "click", action: "a", label: "x".repeat(300), path: "/p", workspace: "Music" };

describe("toRow / fromRow", () => {
  it("stores a section view as a prefixed view and reads it back as a section", () => {
    const sec: UiEvent = { ...e, kind: "section", action: "songwriter.share-menu", label: "Share" };
    const row = toRow(sec);
    expect(row.kind).toBe("view");
    expect(row.action).toBe("section:songwriter.share-menu");
    expect(fromRow(row)).toEqual({ ...sec, t: 2 });
  });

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

const { loadRemoteEvents, sendBatch } = await import("./remote");

describe("sendBatch", () => {
  beforeEach(() => {
    db.inserted = [];
    db.failInsert = false;
  });

  it("inserts the batch as rows", async () => {
    expect(await sendBatch([e, { ...e, t: 5 }])).toBe(true);
    expect(db.inserted).toHaveLength(1);
    expect(db.inserted[0]).toHaveLength(2);
  });

  it("reports a failed insert so the outbox keeps the batch", async () => {
    db.failInsert = true;
    expect(await sendBatch([e])).toBe(false);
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
