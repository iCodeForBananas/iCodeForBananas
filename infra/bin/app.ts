// CDK app for the AWS resources the Amplify app (icodeforbananas) uses but
// Amplify doesn't create itself.
//   cd infra && npm ci && npx cdk diff && npx cdk deploy

import { App, Tags } from 'aws-cdk-lib';
import { StorageStack } from '../lib/storage-stack';

const app = new App();
const allowedOrigins: string[] = app.node.tryGetContext('allowedOrigins') ?? [];

new StorageStack(app, 'IcfbStorage', {
  description: 'S3 storage for iCodeForBananas (arrangement audio), connected to Amplify as an s3 integration',
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
  allowedOrigins,
});
Tags.of(app).add('app', 'icodeforbananas');
