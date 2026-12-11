import { describe, expect, it } from "vitest";
import { createOutbox } from "./outbox";
import { memoryStore } from "./memoryStore.test-helper";
import type { TrackerEvent } from "./types";

const e = (t: number): TrackerEvent => ({ t, session: "s", kind: "click", action: "a", label: "", path: "/", workspace: "" });

describe("createOutbox", () => {
  it("sends queued events in batches and empties the queue", async () => {
    const sent: number[] = [];
    const box = createOutbox({ storage: memoryStore(), batchSize: 200, send: async (b) => (sent.push(b.length), true) });
    for (let i = 0; i < 450; i++) box.transport(e(i));
    await box.flush();
    expect(sent).toEqual([200, 200, 50]);
    expect(box.queued()).toEqual([]);
  });

  it("keeps a rejected or failed batch queued", async () => {
    const reject = createOutbox({ storage: memoryStore(), send: async () => false });
    reject.transport(e(1));
    await reject.flush();
    expect(reject.queued()).toHaveLength(1);

    const boom = createOutbox({ storage: memoryStore(), send: async () => { throw new Error("offline"); } });
    boom.transport(e(1));
    await boom.flush();
    expect(boom.queued()).toHaveLength(1);
  });

  it("keeps only the newest maxQueued", () => {
    const box = createOutbox({ storage: memoryStore(), maxQueued: 2, send: async () => true });
    [1, 2, 3].forEach((t) => box.transport(e(t)));
    expect(box.queued().map((x) => x.t)).toEqual([2, 3]);
  });
});
