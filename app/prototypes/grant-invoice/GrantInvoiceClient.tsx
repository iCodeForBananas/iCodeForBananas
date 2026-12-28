"use client";

import { useState, type FormEvent } from "react";
import { Check, ChevronDown, CircleAlert, Download, Plus, Trash2 } from "lucide-react";
import { cn } from "@/app/lib/utils";
import {
  COST_TYPES, issuesFor, lineTotals, money, packetHtml, parseAmount, periodLabel, summarize, type Cost, type CostType,
} from "./invoice";
import { SAMPLE_COSTS, SAMPLE_LINES, SAMPLE_PERIOD } from "./sample";

const focusRing = "focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const field = cn("min-h-11 w-full rounded-md border border-line-strong bg-surface-base px-3 text-base text-ink-primary", focusRing);
const secondary = cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-line-strong px-4 text-sm font-semibold text-ink-primary hover:bg-surface-overlay", focusRing);
const primary = cn("inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-primary-solid px-4 text-sm font-semibold text-ink-on-primary hover:opacity-90", focusRing);

export default function GrantInvoiceClient() {
  const [costs, setCosts] = useState<Cost[]>(SAMPLE_COSTS);
  const [openId, setOpenId] = useState<string | null>("c2");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");

  const summary = summarize(costs, SAMPLE_LINES, SAMPLE_PERIOD);
  const totals = lineTotals(costs, SAMPLE_LINES);

  const update = (id: string, change: Partial<Cost>) => setCosts((all) => all.map((c) => (c.id === id ? { ...c, ...change } : c)));
  const toggleProof = (cost: Cost, name: string) =>
    update(cost.id, { proof: cost.proof.includes(name) ? cost.proof.filter((p) => p !== name) : [...cost.proof, name] });

  const addCost = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const amount = parseAmount(String(data.get("amount")));
    const description = String(data.get("description")).trim();
    if (!description || amount === null) {
      setError("Enter a description and an amount such as 125.00.");
      return;
    }
    const id = crypto.randomUUID();
    setCosts((all) => [...all, { id, description, amount, date: String(data.get("date")), type: data.get("type") as CostType, lineId: String(data.get("line")), proof: [] }]);
    setOpenId(id);
    setAdding(false);
    setError("");
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([packetHtml(costs, SAMPLE_LINES, SAMPLE_PERIOD)], { type: "text/html" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `invoice-packet-${SAMPLE_PERIOD}.html`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <main data-track-view='grant-invoice.page' className='mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-10'>
      <header className='flex flex-col gap-2'>
        <p className='w-fit rounded-md border border-line-strong px-2 py-1 text-sm text-ink-muted'>Prototype with sample data. Nothing is saved.</p>
        <h1 className='font-display text-24 font-semibold text-ink-primary sm:text-32'>{periodLabel(SAMPLE_PERIOD)} grant invoice</h1>
        <p className='max-w-2xl text-base text-ink-muted'>Open a cost, tick the proof you have on file, and clear every gap before the invoice goes to the funder.</p>
      </header>

      <section data-track-view='grant-invoice.status' aria-label='Invoice status' className='flex flex-col gap-4 rounded-lg border border-line-subtle bg-surface-raised p-4 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-col gap-1'>
          <p role='status' className='text-lg font-semibold text-ink-primary'>
            {summary.canSend ? "Ready to send" : costs.length === 0 ? "No costs yet" : `${summary.issueCount} ${summary.issueCount === 1 ? "gap" : "gaps"} to fix`}
          </p>
          <p className='text-sm text-ink-muted'>
            {summary.ready} of {costs.length} costs complete, {money(summary.readyAmount)} of {money(summary.total)}
          </p>
        </div>
        <button type='button' data-track='grant-invoice.download' onClick={download} disabled={costs.length === 0} className={cn(summary.canSend ? primary : secondary, "disabled:opacity-50")}>
          <Download className='h-4 w-4' aria-hidden /> {summary.canSend ? "Download packet" : "Download draft"}
        </button>
      </section>

      <div className='grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]'>
        <section data-track-view='grant-invoice.costs' aria-labelledby='costs-heading' className='flex flex-col gap-3'>
          <div className='flex items-center justify-between gap-3'>
            <h2 id='costs-heading' className='text-lg font-semibold text-ink-primary'>Costs</h2>
            <button type='button' data-track='grant-invoice.add-toggle' onClick={() => setAdding((a) => !a)} aria-expanded={adding} className={secondary}>
              <Plus className='h-4 w-4' aria-hidden /> Add cost
            </button>
          </div>

          {adding && (
            <form data-track-view='grant-invoice.add' onSubmit={addCost} className='grid gap-3 rounded-lg border border-line-strong p-4 sm:grid-cols-2'>
              <label className='flex flex-col gap-1 text-sm text-ink-primary sm:col-span-2'>Description<input data-track='grant-invoice.add-description' name='description' className={field} /></label>
              <label className='flex flex-col gap-1 text-sm text-ink-primary'>Amount<input data-track='grant-invoice.add-amount' name='amount' inputMode='decimal' placeholder='125.00' className={field} /></label>
              <label className='flex flex-col gap-1 text-sm text-ink-primary'>Date<input data-track='grant-invoice.add-date' name='date' type='date' required defaultValue={`${SAMPLE_PERIOD}-30`} className={field} /></label>
              <label className='flex flex-col gap-1 text-sm text-ink-primary'>Type
                <select data-track='grant-invoice.add-type' name='type' className={field}>{Object.entries(COST_TYPES).map(([id, t]) => <option key={id} value={id}>{t.label}</option>)}</select>
              </label>
              <label className='flex flex-col gap-1 text-sm text-ink-primary'>Budget line
                <select data-track='grant-invoice.add-line' name='line' className={field}>{SAMPLE_LINES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
              </label>
              {error && <p role='alert' className='text-sm text-danger sm:col-span-2'>{error}</p>}
              <button type='submit' data-track='grant-invoice.add-save' className={cn(primary, "sm:col-span-2")}>Save cost</button>
            </form>
          )}

          <ul className='flex flex-col gap-2'>
            {costs.map((cost) => {
              const issues = issuesFor(cost, costs, SAMPLE_LINES, SAMPLE_PERIOD);
              const open = openId === cost.id;
              return (
                <li key={cost.id} className='rounded-lg border border-line-subtle bg-surface-raised'>
                  <button type='button' data-track='grant-invoice.cost' aria-expanded={open} aria-controls={`cost-${cost.id}`} onClick={() => setOpenId(open ? null : cost.id)} className={cn("flex w-full items-center gap-3 rounded-lg p-4 text-left", focusRing)}>
                    {issues.length === 0 ? <Check className='h-5 w-5 shrink-0 text-success' aria-hidden /> : <CircleAlert className='h-5 w-5 shrink-0 text-danger' aria-hidden />}
                    <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
                      <span className='font-semibold text-ink-primary'>{cost.description}</span>
                      <span className='text-sm text-ink-muted'>{issues.length === 0 ? "Complete" : issues.length === 1 ? issues[0].message : `${issues[0].message}, and ${issues.length - 1} more`}</span>
                    </span>
                    <span className='shrink-0 tabular-nums text-ink-primary'>{money(cost.amount)}</span>
                    <ChevronDown className={cn("h-4 w-4 shrink-0 text-ink-muted", open && "rotate-180")} aria-hidden />
                  </button>
                  {open && (
                    <div id={`cost-${cost.id}`} className='flex flex-col gap-4 border-t border-line-subtle p-4'>
                      <div className='grid gap-3 sm:grid-cols-2'>
                        <label className='flex flex-col gap-1 text-sm text-ink-primary'>Date<input data-track='grant-invoice.cost-date' type='date' value={cost.date} onChange={(e) => update(cost.id, { date: e.target.value })} className={field} /></label>
                        <label className='flex flex-col gap-1 text-sm text-ink-primary'>Budget line
                          <select data-track='grant-invoice.cost-line' value={cost.lineId} onChange={(e) => update(cost.id, { lineId: e.target.value })} className={field}>
                            <option value=''>Choose a line</option>
                            {SAMPLE_LINES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                          </select>
                        </label>
                      </div>
                      <fieldset className='flex flex-col'>
                        <legend className='mb-1 text-sm font-semibold text-ink-primary'>Proof on file for {COST_TYPES[cost.type].label.toLowerCase()} (sample list)</legend>
                        {COST_TYPES[cost.type].proof.map((name) => (
                          <label key={name} className='flex min-h-11 items-center gap-3 text-base text-ink-primary'>
                            <input data-track='grant-invoice.cost-proof' type='checkbox' checked={cost.proof.includes(name)} onChange={() => toggleProof(cost, name)} className={cn("h-5 w-5 shrink-0", focusRing)} />
                            {name}
                          </label>
                        ))}
                      </fieldset>
                      {issues.some((i) => i.kind !== "proof") && (
                        <ul className='flex flex-col gap-1 text-sm text-danger'>{issues.filter((i) => i.kind !== "proof").map((i) => <li key={i.kind}>{i.message}</li>)}</ul>
                      )}
                      <button type='button' data-track='grant-invoice.remove' onClick={() => setCosts((all) => all.filter((c) => c.id !== cost.id))} className={cn(secondary, "w-fit")}>
                        <Trash2 className='h-4 w-4' aria-hidden /> Remove from invoice
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section data-track-view='grant-invoice.budget' aria-labelledby='budget-heading' className='flex flex-col gap-3'>
          <h2 id='budget-heading' className='flex min-h-11 items-center text-lg font-semibold text-ink-primary'>Budget after this invoice</h2>
          <ul className='flex flex-col gap-4 rounded-lg border border-line-subtle bg-surface-raised p-4'>
            {totals.map((line) => {
              const over = line.remaining < 0;
              const used = Math.min(100, ((line.billed + line.current) / line.budget) * 100);
              return (
                <li key={line.id} className='flex flex-col gap-1.5'>
                  <div className='flex justify-between gap-3 text-sm'>
                    <span className='font-semibold text-ink-primary'>{line.name}</span>
                    <span className={cn("tabular-nums", over ? "font-semibold text-danger" : "text-ink-muted")}>{over ? `${money(-line.remaining)} over` : `${money(line.remaining)} left`}</span>
                  </div>
                  <div className='h-2 overflow-hidden rounded-full bg-line-subtle' aria-hidden>
                    <div className={cn("h-full", over ? "bg-danger" : "bg-primary-solid")} style={{ width: `${used}%` }} />
                  </div>
                  <span className='text-sm tabular-nums text-ink-muted'>{money(line.current)} on this invoice</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </main>
  );
}
