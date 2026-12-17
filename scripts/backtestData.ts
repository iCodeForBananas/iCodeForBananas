// The bundled datasets (public/data, listed in manifest.json) for the
// command-line backtests, scripts/backtest.ts and scripts/find-strategy.ts.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { PricePoint } from "@/app/types";
import { parseCsv, TIMEFRAME_FOR_INTERVAL } from "@/app/lib/agentBacktest";

const DATA_DIR = join(process.cwd(), "public", "data");

export interface DatasetFile {
  file: string;
  symbol: string;
  timeframe: string;
  date: string;
}

export function datasets(): DatasetFile[] {
  return (JSON.parse(readFileSync(join(DATA_DIR, "manifest.json"), "utf8")) as { files: DatasetFile[] }).files;
}

/** The newest dataset for a symbol at a live interval, or null. */
export function datasetFor(symbol: string, interval: string): DatasetFile | null {
  const timeframe = TIMEFRAME_FOR_INTERVAL[interval];
  if (!timeframe) return null;
  return datasets()
    .filter((f) => f.symbol === symbol && f.timeframe === timeframe)
    .sort((x, y) => y.date.localeCompare(x.date))[0] ?? null;
}

export function loadBars(file: DatasetFile): PricePoint[] {
  return parseCsv(readFileSync(join(DATA_DIR, file.file), "utf8"));
}

/** Symbol to the live intervals it has data for. */
export function coverage(): Record<string, { interval: string; date: string }[]> {
  const byTf = Object.fromEntries(Object.entries(TIMEFRAME_FOR_INTERVAL).map(([live, tf]) => [tf, live]));
  const out: Record<string, { interval: string; date: string }[]> = {};
  for (const f of datasets()) {
    const interval = byTf[f.timeframe];
    if (interval) (out[f.symbol] ??= []).push({ interval, date: f.date });
  }
  return out;
}

/** --key value pairs; a bare --flag is "true". */
export function cliArgs(): Record<string, string> {
  const out: Record<string, string> = {};
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) continue;
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) out[a.slice(2)] = "true";
    else out[a.slice(2)] = argv[++i];
  }
  return out;
}
