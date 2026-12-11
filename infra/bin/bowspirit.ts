#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { BowspiritAuthStack } from '../lib/auth-stack.js';
import { BowspiritCertStack } from '../lib/cert-stack.js';
import { BowspiritCicdStack } from '../lib/cicd-stack.js';
import { BowspiritGameStack } from '../lib/game-stack.js';
import { BowspiritWebStack } from '../lib/web-stack.js';

const app = new cdk.App();

const env: cdk.Environment = {
  account: process.env.CDK_DEFAULT_ACCOUNT,
  region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
};

const primaryDomain = 'bowspirittech.com';
const wwwDomain = `www.${primaryDomain}`;
const certificateArn =
  (app.node.tryGetContext('certificateArn') as string | undefined) ||
  'arn:aws:acm:us-east-1:547038401411:certificate/dd870cc8-f414-47e3-9ff4-04fd933ac618';
const siteBucketName =
  (app.node.tryGetContext('siteBucketName') as string | undefined) ||
  'bowspiritwebstack-sitebucket397a1860-rhwrrlqkotmm';
const cloudFrontDistributionId =
  (app.node.tryGetContext('cloudFrontDistributionId') as string | undefined) ||
  'E3TEUZW74CYV2V';

const alertEmail =
  (app.node.tryGetContext('alertEmail') as string | undefined) || 'zachary.miller18@gmail.com';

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
  domainNames: certificateArn ? [primaryDomain, wwwDomain] : undefined,
  description: 'BowspiritTech — Private S3 + CloudFront (OAC) static web hosting',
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
  description: 'BowspiritTech — Serverless Blackjack API (DynamoDB, Cognito JWT HTTP API, 10m EventBridge refill cron)',
});
