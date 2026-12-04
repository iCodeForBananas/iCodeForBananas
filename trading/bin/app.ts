// CDK app: validates deployments.ts and synthesizes the TradierTrading stack.
//   cd trading && npx cdk deploy
//
// The backend comes from deployments.ts; AMPLIFY_BACKEND_URL,
// AMPLIFY_BACKEND_REGION and AMPLIFY_BACKEND_BRANCH_ARN override it (the
// last defaults to every branch of the app's production environment).

import { App, Tags } from 'aws-cdk-lib';
import { AMPLIFY_APP_NAME, AMPLIFY_BACKEND_REGION, AMPLIFY_BACKEND_URL, DEPLOYMENTS, TRADIER_SECRET_NAME } from '../deployments';
import { resolveDeployment, validateDeployments } from '../runtime/config';
import { TradingStack } from '../lib/trading-stack';

const errors = validateDeployments(DEPLOYMENTS);
if (errors.length > 0) {
  console.error(`deployments.ts has ${errors.length} problem(s):\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}

const backendUrl = process.env.AMPLIFY_BACKEND_URL || AMPLIFY_BACKEND_URL;
const region = process.env.AMPLIFY_BACKEND_REGION || AMPLIFY_BACKEND_REGION;
const account = process.env.CDK_DEFAULT_ACCOUNT;
if (!backendUrl || !region || !account) {
  console.error('No AWS account: configure AWS credentials to synthesize the stack.');
  process.exit(1);
}

const app = new App();
new TradingStack(app, 'TradierTrading', {
  description: 'Tradier sandbox paper-trading strategies (one Lambda per deployment)',
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
  deployments: DEPLOYMENTS.map(resolveDeployment),
  tradierSecretName: TRADIER_SECRET_NAME,
  backend: {
    url: backendUrl,
    region,
    branchArn:
      process.env.AMPLIFY_BACKEND_BRANCH_ARN || `arn:aws:amplifygen3:${region}:${account}:app/${AMPLIFY_APP_NAME}/environment/production/branch/*`,
  },
});
Tags.of(app).add('app', 'tradier-trading');
