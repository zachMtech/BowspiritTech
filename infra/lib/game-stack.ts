import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import { HttpJwtAuthorizer } from 'aws-cdk-lib/aws-apigatewayv2-authorizers';
import { HttpLambdaIntegration } from 'aws-cdk-lib/aws-apigatewayv2-integrations';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as sns from 'aws-cdk-lib/aws-sns';
import type { Construct } from 'constructs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface BowspiritGameStackProps extends StackProps {
  cognitoUserPoolId: string;
  cognitoClientId: string;
  /** Existing SNS topic ARN receiving bug report / feedback email alerts */
  feedbackAlertTopicArn?: string;
}

/**
 * Serverless Blackjack backend:
 * - DynamoDB table (with sparse GSI for broke players)
 * - API Gateway HTTP API protected by Cognito JWT Authorizer
 * - ARM64 Node.js 22 Lambda game engine
 * - EventBridge 10-minute cron Lambda refilling 0-credit accounts back to 1,000
 */
export class BowspiritGameStack extends Stack {
  public readonly apiUrl: string;

  constructor(scope: Construct, id: string, props: BowspiritGameStackProps) {
    super(scope, id, props);

    const outOfCreditsIndexName = 'OutOfCreditsIndex';

    const table = new dynamodb.Table(this, 'BlackjackPlayersTable', {
      tableName: 'bowspirit-blackjack-balances',
      partitionKey: { name: 'userId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // Sparse GSI: only users with outOfCredits = "YES" appear here, so the 10m cron never scans the whole table
    table.addGlobalSecondaryIndex({
      indexName: outOfCreditsIndexName,
      partitionKey: { name: 'outOfCredits', type: dynamodb.AttributeType.STRING },
      projectionType: dynamodb.ProjectionType.KEYS_ONLY,
    });

    const apiLogGroup = new logs.LogGroup(this, 'BlackjackApiLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const apiFn = new lambdaNodejs.NodejsFunction(this, 'BlackjackApiFn', {
      functionName: 'bowspirit-blackjack-api',
      description: 'Server-side Blackjack engine & DynamoDB balance ledger',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/gaming/api/src/games/blackjack/handler.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
      memorySize: 256,
      logGroup: apiLogGroup,
      environment: {
        TABLE_NAME: table.tableName,
      },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    table.grantReadWriteData(apiFn);

    const refillLogGroup = new logs.LogGroup(this, 'BlackjackRefillLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const refillFn = new lambdaNodejs.NodejsFunction(this, 'BlackjackRefillCronFn', {
      functionName: 'bowspirit-blackjack-refill-cron',
      description: 'EventBridge 10-minute cron refilling 0-credit Blackjack players back to 1,000 credits',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/gaming/api/src/cron/refill-credits.ts'),
      handler: 'handler',
      timeout: Duration.seconds(15),
      memorySize: 256,
      logGroup: refillLogGroup,
      environment: {
        TABLE_NAME: table.tableName,
        OUT_OF_CREDITS_INDEX: outOfCreditsIndexName,
      },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    table.grantReadWriteData(refillFn);

    // EventBridge cron rule: runs every 10 minutes
    new events.Rule(this, 'BlackjackRefillScheduleRule', {
      ruleName: 'bowspirit-blackjack-refill-10m',
      description: 'Refills out-of-credit BowspiritTech Blackjack players back to 1,000 credits every 10 minutes',
      schedule: events.Schedule.rate(Duration.minutes(10)),
      targets: [new targets.LambdaFunction(refillFn)],
    });

    const httpApi = new apigwv2.HttpApi(this, 'BlackjackHttpApi', {
      apiName: 'bowspirit-blackjack-api',
      description: 'BowspiritTech Blackjack HTTP API with Cognito JWT auth',
      corsPreflight: {
        allowOrigins: [
          'https://bowspirittech.com',
          'https://www.bowspirittech.com',
          'https://gaming.bowspirittech.com',
          'https://d3b0edcvi9j16v.cloudfront.net',
          'http://localhost:5173',
          'http://127.0.0.1:5173',
        ],
        allowMethods: [
          apigwv2.CorsHttpMethod.GET,
          apigwv2.CorsHttpMethod.POST,
          apigwv2.CorsHttpMethod.OPTIONS,
        ],
        allowHeaders: ['authorization', 'content-type'],
        maxAge: Duration.hours(1),
      },
    });

    // Apply stage-level rate throttling to guard against bot floods and unexpected costs
    const defaultStage = httpApi.defaultStage?.node.defaultChild as apigwv2.CfnStage | undefined;
    if (defaultStage) {
      defaultStage.defaultRouteSettings = {
        throttlingRateLimit: 10,
        throttlingBurstLimit: 20,
      };
    }

    const jwtIssuer = `https://cognito-idp.${this.region}.amazonaws.com/${props.cognitoUserPoolId}`;
    const jwtAuthorizer = new HttpJwtAuthorizer('CognitoJwtAuthorizer', jwtIssuer, {
      jwtAudience: [props.cognitoClientId],
    });

    const apiIntegration = new HttpLambdaIntegration('BlackjackApiIntegration', apiFn);

    httpApi.addRoutes({
      path: '/blackjack/profile',
      methods: [apigwv2.HttpMethod.GET],
      integration: apiIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: '/blackjack/deal',
      methods: [apigwv2.HttpMethod.POST],
      integration: apiIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: '/blackjack/action',
      methods: [apigwv2.HttpMethod.POST],
      integration: apiIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: '/blackjack/leaderboard',
      methods: [apigwv2.HttpMethod.GET],
      integration: apiIntegration,
    });

    httpApi.addRoutes({
      path: '/gaming/leaderboard',
      methods: [apigwv2.HttpMethod.GET],
      integration: apiIntegration,
    });

    // Turn-based Cabinet Factory API sharing the exact same DynamoDB player balance ledger
    const factoryLogGroup = new logs.LogGroup(this, 'FactoryApiLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const factoryApiFn = new lambdaNodejs.NodejsFunction(this, 'FactoryApiFn', {
      functionName: 'bowspirit-factory-api',
      description: 'Turn-based Cabinet Factory ERP/WMS simulation sharing player DynamoDB credits',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/gaming/api/src/games/factory/handler.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
      memorySize: 256,
      logGroup: factoryLogGroup,
      environment: {
        TABLE_NAME: table.tableName,
      },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    table.grantReadWriteData(factoryApiFn);

    const factoryIntegration = new HttpLambdaIntegration('FactoryApiIntegration', factoryApiFn);

    httpApi.addRoutes({
      path: '/factory/state',
      methods: [apigwv2.HttpMethod.GET],
      integration: factoryIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: '/factory/action',
      methods: [apigwv2.HttpMethod.POST],
      integration: factoryIntegration,
      authorizer: jwtAuthorizer,
    });

    // European Roulette Lambda sharing the exact same DynamoDB wallet ledger
    const rouletteLogGroup = new logs.LogGroup(this, 'RouletteApiLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const rouletteApiFn = new lambdaNodejs.NodejsFunction(this, 'RouletteApiFn', {
      functionName: 'bowspirit-roulette-api',
      description: 'Server-side European Roulette engine sharing player DynamoDB credits',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/gaming/api/src/games/roulette/handler.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
      memorySize: 256,
      logGroup: rouletteLogGroup,
      environment: { TABLE_NAME: table.tableName },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    table.grantReadWriteData(rouletteApiFn);

    const rouletteIntegration = new HttpLambdaIntegration('RouletteApiIntegration', rouletteApiFn);

    httpApi.addRoutes({
      path: '/roulette/profile',
      methods: [apigwv2.HttpMethod.GET],
      integration: rouletteIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: '/roulette/spin',
      methods: [apigwv2.HttpMethod.POST],
      integration: rouletteIntegration,
      authorizer: jwtAuthorizer,
    });

    // Punto Banco Baccarat Lambda sharing the exact same DynamoDB wallet ledger
    const baccaratLogGroup = new logs.LogGroup(this, 'BaccaratApiLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const baccaratApiFn = new lambdaNodejs.NodejsFunction(this, 'BaccaratApiFn', {
      functionName: 'bowspirit-baccarat-api',
      description: 'Server-side Punto Banco Baccarat engine sharing player DynamoDB credits',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/gaming/api/src/games/baccarat/handler.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
      memorySize: 256,
      logGroup: baccaratLogGroup,
      environment: { TABLE_NAME: table.tableName },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    table.grantReadWriteData(baccaratApiFn);

    const baccaratIntegration = new HttpLambdaIntegration('BaccaratApiIntegration', baccaratApiFn);

    httpApi.addRoutes({
      path: '/baccarat/profile',
      methods: [apigwv2.HttpMethod.GET],
      integration: baccaratIntegration,
      authorizer: jwtAuthorizer,
    });

    httpApi.addRoutes({
      path: '/baccarat/deal',
      methods: [apigwv2.HttpMethod.POST],
      integration: baccaratIntegration,
      authorizer: jwtAuthorizer,
    });

    // Truly private S3 bucket for server-gated About Me bio & Insider ADRs (never in GitHub or frontend bundle)
    const privateContentBucket = new s3.Bucket(this, 'PrivateContentBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      versioned: true,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const privateContentLogGroup = new logs.LogGroup(this, 'PrivateContentLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const privateContentFn = new lambdaNodejs.NodejsFunction(this, 'PrivateContentFn', {
      functionName: 'bowspirit-insider-content',
      description: 'Serves server-gated personal bio and Insider ADRs from private S3 after Cognito JWT verification',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/api/src/insider/content.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
      memorySize: 256,
      logGroup: privateContentLogGroup,
      environment: {
        PRIVATE_CONTENT_BUCKET: privateContentBucket.bucketName,
        PRIVATE_CONTENT_KEY: 'insider-content.json',
      },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    privateContentBucket.grantRead(privateContentFn);

    const privateContentIntegration = new HttpLambdaIntegration(
      'PrivateContentIntegration',
      privateContentFn,
    );

    httpApi.addRoutes({
      path: '/insider/content',
      methods: [apigwv2.HttpMethod.GET],
      integration: privateContentIntegration,
      authorizer: jwtAuthorizer,
    });

    // Authenticated Bug Report & Feedback submission (DynamoDB + instant SNS alert)
    const feedbackTable = new dynamodb.Table(this, 'FeedbackReportsTable', {
      tableName: 'bowspirit-feedback-reports',
      partitionKey: { name: 'reportId', type: dynamodb.AttributeType.STRING },
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const feedbackLogGroup = new logs.LogGroup(this, 'FeedbackSubmitLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const feedbackFn = new lambdaNodejs.NodejsFunction(this, 'FeedbackSubmitFn', {
      functionName: 'bowspirit-feedback-submit',
      description: 'Stores Cognito-authenticated bug reports & feedback in DynamoDB and notifies owner via SNS',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/api/src/feedback/submit.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
      memorySize: 256,
      logGroup: feedbackLogGroup,
      environment: {
        FEEDBACK_TABLE_NAME: feedbackTable.tableName,
        ...(props.feedbackAlertTopicArn
          ? { FEEDBACK_ALERT_TOPIC_ARN: props.feedbackAlertTopicArn }
          : {}),
      },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    feedbackTable.grantWriteData(feedbackFn);

    if (props.feedbackAlertTopicArn) {
      const feedbackTopic = sns.Topic.fromTopicArn(
        this,
        'ImportedFeedbackAlertTopic',
        props.feedbackAlertTopicArn,
      );
      feedbackTopic.grantPublish(feedbackFn);
    }

    const feedbackIntegration = new HttpLambdaIntegration('FeedbackSubmitIntegration', feedbackFn);

    httpApi.addRoutes({
      path: '/feedback',
      methods: [apigwv2.HttpMethod.POST],
      integration: feedbackIntegration,
      authorizer: jwtAuthorizer,
    });

    this.apiUrl = httpApi.url || '';

    new CfnOutput(this, 'BlackjackApiUrl', {
      value: this.apiUrl,
      description: 'Base URL for VITE_GAME_API_URL',
    });

    new CfnOutput(this, 'BlackjackTableName', {
      value: table.tableName,
    });

    new CfnOutput(this, 'PrivateContentBucketName', {
      value: privateContentBucket.bucketName,
      description: 'Private S3 bucket storing insider-content.json (not committed to Git)',
    });
  }
}
