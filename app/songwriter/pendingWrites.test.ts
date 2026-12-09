import { describe, expect, it } from "vitest";
import { forgetWrite, trackWrite, writeSettled, writesSettled } from "./pendingWrites";

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("pendingWrites", () => {
  it("has nothing to wait for on a song with no write out", async () => {
    expect(await writeSettled("none")).toBe(true);
  });

  it("holds a reader until the write lands", async () => {
    const write = deferred<void>();
    void trackWrite("a", write.promise);
    let done = false;
    void writeSettled("a").then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    write.resolve();
    expect(await writeSettled("a")).toBe(true);
  });

  it("reports a rejected write, and one that resolves false, as failed and keeps saying so", async () => {
    await trackWrite("b", Promise.reject(new Error("offline")));
    expect(await writeSettled("b")).toBe(false);
    await trackWrite("c", Promise.resolve(false));
    expect(await writeSettled("c")).toBe(false);
    forgetWrite("c");
    expect(await writeSettled("c")).toBe(true);
  });

  it("waits for every write to a song, in order", async () => {
    const first = deferred<void>();
    const second = deferred<void>();
    void trackWrite("d", first.promise);
    void trackWrite("d", second.promise);
    let done = false;
    void writeSettled("d").then(() => (done = true));
    first.resolve();
    await new Promise((r) => setTimeout(r, 0));
    expect(done).toBe(false);
    second.resolve();
    expect(await writeSettled("d")).toBe(true);
  });

  it("waits for all songs at once", async () => {
    const write = deferred<void>();
    void trackWrite("e", write.promise);
    let done = false;
    void writesSettled().then(() => (done = true));
    await new Promise((r) => setTimeout(r, 0));
    expect(done).toBe(false);
    write.resolve();
    await writesSettled();
    expect(done).toBe(true);
  });
});
