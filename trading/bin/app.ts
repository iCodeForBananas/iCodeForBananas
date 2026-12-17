// CDK app: synthesizes the TradierTrading stack.
//   cd trading && npx cdk deploy
//
// The backend comes from settings.ts; AMPLIFY_BACKEND_URL,
// AMPLIFY_BACKEND_REGION and AMPLIFY_BACKEND_BRANCH_ARN override it (the
// last defaults to every branch of the app's production environment).

import { App, Tags } from 'aws-cdk-lib';
import { AMPLIFY_APP_NAME, AMPLIFY_BACKEND_REGION, AMPLIFY_BACKEND_URL, TRADIER_SECRET_NAME } from '../settings';
import { TradingStack } from '../lib/trading-stack';
import { GithubDeployStack } from '../lib/github-deploy-stack';

const backendUrl = process.env.AMPLIFY_BACKEND_URL || AMPLIFY_BACKEND_URL;
const region = process.env.AMPLIFY_BACKEND_REGION || AMPLIFY_BACKEND_REGION;
const account = process.env.CDK_DEFAULT_ACCOUNT;
if (!backendUrl || !region || !account) {
  console.error('No AWS account: configure AWS credentials to synthesize the stack.');
  process.exit(1);
}

const app = new App();
new TradingStack(app, 'TradierTrading', {
  description: 'Tradier sandbox paper trading: one dispatcher Lambda runs every strategy deployed from the backtester',
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
  tradierSecretName: TRADIER_SECRET_NAME,
  backend: {
    url: backendUrl,
    region,
    branchArn:
      process.env.AMPLIFY_BACKEND_BRANCH_ARN || `arn:aws:amplifygen3:${region}:${account}:app/${AMPLIFY_APP_NAME}/environment/production/branch/*`,
  },
});
// Deployed on its own, once: lets .github/workflows/trading-deploy.yml deploy
// the stack above whenever a strategy changes on main.
new GithubDeployStack(app, 'TradierGithubDeploy', {
  description: 'Role GitHub Actions assumes to deploy TradierTrading from main',
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
  repository: 'iCodeForBananas/iCodeForBananas',
  branch: 'main',
  oidcProviderArn: app.node.tryGetContext('githubOidcProviderArn'),
});
Tags.of(app).add('app', 'tradier-trading');
