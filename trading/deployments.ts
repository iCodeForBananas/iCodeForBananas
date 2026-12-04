// Per-deployment Lambdas, one per entry: the old way to deploy a strategy.
// Empty on purpose. Every strategy now runs on the dispatcher
// (runtime/dispatch.ts) from public.strategy_deployments: deploy one from
// /algo-backtest with "Deploy strategy", manage them at /strategy-deployments,
// no CDK deploy. The 19 entries that were here moved there on 2026-11-24,
// state included (git history has them, with the reasoning for each setting).
//
// An entry here still works (its own Lambda and schedule; see the README),
// and while it's enabled the dispatcher refuses any deployment on its symbol.

import type { Deployment } from './runtime/config';

export const DEPLOYMENTS: Deployment[] = [];

/**
 * The Tradier sandbox secret: JSON {"accessToken": "...", "accountId": "VA..."}.
 * Created outside the stack, so redeploying or destroying the stack never
 * touches the credentials.
 */
export const TRADIER_SECRET_NAME = 'tradier-paper-ibs-mean-reversion-qqq/tradier-sandbox';

/**
 * The Amplify app (amplify.jsonc) whose backend the Lambdas read deployments
 * from and report equity to, for the /trading-leaderboard page. They sign with
 * their own role (runtime/backend.ts), so there is no secret for it.
 */
export const AMPLIFY_APP_NAME = 'icodeforbananas';

/** Its production backend: the Amplify console's Database page, "Backend URL". */
export const AMPLIFY_BACKEND_URL = 'https://prod--icodeforbananas-hhxj0g.backend.amplify.app';

/** The region it runs in: a backend URL doesn't name one, so SigV4 needs it. */
export const AMPLIFY_BACKEND_REGION = 'us-east-1';
