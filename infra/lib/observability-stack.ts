import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import * as cloudwatch from 'aws-cdk-lib/aws-cloudwatch';
import { SnsAction } from 'aws-cdk-lib/aws-cloudwatch-actions';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as snsSubscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import type { Construct } from 'constructs';

export interface BowspiritObservabilityStackProps extends StackProps {
  /** Email address subscribed to operational alarm notifications */
  alertEmail?: string;
  /** API Gateway HTTP API ID (e.g. ng28q6zatb) */
  httpApiId: string;
  /** Shared gaming DynamoDB table name */
  tableName: string;
  /** Core gaming + private content Lambda function names */
  coreLambdaNames: string[];
  /** Interactive API Lambda names monitored for P99 tail latency */
  interactiveLambdaNames: string[];
  /** Auth Lambda function names */
  authLambdaNames: string[];
  /** CloudWatch Log Group names queried by the dashboard error table */
  logGroupNames: string[];
}

/**
 * Free-Tier AWS CloudWatch Observability & Alerting Stack ($0.00/mo):
 * - Dedicated SNS topic (`bowspirit-ops-alerts`) separated from visitor signup alerts
 * - 6 standard-resolution metric alarms (Free Tier allows 10) using M-of-N (2 of 3)
 *   evaluation, `NOT_BREACHING` missing data treatment, and `p99` tail latency
 * - 1 operational CloudWatch Dashboard (`BowspiritTech-Operations`, Free Tier allows 3)
 *   with alarm status strip, 24h KPIs, traffic/error graphs, P99 latency, and Log Insights
 */
export class BowspiritObservabilityStack extends Stack {
  public readonly opsAlertTopic: sns.Topic;
  public readonly dashboard: cloudwatch.Dashboard;
  public readonly alarms: cloudwatch.Alarm[];

