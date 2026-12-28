import { describe, expect, it } from "vitest";
import { issuesFor, lineTotals, packetHtml, parseAmount, summarize, type BudgetLine, type Cost } from "./invoice";
import { SAMPLE_COSTS, SAMPLE_LINES, SAMPLE_PERIOD } from "./sample";

const lines: BudgetLine[] = [{ id: "a", name: "Supplies", budget: 10000, billed: 4000 }];
const cost = (over: Partial<Cost> = {}): Cost => ({
  id: "1", date: "2026-11-03", description: "Paper", type: "supplies", amount: 2000, lineId: "a", proof: ["Itemized receipt", "Payment record"], ...over,
});
const kinds = (c: Cost, all = [c]) => issuesFor(c, all, lines, "2026-11").map((i) => i.kind);

describe("grant invoice checks", () => {
  it("passes a complete cost", () => expect(kinds(cost())).toEqual([]));
  it("lists each missing proof", () => expect(kinds(cost({ proof: [] }))).toEqual(["proof", "proof"]));
  it("flags dates outside the month and unknown lines", () => {
    expect(kinds(cost({ date: "2026-10-31" }))).toEqual(["date"]);
    expect(kinds(cost({ lineId: "" }))).toEqual(["line"]);
  });
  it("flags duplicates whatever the case or spacing", () => {
    const a = cost();
    const b = cost({ id: "2", description: " paper " });
    expect(kinds(a, [a, b])).toEqual(["duplicate"]);
    expect(kinds(a, [a, cost({ id: "3", amount: 2001 })])).toEqual([]);
  });
  it("counts earlier invoices against the budget", () => {
    expect(lineTotals([cost()], lines)[0].remaining).toBe(4000);
    const over = summarize([cost({ amount: 6001 })], lines, "2026-11");
    expect(over.overBudget).toEqual(["Supplies"]);
    expect(over.canSend).toBe(false);
  });
  it("is not ready when empty, and is when everything is on file", () => {
    expect(summarize([], lines, "2026-11").canSend).toBe(false);
    expect(summarize([cost()], lines, "2026-11").canSend).toBe(true);
  });
  it("reads amounts", () => {
    expect(parseAmount("$1,234.50")).toBe(123450);
    for (const bad of ["", "0", "-5", "1.234", "abc"]) expect(parseAmount(bad)).toBeNull();
  });
  it("escapes what people type into the packet", () => {
    const html = packetHtml([cost({ description: "<script>x</script>" })], lines, "2026-11");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
  it("starts the sample with gaps to fix", () => {
    const s = summarize(SAMPLE_COSTS, SAMPLE_LINES, SAMPLE_PERIOD);
    expect(s.ready).toBe(2);
    expect(s.issueCount).toBe(6);
  });
});
