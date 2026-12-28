/** The rules behind the grant invoice demo. Amounts are whole cents. */

export type CostType = "payroll" | "stipend" | "prepaid-card" | "subcontract" | "supplies";

/** Sample proof lists. A real funder publishes its own. */
export const COST_TYPES: Record<CostType, { label: string; proof: string[] }> = {
  payroll: { label: "Payroll", proof: ["Signed timesheet", "Payroll report"] },
  stipend: { label: "Stipend", proof: ["Signed receipt from recipient", "Payment record", "Approval note"] },
  "prepaid-card": { label: "Prepaid cards", proof: ["Purchase receipt", "Card log with last four digits", "Recipient signatures"] },
  subcontract: { label: "Subcontract", proof: ["Signed agreement", "Subcontractor invoice", "Payment record"] },
  supplies: { label: "Supplies", proof: ["Itemized receipt", "Payment record"] },
};

export interface BudgetLine {
  id: string;
  name: string;
  budget: number;
  /** Billed on earlier invoices. */
  billed: number;
}

export interface Cost {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  description: string;
  type: CostType;
  amount: number;
  lineId: string;
  /** Names from COST_TYPES[type].proof that are on file. */
  proof: string[];
}

export interface Issue {
  kind: "proof" | "date" | "duplicate" | "line" | "amount";
  message: string;
}

export function missingProof(cost: Cost): string[] {
  return COST_TYPES[cost.type].proof.filter((p) => !cost.proof.includes(p));
}

const sameCost = (a: Cost, b: Cost) =>
  a.date === b.date && a.amount === b.amount && a.description.trim().toLowerCase() === b.description.trim().toLowerCase();

/** What would hold this cost up. `period` is YYYY-MM. */
export function issuesFor(cost: Cost, costs: Cost[], lines: BudgetLine[], period: string): Issue[] {
  const issues: Issue[] = [];
  if (!(cost.amount > 0)) issues.push({ kind: "amount", message: "Amount is missing" });
  if (!lines.some((l) => l.id === cost.lineId)) issues.push({ kind: "line", message: "No budget line chosen" });
  if (!cost.date.startsWith(`${period}-`)) issues.push({ kind: "date", message: "Date is outside the invoice month" });
  if (costs.some((other) => other.id !== cost.id && sameCost(cost, other)))
    issues.push({ kind: "duplicate", message: "Looks like a duplicate" });
  for (const p of missingProof(cost)) issues.push({ kind: "proof", message: `Missing: ${p}` });
  return issues;
}

export interface LineTotal extends BudgetLine {
  current: number;
  remaining: number;
}

export function lineTotals(costs: Cost[], lines: BudgetLine[]): LineTotal[] {
  return lines.map((line) => {
    const current = costs.filter((c) => c.lineId === line.id).reduce((sum, c) => sum + c.amount, 0);
    return { ...line, current, remaining: line.budget - line.billed - current };
  });
}

export interface Summary {
  total: number;
  ready: number;
  readyAmount: number;
  issueCount: number;
  overBudget: string[];
  canSend: boolean;
}

export function summarize(costs: Cost[], lines: BudgetLine[], period: string): Summary {
  const checked = costs.map((cost) => ({ cost, issues: issuesFor(cost, costs, lines, period) }));
  const ready = checked.filter((c) => c.issues.length === 0);
  const overBudget = lineTotals(costs, lines).filter((l) => l.remaining < 0).map((l) => l.name);
  const issueCount = checked.reduce((n, c) => n + c.issues.length, 0) + overBudget.length;
  return {
    total: costs.reduce((sum, c) => sum + c.amount, 0),
    ready: ready.length,
    readyAmount: ready.reduce((sum, c) => sum + c.cost.amount, 0),
    issueCount,
    overBudget,
    canSend: costs.length > 0 && issueCount === 0,
  };
}

/** "1,234.5" to 123450. Null when it is not a positive amount. */
export function parseAmount(text: string): number | null {
  const clean = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  const cents = Math.round(Number(clean) * 100);
  return cents > 0 ? cents : null;
}

export function money(cents: number): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function periodLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

/** A standalone page that prints as the packet's cover sheet, budget summary and proof index. */
export function packetHtml(costs: Cost[], lines: BudgetLine[], period: string): string {
  const s = summarize(costs, lines, period);
  const title = `Invoice packet: ${periodLabel(period)}`;
  const budgetRows = lineTotals(costs, lines)
    .map((l) => `<tr><td>${escapeHtml(l.name)}</td><td>${money(l.budget)}</td><td>${money(l.billed)}</td><td>${money(l.current)}</td><td>${money(l.remaining)}</td></tr>`)
    .join("");
  const costRows = [...costs]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((c, i) => {
      const line = lines.find((l) => l.id === c.lineId)?.name ?? "None";
      const problems = issuesFor(c, costs, lines, period).map((x) => x.message).join("; ") || "Complete";
      return `<tr><td>${i + 1}</td><td>${escapeHtml(c.date)}</td><td>${escapeHtml(c.description)}</td><td>${escapeHtml(line)}</td><td>${money(c.amount)}</td><td>${escapeHtml(c.proof.join(", ") || "None")}</td><td>${escapeHtml(problems)}</td></tr>`;
    })
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title><style>body{font:14px/1.45 system-ui,sans-serif;margin:32px;color:#111}table{border-collapse:collapse;width:100%;margin:8px 0 24px}th,td{border:1px solid #bbb;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f2f2f2}h1{font-size:22px}h2{font-size:16px}</style></head><body><h1>${title}</h1><p>Prototype with sample data. Not an official form.</p><p><strong>Total requested:</strong> ${money(s.total)}<br><strong>Status:</strong> ${s.canSend ? "Complete" : `Draft, ${s.issueCount} open`}</p><h2>Budget summary</h2><table><tr><th>Line</th><th>Budget</th><th>Billed before</th><th>This invoice</th><th>Remaining</th></tr>${budgetRows}</table><h2>Costs and proof</h2><table><tr><th>#</th><th>Date</th><th>Cost</th><th>Line</th><th>Amount</th><th>Proof on file</th><th>Status</th></tr>${costRows}</table></body></html>`;
}
