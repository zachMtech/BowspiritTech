#!/usr/bin/env node
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cdk from 'aws-cdk-lib';
import { BowspiritAuthStack } from '../lib/auth-stack.js';
import { BowspiritCertStack } from '../lib/cert-stack.js';
import { BowspiritCicdStack } from '../lib/cicd-stack.js';
import { BowspiritGameStack } from '../lib/game-stack.js';
import { BowspiritObservabilityStack } from '../lib/observability-stack.js';
import { BowspiritWebStack } from '../lib/web-stack.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Reads the owner alert email from CDK context, environment variable, or gitignored
 * private/insider-content.json so personal email addresses never live in public Git history.
 */
function resolveAlertEmail(app: cdk.App): string | undefined {
  const fromContext = app.node.tryGetContext('alertEmail') as string | undefined;
  if (fromContext) return fromContext;
  if (process.env.BOWSPIRIT_ALERT_EMAIL) return process.env.BOWSPIRIT_ALERT_EMAIL;

  try {
    const privatePath = path.resolve(__dirname, '../../private/insider-content.json');
    if (fs.existsSync(privatePath)) {
      const parsed = JSON.parse(fs.readFileSync(privatePath, 'utf8')) as {
        contact?: { email?: string };
      };
      if (parsed.contact?.email) return parsed.contact.email;
    }
  } catch {
    // CI environments do not have gitignored private/insider-content.json
  }
  return undefined;
}

const app = new cdk.App();

const env: cdk.Environment = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
};

const primaryDomain = 'bowspirittech.com';
const wwwDomain = `www.${primaryDomain}`;
const gamingDomain = `gaming.${primaryDomain}`;
const certificateArn =
  (app.node.tryGetContext('certificateArn') as string | undefined) ||
  'arn:aws:acm:us-east-1:547038401411:certificate/5f453108-c1bc-4add-a523-15abaa9856c6';
const siteBucketName =
  (app.node.tryGetContext('siteBucketName') as string | undefined) ||
  'bowspiritwebstack-sitebucket397a1860-rhwrrlqkotmm';
const cloudFrontDistributionId =
  (app.node.tryGetContext('cloudFrontDistributionId') as string | undefined) ||
  'E3TEUZW74CYV2V';

const alertEmail = resolveAlertEmail(app);
const visitorAlertTopicArn =
  (app.node.tryGetContext('visitorAlertTopicArn') as string | undefined) ||
  'arn:aws:sns:us-east-1:547038401411:bowspirit-visitor-signup-alerts';

new BowspiritAuthStack(app, 'BowspiritAuthStack', {
  env,
  alertEmail,
  description: 'BowspiritTech — Amazon Cognito User Pool and SNS signup alerts for verified Insider Portal visitors',
});

new BowspiritCertStack(app, 'BowspiritCertStack', {
  env: { account: env.account, region: 'us-east-1' },
  primaryDomain,
  wwwDomain,
  description: 'BowspiritTech — ACM TLS certificate (us-east-1) for CloudFront custom domains',
});

new BowspiritWebStack(app, 'BowspiritWebStack', {
  env,
  certificateArn,
  domainNames: certificateArn ? [primaryDomain, wwwDomain, gamingDomain] : undefined,
  description: 'BowspiritTech — Private S3 + CloudFront (OAC) static web hosting (bowspirittech.com, www, gaming)',
});

new BowspiritCicdStack(app, 'BowspiritCicdStack', {
  env,
  githubOrg: 'zachMtech',
  githubOrgId: '85584253',
  githubRepo: 'BowspiritTech',
  githubRepoId: '1492340960',
  branch: 'main',
  siteBucketName,
  cloudFrontDistributionId,
  description: 'BowspiritTech — Keyless GitHub Actions OIDC provider and least-privilege deploy role',
});

new BowspiritGameStack(app, 'BowspiritGameStack', {
  env,
  cognitoUserPoolId:
    (app.node.tryGetContext('cognitoUserPoolId') as string | undefined) || 'us-east-1_Q3W3PxdFH',
  cognitoClientId:
    (app.node.tryGetContext('cognitoClientId') as string | undefined) || '4gdqh1p6dhg2b2hc0j8a78u1u',
  feedbackAlertTopicArn: visitorAlertTopicArn,
  description:
    'BowspiritTech — Serverless Gaming, Feedback & Private Content API (DynamoDB, Cognito JWT HTTP API, 10m EventBridge refill cron)',
});

new BowspiritObservabilityStack(app, 'BowspiritObservabilityStack', {
  env,
  alertEmail,
  httpApiId: (app.node.tryGetContext('httpApiId') as string | undefined) || 'ng28q6zatb',
  tableName: 'bowspirit-blackjack-balances',
  coreLambdaNames: [
    'bowspirit-blackjack-api',
    'bowspirit-factory-api',
    'bowspirit-roulette-api',
    'bowspirit-baccarat-api',
    'bowspirit-insider-content',
    'bowspirit-blackjack-refill-cron',
    'bowspirit-feedback-submit',
  ],
  interactiveLambdaNames: [
    'bowspirit-blackjack-api',
    'bowspirit-factory-api',
    'bowspirit-roulette-api',
    'bowspirit-baccarat-api',
    'bowspirit-insider-content',
    'bowspirit-feedback-submit',
  ],
  authLambdaNames: ['bowspirit-auth-check-email', 'bowspirit-cognito-post-confirmation'],
  logGroupNames: [
    'BowspiritGameStack-BlackjackApiLogGroup90329ED5-KIFcWO8hOO8O',
    'BowspiritGameStack-FactoryApiLogGroup6E17E42F-GtuuU9rPN8ZO',
    'BowspiritGameStack-PrivateContentLogGroupEC62888E-96fwjaJplFDK',
    'BowspiritGameStack-BlackjackRefillLogGroupAF7DA340-8pHL0xAybsjf',
    'BowspiritAuthStack-CheckEmailLogGroup506DC19B-ylYh7iye1fyF',
    'BowspiritAuthStack-PostConfirmLogGroup0D21B19F-brZawWFb98a8',
  ],
  description:
    'BowspiritTech — Free-Tier CloudWatch Operational Dashboard, M-of-N Metric Alarms & SNS Ops Alerts',
});
