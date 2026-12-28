import type { BudgetLine, Cost } from "./invoice";

/** Made-up sample data for an invented youth program. */
export const SAMPLE_PERIOD = "2026-11";

export const SAMPLE_LINES: BudgetLine[] = [
  { id: "staff", name: "Staff wages", budget: 4800000, billed: 3920000 },
  { id: "stipends", name: "Youth stipends", budget: 900000, billed: 715000 },
  { id: "participant", name: "Participant support", budget: 400000, billed: 335000 },
  { id: "partners", name: "Partner services", budget: 1500000, billed: 1000000 },
];

export const SAMPLE_COSTS: Cost[] = [
  { id: "c1", date: "2026-11-15", description: "Program lead wages, Nov 1 to 15", type: "payroll", amount: 312000, lineId: "staff", proof: ["Signed timesheet", "Payroll report"] },
  { id: "c2", date: "2026-11-18", description: "Peer mentor stipends (6)", type: "stipend", amount: 90000, lineId: "stipends", proof: ["Payment record", "Approval note"] },
  { id: "c3", date: "2026-11-20", description: "Grocery cards for families (20)", type: "prepaid-card", amount: 50000, lineId: "participant", proof: ["Purchase receipt"] },
  { id: "c4", date: "2026-10-29", description: "Art supplies", type: "supplies", amount: 18640, lineId: "participant", proof: ["Itemized receipt", "Payment record"] },
  { id: "c5", date: "2026-11-22", description: "Counseling partner, November", type: "subcontract", amount: 250000, lineId: "partners", proof: ["Signed agreement", "Subcontractor invoice", "Payment record"] },
  { id: "c6", date: "2026-11-24", description: "Workshop snacks", type: "supplies", amount: 8425, lineId: "", proof: ["Itemized receipt", "Payment record"] },
];
