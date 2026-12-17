// The whole paper-trading system: one Lambda, tradier-dispatcher, that runs
// every strategy deployed from the backtester (runtime/dispatch.ts), with its
// log group, schedule and errors alarm. Its state is in the site's Postgres
// (runtime/state-store.ts); the DynamoDB table it used to keep it in stays,
// read-only, for deployments that haven't saved there yet. The Tradier secret is
// referenced, not owned.

import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, Tags, type StackProps } from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction, OutputFormat } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as scheduler from 'aws-cdk-lib/aws-scheduler';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import type { Construct } from 'constructs';
import { TICK_MINUTES } from '../runtime/app-deployments';

const here = path.dirname(fileURLToPath(import.meta.url));
const TRADING_DIR = path.join(here, '..');
const REPO_ROOT = path.join(TRADING_DIR, '..');

export interface TradingStackProps extends StackProps {
  tradierSecretName: string;
  /** The Amplify backend the Lambdas read deployments from and report to. */
  backend: {
    /** Its base URL, AMPLIFY_BACKEND_URL. */
    url: string;
    /** The region it runs in. */
    region: string;
    /** The branch ARN(s) amplifygen3:Connect is granted on. */
    branchArn: string;
  };
}

export class TradingStack extends Stack {
  constructor(scope: Construct, id: string, props: TradingStackProps) {
    super(scope, id, props);

    const secret = secretsmanager.Secret.fromSecretNameV2(this, 'TradierSecret', props.tradierSecretName);
    // SigV4 to the backend's Data API as service_role (runtime/backend.ts).
    const backendAccess = new iam.PolicyStatement({ actions: ['amplifygen3:Connect'], resources: [props.backend.branchArn] });
    const backendEnv = { AMPLIFY_BACKEND_URL: props.backend.url, AMPLIFY_BACKEND_REGION: props.backend.region };

    const schedulerRole = new iam.Role(this, 'SchedulerRole', {
      assumedBy: new iam.ServicePrincipal('scheduler.amazonaws.com', {
        conditions: { StringEquals: { 'aws:SourceAccount': this.account } },
      }),
      description: 'Lets EventBridge Scheduler invoke the Tradier strategy Lambdas',
    });

    this.addDispatcher(schedulerRole, secret, backendAccess, backendEnv);
  }

  /**
   * The dispatcher: one Lambda that runs every deployment published from the
   * backtester (runtime/dispatch.ts), every 5 minutes through the trading day.
   * It reads its deployments from the Amplify backend on each tick, so
   * publishing or removing one is a database write, not a deploy.
   */
  private addDispatcher(
    schedulerRole: iam.Role,
    secret: secretsmanager.ISecret,
    backendAccess: iam.PolicyStatement,
    backendEnv: Record<string, string>,
  ) {
    const name = 'tradier-dispatcher';
    const table = new dynamodb.TableV2(this, 'AppState', {
      tableName: 'tradier-trading-app-state',
      partitionKey: { name: 'pk', type: dynamodb.AttributeType.STRING },
      billing: dynamodb.Billing.onDemand(),
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const logGroup = new logs.LogGroup(this, 'Logs-Dispatcher', {
      logGroupName: `/aws/lambda/${name}`,
      retention: logs.RetentionDays.THREE_MONTHS,
      removalPolicy: RemovalPolicy.RETAIN,
    });
    const fn = new NodejsFunction(this, 'Fn-Dispatcher', {
      functionName: name,
      description: 'Tradier sandbox paper trader: runs every strategy deployed from the backtester',
      entry: path.join(TRADING_DIR, 'runtime', 'dispatcher-handler.ts'),
      handler: 'handler',
      projectRoot: REPO_ROOT,
      depsLockFilePath: path.join(TRADING_DIR, 'package-lock.json'),
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      memorySize: 512,
      // Under the tick, so one tick never overlaps the next.
      timeout: Duration.minutes(TICK_MINUTES - 1),
      reservedConcurrentExecutions: 1,
      retryAttempts: 0,
      maxEventAge: Duration.seconds(120),
      logGroup,
      environment: {
        LEGACY_STATE_TABLE: table.tableName,
        SECRET_ID: secret.secretName,
        ...backendEnv,
        NODE_OPTIONS: '--enable-source-maps',
      },
      bundling: {
        format: OutputFormat.ESM,
        target: 'node22',
        sourceMap: true,
        minify: false,
        externalModules: ['@aws-sdk/*'],
        mainFields: ['module', 'main'],
      },
    });
    fn.addToRolePolicy(new iam.PolicyStatement({ actions: ['dynamodb:GetItem'], resources: [table.tableArn] }));
    secret.grantRead(fn);
    fn.addToRolePolicy(backendAccess);
    fn.grantInvoke(schedulerRole);

    // Every 5 minutes, 09:00 to 16:55 ET on weekdays: the first 15-minute
    // bar is available at 10:00 (09:45 + the 15-minute data delay), the last
    // intraday one at 16:15, the daily run at 16:30. Ticks with nothing due
    // read the backend and exit.
    const schedule = new scheduler.CfnSchedule(this, 'Schedule-Dispatcher', {
      name,
      description: `Every ${TICK_MINUTES} minutes through the trading day, weekdays: runs the deployments published from the backtester`,
      scheduleExpression: `cron(0/${TICK_MINUTES} 9-16 ? * MON-FRI *)`,
      scheduleExpressionTimezone: 'America/New_York',
      flexibleTimeWindow: { mode: 'OFF' },
      state: 'ENABLED',
      target: {
        arn: fn.functionArn,
        roleArn: schedulerRole.roleArn,
        input: '{}',
        retryPolicy: { maximumRetryAttempts: 0, maximumEventAgeInSeconds: 120 },
      },
    });

    const errorsAlarm = new cloudwatch.Alarm(this, 'ErrorsAlarm-Dispatcher', {
      alarmName: `${name}-errors`,
      alarmDescription: 'The dispatcher itself failed (could not read its deployments); see its log group',
      metric: fn.metricErrors({ period: Duration.minutes(TICK_MINUTES), statistic: 'Sum' }),
      threshold: 1,
      evaluationPeriods: 1,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    for (const resource of [fn, logGroup, schedule, errorsAlarm, table]) Tags.of(resource).add('role', 'dispatcher');

    new CfnOutput(this, 'DispatcherFunction', { value: fn.functionArn });
    new CfnOutput(this, 'AppStateTable', { value: table.tableArn });
  }
}
