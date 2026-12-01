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
 * The app's Amplify backend (production), where the dispatcher reads its
 * deployments and every Lambda reports equity and fills for the
 * /trading-leaderboard page. The Lambdas call it as service_role, signed with
 * their own role, which the stack allows amplifygen3:Connect on this branch:
 * no key or token. `aws amplifygen3 backend info -e production` prints both.
 */
export const AMPLIFY_BACKEND_URL = 'https://prod--icodeforbananas-hhxj0g.backend.amplify.app';
export const AMPLIFY_BACKEND_BRANCH_ARN =
  'arn:aws:amplifygen3:us-east-1:804582181096:app/icodeforbananas/environment/production/branch/production';
