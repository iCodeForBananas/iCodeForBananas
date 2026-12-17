// Writes trading/lambda-strategies.json: the strategies bundled into the
// dispatcher Lambda by the deploy that just finished. Run after every
// `cdk deploy` of TradierTrading (.github/workflows/trading-deploy.yml does).
// The site refuses to deploy a strategy the Lambda doesn't have yet
// (app/lib/tradingAgent.ts), so a new strategy file can't trade before the
// Lambda carries its code.
//
//   cd trading && npx tsx scripts/lambda-strategies.ts

import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { AVAILABLE_STRATEGIES } from '../../app/strategies';

const ids = Object.keys(AVAILABLE_STRATEGIES).sort();
writeFileSync(join(process.cwd(), 'lambda-strategies.json'), `${JSON.stringify({ deployedAt: new Date().toISOString(), strategies: ids }, null, 1)}\n`);
console.log(`${ids.length} strategies recorded in lambda-strategies.json`);
