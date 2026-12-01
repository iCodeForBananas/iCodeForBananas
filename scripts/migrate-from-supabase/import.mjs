// Loads the Supabase export (export.sql's result, downloaded as CSV) into the
// Amplify production database, with no Docker and no psql: @aws-amplifygen3/db-js
// connects through the branch's Postgres relay with your AWS sign-in
// (`aws login`), as amplify_admin.
//
//   node scripts/migrate-from-supabase/import.mjs --check            connect, list accounts, change nothing
//   node scripts/migrate-from-supabase/import.mjs <export.csv> --dry-run   run everything, then roll back
//   node scripts/migrate-from-supabase/import.mjs <export.csv>       import for real
//
// Every statement runs in one transaction: it all lands, or none of it does.
// Rows are matched to Amplify accounts by email, so sign up on the new site
// first; a song or workout whose owner has no account is skipped.

import fs from 'node:fs';
import pg from 'pg';
import { createDatabaseConnector } from '@aws-amplifygen3/db-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';

// `aws amplifygen3 branch get --name production --env production` prints these.
const BRANCH_ARN = 'arn:aws:amplifygen3:us-east-1:804582181096:app/icodeforbananas/environment/production/branch/production';
process.env.AMPLIFY_BACKEND_BRANCH_ARN ??= BRANCH_ARN;
process.env.AMPLIFY_DATABASE_HOST ??= 'prod--icodeforbananas-hhxj0g.db.amplify.app';
process.env.AMPLIFY_DATABASE_PORT ??= '5432';
process.env.AMPLIFY_DATABASE_NAME ??= 'amplify';
process.env.AWS_REGION ??= 'us-east-1';

const TABLES = [
  'lead_sheets', 'lead_sheet_revisions', 'song_comments', 'arrangement_tracks', 'workout_logs',
  'trading_operators', 'strategy_deployments', 'trading_equity_snapshots', 'trading_fills',
];

/** RFC 4180 CSV: quoted fields may hold commas, newlines and doubled quotes. */
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((f) => f !== ''));
}

function readStatements(file) {
  const [header, ...rows] = parseCsv(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  const ord = header.indexOf('ord'), stmt = header.indexOf('stmt');
  if (ord < 0 || stmt < 0) throw new Error(`${file}: expected columns "ord" and "stmt", got ${header.join(', ')}`);
  return rows.map((r) => ({ ord: Number(r[ord]), sql: r[stmt] })).sort((a, b) => a.ord - b.ord);
}

async function counts(client) {
  const out = {};
  for (const t of TABLES) out[t] = Number((await client.query(`select count(*) from public.${t}`)).rows[0].count);
  return out;
}

const args = process.argv.slice(2);
const check = args.includes('--check');
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!check && !file) {
  console.error('usage: import.mjs --check | <export.csv> [--dry-run]');
  process.exit(2);
}

const statements = check ? [] : readStatements(file);
const db = createDatabaseConnector({ branchArn: BRANCH_ARN, awsCredentialsProvider: fromNodeProviderChain() });
const client = new pg.Client(await db.pgConfig());
await client.connect();
try {
  const accounts = (await client.query('select count(*) from auth."user"')).rows[0].count;
  console.log(`Amplify accounts: ${accounts}`);
  console.log('Rows now:', await counts(client));
  if (check) process.exit(0);

  console.log(`${statements.length} statements from ${file}${dryRun ? ' (dry run: rolled back at the end)' : ''}`);
  await client.query('begin');
  try {
    for (const { ord, sql } of statements) {
      const res = await client.query(sql);
      const table = /^(?:insert into|update) public\.(\w+)/.exec(sql)?.[1] ?? '?';
      console.log(`  ${String(ord).padStart(3)}  ${table.padEnd(26)} ${res.rowCount} rows`);
    }
    console.log('Rows after:', await counts(client));
    await client.query(dryRun ? 'rollback' : 'commit');
    console.log(dryRun ? 'Rolled back: nothing was written.' : 'Committed.');
  } catch (err) {
    await client.query('rollback');
    console.error('Failed, rolled back: nothing was written.');
    throw err;
  }
} finally {
  await client.end();
}