  constructor(scope: Construct, id: string, props: BowspiritObservabilityStackProps) {
    super(scope, id, props);

    this.opsAlertTopic = new sns.Topic(this, 'OpsAlertTopic', {
      topicName: 'bowspirit-ops-alerts',
      displayName: 'BowspiritTech Ops Alerts',
    });

    if (props.alertEmail) {
      this.opsAlertTopic.addSubscription(
        new snsSubscriptions.EmailSubscription(props.alertEmail),
      );
    }

    const snsAction = new SnsAction(this.opsAlertTopic);

    const apiDims = { ApiId: props.httpApiId, Stage: '$default' };
    const apiCountMetric = new cloudwatch.Metric({
      namespace: 'AWS/ApiGateway',
      metricName: 'Count',
      dimensionsMap: apiDims,
      statistic: 'Sum',
      period: Duration.minutes(5),
      label: 'API Requests',
    });
    const api4xxMetric = new cloudwatch.Metric({
      namespace: 'AWS/ApiGateway',
      metricName: '4xx',
      dimensionsMap: apiDims,
      statistic: 'Sum',
      period: Duration.minutes(5),
      label: 'API 4xx / Throttles',
    });
    const api5xxMetric = new cloudwatch.Metric({
      namespace: 'AWS/ApiGateway',
      metricName: '5xx',
      dimensionsMap: apiDims,
      statistic: 'Sum',
      period: Duration.minutes(1),
      label: 'API 5xx Server Errors',
    });

    const lambdaErrorsMetric = (fnName: string, period = Duration.minutes(1)) =>
      new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Errors',
        dimensionsMap: { FunctionName: fnName },
        statistic: 'Sum',
        period,
        label: `${fnName} errors`,
      });

    const lambdaInvocationsMetric = (fnName: string, period = Duration.minutes(5)) =>
      new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Invocations',
        dimensionsMap: { FunctionName: fnName },
        statistic: 'Sum',
        period,
        label: fnName,
      });

    const lambdaP99Metric = (fnName: string, period = Duration.minutes(1)) =>
      new cloudwatch.Metric({
        namespace: 'AWS/Lambda',
        metricName: 'Duration',
        dimensionsMap: { FunctionName: fnName },
        statistic: 'p99',
        period,
        label: `${fnName} p99`,
      });

    const buildSumExpression = (
      fnNames: string[],
      prefix: string,
      label: string,
      period = Duration.minutes(1),
    ) => {
      const usingMetrics: Record<string, cloudwatch.IMetric> = {};
      const keys: string[] = [];
      fnNames.forEach((fn, idx) => {
        const key = `${prefix}${idx}`;
        keys.push(key);
        usingMetrics[key] = lambdaErrorsMetric(fn, period);
      });
      return new cloudwatch.MathExpression({
        expression: keys.join(' + '),
        usingMetrics,
        period,
        label,
      });
    };

    // 1. API Gateway 5xx Server Errors
    const api5xxAlarm = new cloudwatch.Alarm(this, 'ApiGateway5xxAlarm', {
      alarmName: 'Bowspirit-ApiGateway-5xx',
      alarmDescription: 'HTTP API returned 5xx server errors in 2 of 3 one-minute windows',
      metric: api5xxMetric,
      threshold: 0,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // 2. API Gateway 4xx / Rate-Limit Spike
    const api4xxAlarm = new cloudwatch.Alarm(this, 'ApiGateway4xxSpikeAlarm', {
      alarmName: 'Bowspirit-ApiGateway-4xx-Spike',
      alarmDescription: 'HTTP API 4xx or throttling responses exceeded 25 in 2 of 3 five-minute windows',
      metric: api4xxMetric,
      threshold: 25,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // 3. Core Gaming & Insider Lambda Errors (combined math expression = 1 Free-Tier alarm)
    const coreLambdaErrorsExpr = buildSumExpression(
      props.coreLambdaNames,
      'core',
      'Core Lambda Errors',
      Duration.minutes(1),
    );
    const coreLambdaErrorsAlarm = new cloudwatch.Alarm(this, 'CoreLambdaErrorsAlarm', {
      alarmName: 'Bowspirit-Core-Lambda-Errors',
      alarmDescription:
        'Unhandled error in Blackjack, Cabinet Factory, Private Content, or 10m Refill Cron Lambda',
      metric: coreLambdaErrorsExpr,
      threshold: 0,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // 4. Auth Lambda Errors
    const authLambdaErrorsExpr = buildSumExpression(
      props.authLambdaNames,
      'auth',
      'Auth Lambda Errors',
      Duration.minutes(1),
    );
    const authLambdaErrorsAlarm = new cloudwatch.Alarm(this, 'AuthLambdaErrorsAlarm', {
      alarmName: 'Bowspirit-Auth-Lambda-Errors',
      alarmDescription: 'Unhandled error in Check-Email or Cognito Post-Confirmation Lambda',
      metric: authLambdaErrorsExpr,
      threshold: 0,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // 5. Interactive API Lambda P99 Tail Latency (> 3,000 ms)
    const latencyUsing: Record<string, cloudwatch.IMetric> = {};
    const latencyKeys: string[] = [];
    props.interactiveLambdaNames.forEach((fn, idx) => {
      const key = `lat${idx}`;
      latencyKeys.push(key);
      latencyUsing[key] = lambdaP99Metric(fn, Duration.minutes(1));
    });
    const maxP99Expr = new cloudwatch.MathExpression({
      expression: `MAX([${latencyKeys.join(', ')}])`,
      usingMetrics: latencyUsing,
      period: Duration.minutes(1),
      label: 'Max Interactive API P99 (ms)',
    });
    const latencyP99Alarm = new cloudwatch.Alarm(this, 'LambdaP99LatencyAlarm', {
      alarmName: 'Bowspirit-Lambda-P99-Latency',
      alarmDescription: 'Interactive API Lambda P99 duration exceeded 3,000 ms in 2 of 3 one-minute windows',
      metric: maxP99Expr,
      threshold: 3000,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    // 6. DynamoDB Throttled Requests or System Errors
    const ddbThrottles = new cloudwatch.Metric({
      namespace: 'AWS/DynamoDB',
      metricName: 'ThrottledRequests',
      dimensionsMap: { TableName: props.tableName },
      statistic: 'Sum',
      period: Duration.minutes(1),
      label: 'ThrottledRequests',
    });
    const ddbSystemErrors = new cloudwatch.Metric({
      namespace: 'AWS/DynamoDB',
      metricName: 'SystemErrors',
      dimensionsMap: { TableName: props.tableName },
      statistic: 'Sum',
      period: Duration.minutes(1),
      label: 'SystemErrors',
    });
    const ddbHealthExpr = new cloudwatch.MathExpression({
      expression: 'throttles + syserr',
      usingMetrics: { throttles: ddbThrottles, syserr: ddbSystemErrors },
      period: Duration.minutes(1),
      label: 'DynamoDB Throttles + SystemErrors',
    });
    const ddbAlarm = new cloudwatch.Alarm(this, 'DynamoDbHealthAlarm', {
      alarmName: 'Bowspirit-DynamoDB-Errors-Throttles',
      alarmDescription: 'DynamoDB gaming ledger reported throttles or system errors',
      metric: ddbHealthExpr,
      threshold: 0,
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    });

    this.alarms = [
      api5xxAlarm,
      api4xxAlarm,
      coreLambdaErrorsAlarm,
      authLambdaErrorsAlarm,
      latencyP99Alarm,
      ddbAlarm,
    ];

    for (const alarm of this.alarms) {
      alarm.addAlarmAction(snsAction);
    }

    // Operational CloudWatch Dashboard (1 of 3 Free-Tier dashboards)
    this.dashboard = new cloudwatch.Dashboard(this, 'OperationsDashboard', {
      dashboardName: 'BowspiritTech-Operations',
      start: '-PT8H',
      periodOverride: cloudwatch.PeriodOverride.INHERIT,
    });

    const allLambdas = [...props.coreLambdaNames, ...props.authLambdaNames];
    const allErrors24h = buildSumExpression(
      allLambdas,
      'err',
      'All Lambda Errors (24h)',
      Duration.hours(24),
    );

    const ddbReadUnits = new cloudwatch.Metric({
      namespace: 'AWS/DynamoDB',
      metricName: 'ConsumedReadCapacityUnits',
      dimensionsMap: { TableName: props.tableName },
      statistic: 'Sum',
      period: Duration.minutes(5),
      label: 'Read Capacity Units',
    });
    const ddbWriteUnits = new cloudwatch.Metric({
      namespace: 'AWS/DynamoDB',
      metricName: 'ConsumedWriteCapacityUnits',
      dimensionsMap: { TableName: props.tableName },
      statistic: 'Sum',
      period: Duration.minutes(5),
      label: 'Write Capacity Units',
    });

    this.dashboard.addWidgets(
      new cloudwatch.TextWidget({
        width: 24,
        height: 2,
        markdown:
          '# BowspiritTech — Live AWS Operations\n' +
          'Monitors **HTTP API Gateway**, **6 ARM64 Lambdas** (Blackjack, Cabinet Factory, Private Content, 10m Cron, Auth), and **DynamoDB Shared Wallet** within AWS Free Tier ($0/mo).',
      }),
      new cloudwatch.AlarmStatusWidget({
        width: 24,
        height: 3,
        title: 'Live Service Alarms (6 Free-Tier M-of-N Alarms → SNS)',
        alarms: this.alarms,
      }),
    );

    this.dashboard.addWidgets(
      new cloudwatch.SingleValueWidget({
        width: 6,
        height: 4,
        title: 'API Requests (24h)',
        metrics: [apiCountMetric.with({ period: Duration.hours(24) })],
      }),
      new cloudwatch.SingleValueWidget({
        width: 6,
        height: 4,
        title: 'Lambda Errors (24h)',
        metrics: [allErrors24h],
      }),
      new cloudwatch.SingleValueWidget({
        width: 6,
        height: 4,
        title: 'DynamoDB RCU / WCU (24h)',
        metrics: [
          ddbReadUnits.with({ period: Duration.hours(24) }),
          ddbWriteUnits.with({ period: Duration.hours(24) }),
        ],
      }),
      new cloudwatch.SingleValueWidget({
        width: 6,
        height: 4,
        title: '10m Refill Cron Runs (24h)',
        metrics: [
          lambdaInvocationsMetric('bowspirit-blackjack-refill-cron', Duration.hours(24)),
        ],
      }),
    );

    this.dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        width: 12,
        height: 6,
        title: 'API Gateway Traffic & 4xx / 5xx Errors',
        left: [apiCountMetric],
        right: [api4xxMetric, api5xxMetric.with({ period: Duration.minutes(5) })],
      }),
      new cloudwatch.GraphWidget({
        width: 12,
        height: 6,
        title: 'Lambda Invocations by Service',
        left: allLambdas.map((fn) => lambdaInvocationsMetric(fn, Duration.minutes(5))),
      }),
    );

    this.dashboard.addWidgets(
      new cloudwatch.GraphWidget({
        width: 12,
        height: 6,
        title: 'Interactive API Lambda P99 Tail Latency (ms)',
        left: props.interactiveLambdaNames.map((fn) => lambdaP99Metric(fn, Duration.minutes(5))),
        leftAnnotations: [
          { value: 3000, label: 'P99 Alarm Threshold (3,000 ms)', color: '#f43f5e' },
        ],
      }),
      new cloudwatch.GraphWidget({
        width: 12,
        height: 6,
        title: 'DynamoDB Shared Wallet Throughput (RCU / WCU)',
        left: [ddbReadUnits, ddbWriteUnits],
      }),
    );

    if (props.logGroupNames.length > 0) {
      this.dashboard.addWidgets(
        new cloudwatch.LogQueryWidget({
          width: 24,
          height: 6,
          title: 'Recent Lambda Errors & Warnings (CloudWatch Logs Insights)',
          logGroupNames: props.logGroupNames,
          queryLines: [
            'fields @timestamp, @logStream, @message',
            'filter @message like /(?i)(error|exception|fail|shortfall|timeout)/',
            'sort @timestamp desc',
            'limit 25',
          ],
        }),
      );
    }

    new CfnOutput(this, 'OpsAlertTopicArn', {
      value: this.opsAlertTopic.topicArn,
      description: 'SNS Topic ARN receiving BowspiritTech CloudWatch operational alarms',
    });

    new CfnOutput(this, 'DashboardUrl', {
      value: `https://${this.region}.console.aws.amazon.com/cloudwatch/home?region=${this.region}#dashboards:name=BowspiritTech-Operations`,
      description: 'Direct AWS Console link to the BowspiritTech Operations Dashboard',
    });
  }
}
