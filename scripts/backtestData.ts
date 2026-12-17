// The datasets the command-line backtests (scripts/backtest.ts and
// scripts/find-strategy.ts) read: the bundled public/data, plus whatever
// scripts/fetch-universe.mjs downloaded into .cache/market-data. Each lists
// itself in a manifest.json; for a symbol and interval the newest file wins.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { PricePoint } from "@/app/types";
import { parseCsv, TIMEFRAME_FOR_INTERVAL } from "@/app/lib/agentBacktest";

const DATA_DIRS = [join(process.cwd(), "public", "data"), join(process.cwd(), ".cache", "market-data")];

export interface DatasetFile {
  file: string;
  /** The folder it is in. */
  dir: string;
  symbol: string;
  timeframe: string;
  date: string;
}

let cached: DatasetFile[] | null = null;

export function datasets(): DatasetFile[] {
  cached ??= DATA_DIRS.flatMap((dir) => {
    const manifest = join(dir, "manifest.json");
    if (!existsSync(manifest)) return [];
    const { files } = JSON.parse(readFileSync(manifest, "utf8")) as { files: Omit<DatasetFile, "dir">[] };
    return files.map((f) => ({ ...f, dir }));
  });
  return cached;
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
  return parseCsv(readFileSync(join(file.dir, file.file), "utf8"));
}

/** Symbol to the live intervals it has data for. */
export function coverage(): Record<string, { interval: string; date: string }[]> {
  const byTf = Object.fromEntries(Object.entries(TIMEFRAME_FOR_INTERVAL).map(([live, tf]) => [tf, live]));
  const out: Record<string, { interval: string; date: string }[]> = {};
  for (const f of datasets()) {
    const interval = byTf[f.timeframe];
    if (!interval) continue;
    const list = (out[f.symbol] ??= []);
    const same = list.find((c) => c.interval === interval);
    if (!same) list.push({ interval, date: f.date });
    else if (f.date > same.date) same.date = f.date;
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
