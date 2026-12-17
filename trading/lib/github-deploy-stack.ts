// The role GitHub Actions assumes to `cdk deploy` the TradierTrading stack
// (.github/workflows/trading-deploy.yml), so a strategy pushed to main reaches
// the dispatcher Lambda without anyone running a deploy by hand. Only the
// repository's main branch can assume it, through GitHub's OIDC provider, and
// all it may do is assume CDK's own bootstrap roles: what a deploy can touch
// is what `cdk bootstrap` set up, nothing more.
//
//   cd trading && npx cdk deploy TradierGithubDeploy
//
// then set the repository variable AWS_TRADING_DEPLOY_ROLE_ARN to the RoleArn
// output. If the account already has the GitHub OIDC provider, pass its ARN as
// `-c githubOidcProviderArn=<arn>` so this stack doesn't make a second one.

import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';

export interface GithubDeployStackProps extends StackProps {
  /** owner/name */
  repository: string;
  branch: string;
  /** An existing token.actions.githubusercontent.com provider, or undefined to create one. */
  oidcProviderArn?: string;
}

export class GithubDeployStack extends Stack {
  constructor(scope: Construct, id: string, props: GithubDeployStackProps) {
    super(scope, id, props);

    const provider = props.oidcProviderArn
      ? iam.OpenIdConnectProvider.fromOpenIdConnectProviderArn(this, 'GithubOidc', props.oidcProviderArn)
      : new iam.OpenIdConnectProvider(this, 'GithubOidc', {
          url: 'https://token.actions.githubusercontent.com',
          clientIds: ['sts.amazonaws.com'],
        });

    const role = new iam.Role(this, 'DeployRole', {
      roleName: 'tradier-trading-github-deploy',
      description: `GitHub Actions on ${props.repository}@${props.branch}: cdk deploy TradierTrading`,
      maxSessionDuration: Duration.hours(1),
      assumedBy: new iam.WebIdentityPrincipal(provider.openIdConnectProviderArn, {
        StringEquals: {
          'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
          'token.actions.githubusercontent.com:sub': `repo:${props.repository}:ref:refs/heads/${props.branch}`,
        },
      }),
    });
    // CDK deploys by assuming the roles `cdk bootstrap` made (deploy, file
    // publishing, lookup); that is all this role needs.
    role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['sts:AssumeRole', 'sts:TagSession'],
        resources: [`arn:aws:iam::${this.account}:role/cdk-*`],
      }),
    );

    new CfnOutput(this, 'RoleArn', {
      value: role.roleArn,
      description: 'Set as the repository variable AWS_TRADING_DEPLOY_ROLE_ARN',
    });
  }
}
