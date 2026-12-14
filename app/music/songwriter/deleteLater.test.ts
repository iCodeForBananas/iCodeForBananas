import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sent: string[] = [];
let refuse = false;

vi.mock("@/utils/backend/client", () => ({
  createClient: () => ({
    from: () => ({
      delete: () => ({
        eq: (_col: string, id: string) => ({
          select: async () => {
            sent.push(id);
            return refuse ? { data: [], error: null } : { data: [{ id }], error: null };
          },
        }),
      }),
    }),
  }),
}));
vi.mock("./offlineCache", () => ({ forgetSheet: async () => {} }));
vi.mock("@/app/lib/analytics", () => ({ track: () => {} }));

const { UNDO_MS, deleteState, isDeleted, scheduleDelete, undoDelete } = await import("./deleteLater");

describe("deleteLater", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    sent.length = 0;
    refuse = false;
  });
  afterEach(() => vi.useRealTimers());

  it("hides the song at once but sends nothing until the undo window passes", async () => {
    scheduleDelete("a", "Song A");
    expect(isDeleted(deleteState(), "a")).toBe(true);
    await vi.advanceTimersByTimeAsync(UNDO_MS - 1);
    expect(sent).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent).toEqual(["a"]);
    expect(deleteState().pending).toEqual([]);
    expect(isDeleted(deleteState(), "a")).toBe(true);
  });

  it("never sends a delete that was undone, and the song is back", async () => {
    scheduleDelete("b", "Song B");
    undoDelete("b");
    expect(isDeleted(deleteState(), "b")).toBe(false);
    await vi.advanceTimersByTimeAsync(UNDO_MS * 2);
    expect(sent).toEqual([]);
  });

  it("brings the song back and says so when the server refuses", async () => {
    refuse = true;
    scheduleDelete("c", "Song C");
    await vi.advanceTimersByTimeAsync(UNDO_MS);
    expect(sent).toEqual(["c"]);
    expect(isDeleted(deleteState(), "c")).toBe(false);
    expect(deleteState().error).toContain("Song C");
  });
});
