// Settings for the TradierTrading stack (bin/app.ts). Strategies aren't
// listed here: deploy one from /algo-backtest and the dispatcher Lambda runs
// it from public.strategy_deployments (runtime/dispatch.ts), no CDK deploy.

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
