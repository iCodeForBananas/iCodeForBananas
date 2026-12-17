// Downloads bars for trading/universe.json into .cache/market-data (not
// committed), for scripts/find-strategy.ts to search beyond the bundled
// public/data. Same sources as download-data.mjs: Yahoo (Polygon for sub-hour
// bars when POLYGON_API_KEY is set). Skips a symbol and interval that already
// has data from the last --max-age-days (default 3).
//
//   node scripts/fetch-universe.mjs                       # every group, every interval
//   node scripts/fetch-universe.mjs --groups sectors,macro --intervals 1h,1d
//   node scripts/fetch-universe.mjs --symbols XLE,GLD

import fs from "node:fs";
import path from "node:path";
import { fetchQuotes } from "./lib/market-data.mjs";
import { DATA_DIR, describeDataset, writeManifest } from "./lib/data-manifest.mjs";

export const CACHE_DIR = path.join(process.cwd(), ".cache", "market-data");
const UNIVERSE = JSON.parse(fs.readFileSync(path.join(process.cwd(), "trading", "universe.json"), "utf8"));
const ALL_INTERVALS = ["5m", "15m", "30m", "1h", "1d"];

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const list = (v) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : null);

const groups = list(arg("groups")) ?? Object.keys(UNIVERSE.groups);
const symbols = list(arg("symbols"))?.map((s) => s.toUpperCase()) ?? [...new Set(groups.flatMap((g) => UNIVERSE.groups[g] ?? []))];
const intervals = list(arg("intervals")) ?? ALL_INTERVALS;
const maxAgeDays = Number(arg("max-age-days") ?? 3);
const concurrency = Number(arg("concurrency") ?? 3);
const today = new Date().toISOString().slice(0, 10);

function existing() {
  const have = new Map();
  for (const dir of [DATA_DIR, CACHE_DIR]) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".csv"))) {
      const d = describeDataset(file);
      const key = `${d.symbol}-${d.timeframe}`;
      if (!have.has(key) || have.get(key) < d.date) have.set(key, d.date);
    }
  }
  return have;
}

async function main() {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
  const have = existing();
  const cutoff = new Date(Date.now() - maxAgeDays * 86_400_000).toISOString().slice(0, 10);
  const jobs = symbols.flatMap((s) => intervals.map((iv) => ({ symbol: s, interval: iv }))).filter((j) => !((have.get(`${j.symbol}-${j.interval}`) ?? "") >= cutoff));
  console.log(`${symbols.length} symbols, ${intervals.length} intervals: ${jobs.length} to fetch.`);

  let done = 0;
  const failed = [];
  async function worker() {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      try {
        const { quotes } = await fetchQuotes(job.symbol.replace(".", "-"), job.interval);
        const rows = quotes
          .filter((q) => q.open != null && q.close != null)
          .map((q) => `${q.date.toISOString()},${q.open},${q.high},${q.low},${q.close},${q.volume ?? ""}`);
        if (rows.length < 50) throw new Error(`only ${rows.length} bars`);
        const prefix = `${job.symbol}-${job.interval}-`;
        for (const old of fs.readdirSync(CACHE_DIR).filter((f) => f.startsWith(prefix))) fs.unlinkSync(path.join(CACHE_DIR, old));
        fs.writeFileSync(path.join(CACHE_DIR, `${prefix}${today}.csv`), `Date,Open,High,Low,Close,Volume\n${rows.join("\n")}\n`);
      } catch (e) {
        failed.push(`${job.symbol} ${job.interval}: ${e instanceof Error ? e.message : e}`);
      }
      if (++done % 25 === 0) console.log(`${done} fetched...`);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  const n = writeManifest(CACHE_DIR);
  console.log(`Done: ${done} attempted, ${failed.length} failed, ${n} datasets cached in .cache/market-data.`);
  if (failed.length) console.log(`Failed:\n${failed.slice(0, 30).join("\n")}`);
}

main();
