import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { describe, expect, it } from 'vitest';
import { BowspiritAuthStack } from '../lib/auth-stack.js';
import { BowspiritGameStack } from '../lib/game-stack.js';
import { BowspiritObservabilityStack } from '../lib/observability-stack.js';

describe('BowspiritTech AWS CDK Security & Architecture Assertions', () => {
  it('BowspiritGameStack enforces private S3 content, JWT auth, API rate throttling, and 10m refill cron', () => {
    const app = new App();
    const stack = new BowspiritGameStack(app, 'TestGameStack', {
      env: { account: '111111111111', region: 'us-east-1' },
      cognitoUserPoolId: 'us-east-1_TestPool123',
      cognitoClientId: 'test-client-id-123',
    });

    const template = Template.fromStack(stack);

    // 1. Private S3 bucket for server-gated About Me bio & ADRs must block all public access and encrypt at rest
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
      BucketEncryption: {
        ServerSideEncryptionConfiguration: Match.arrayWith([
          Match.objectLike({
            ServerSideEncryptionByDefault: { SSEAlgorithm: 'AES256' },
          }),
        ]),
      },
      VersioningConfiguration: { Status: 'Enabled' },
    });

    // 2. Shared DynamoDB gaming wallet table must use PAY_PER_REQUEST and sparse OutOfCreditsIndex GSI
    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'bowspirit-blackjack-balances',
      BillingMode: 'PAY_PER_REQUEST',
      GlobalSecondaryIndexes: Match.arrayWith([
        Match.objectLike({
          IndexName: 'OutOfCreditsIndex',
          Projection: { ProjectionType: 'KEYS_ONLY' },
        }),
      ]),
    });

    // 3. HTTP API must enforce stage-level rate throttling to prevent bot abuse
    template.hasResourceProperties('AWS::ApiGatewayV2::Stage', {
      DefaultRouteSettings: {
        ThrottlingRateLimit: 10,
        ThrottlingBurstLimit: 20,
      },
    });

    // 4. Cognito JWT Authorizer must be attached to sensitive routes (insider content, factory, blackjack mutations)
    template.hasResourceProperties('AWS::ApiGatewayV2::Authorizer', {
      AuthorizerType: 'JWT',
      JwtConfiguration: {
        Audience: ['test-client-id-123'],
        Issuer: 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_TestPool123',
      },
    });

    for (const protectedRoute of [
      'GET /insider/content',
      'POST /feedback',
      'GET /blackjack/profile',
      'POST /blackjack/deal',
      'POST /blackjack/action',
      'GET /factory/state',
      'POST /factory/action',
      'GET /roulette/profile',
      'POST /roulette/spin',
      'GET /baccarat/profile',
      'POST /baccarat/deal',
    ]) {
      template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
        RouteKey: protectedRoute,
        AuthorizationType: 'JWT',
      });
    }

    template.hasResourceProperties('AWS::DynamoDB::Table', {
      TableName: 'bowspirit-feedback-reports',
      BillingMode: 'PAY_PER_REQUEST',
    });

    // Public read-only unified leaderboard (no PII exposed)
    for (const publicRoute of ['GET /gaming/leaderboard', 'GET /blackjack/leaderboard']) {
      template.hasResourceProperties('AWS::ApiGatewayV2::Route', {
        RouteKey: publicRoute,
      });
    }

    // 5. EventBridge 10-minute refill cron must be configured
    template.hasResourceProperties('AWS::Events::Rule', {
      Name: 'bowspirit-blackjack-refill-10m',
      ScheduleExpression: 'rate(10 minutes)',
    });

    // 6. All Lambda functions must run on ARM64 Node.js 22
    const lambdas = template.findResources('AWS::Lambda::Function');
    expect(Object.keys(lambdas).length).toBeGreaterThanOrEqual(4);
    for (const fn of Object.values(lambdas)) {
      expect(fn.Properties.Runtime).toBe('nodejs22.x');
      expect(fn.Properties.Architectures).toEqual(['arm64']);
    }
  });

  it('BowspiritAuthStack enforces email verification, strong passwords, and strict CORS on check-email', () => {
    const app = new App();
    const stack = new BowspiritAuthStack(app, 'TestAuthStack', {
      env: { account: '111111111111', region: 'us-east-1' },
    });

    const template = Template.fromStack(stack);

    template.hasResourceProperties('AWS::Cognito::UserPool', {
      UserPoolName: 'bowspirit-tech-visitors',
      AutoVerifiedAttributes: ['email'],
      Policies: {
        PasswordPolicy: {
          MinimumLength: 8,
          RequireLowercase: true,
          RequireUppercase: true,
          RequireNumbers: true,
          RequireSymbols: true,
        },
      },
    });

    // Check-email Lambda Function URL must never allow wildcard '*' origin
    const urls = template.findResources('AWS::Lambda::Url');
    const urlValues = Object.values(urls);
    expect(urlValues).toHaveLength(1);
    const allowedOrigins: string[] = urlValues[0].Properties.Cors.AllowOrigins;
    expect(allowedOrigins).toContain('https://bowspirittech.com');
    expect(allowedOrigins).toContain('https://gaming.bowspirittech.com');
    expect(allowedOrigins).not.toContain('*');
  });

  it('BowspiritObservabilityStack stays within Free Tier with 6 M-of-N NOT_BREACHING alarms, SNS topic, and dashboard', () => {
    const app = new App();
    const stack = new BowspiritObservabilityStack(app, 'TestObsStack', {
      env: { account: '111111111111', region: 'us-east-1' },
      alertEmail: 'ops@example.com',
      httpApiId: 'testapi123',
      tableName: 'bowspirit-blackjack-balances',
      coreLambdaNames: ['fn-a', 'fn-b'],
      interactiveLambdaNames: ['fn-a'],
      authLambdaNames: ['fn-auth'],
      logGroupNames: ['lg-a', 'lg-b'],
    });

    const template = Template.fromStack(stack);

    template.hasResourceProperties('AWS::SNS::Topic', {
      TopicName: 'bowspirit-ops-alerts',
    });

    template.hasResourceProperties('AWS::CloudWatch::Dashboard', {
      DashboardName: 'BowspiritTech-Operations',
    });

    const alarms = template.findResources('AWS::CloudWatch::Alarm');
    const alarmList = Object.values(alarms);
    expect(alarmList).toHaveLength(6);
    expect(alarmList.length).toBeLessThanOrEqual(10); // AWS Free Tier limit

    for (const alarm of alarmList) {
      expect(alarm.Properties.EvaluationPeriods).toBe(3);
      expect(alarm.Properties.DatapointsToAlarm).toBe(2);
      expect(alarm.Properties.TreatMissingData).toBe('notBreaching');
      expect(Array.isArray(alarm.Properties.AlarmActions)).toBe(true);
      expect(alarm.Properties.AlarmActions.length).toBeGreaterThanOrEqual(1);
    }
  });
});
