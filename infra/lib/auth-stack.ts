import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CfnOutput, Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as lambdaNodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as sns from 'aws-cdk-lib/aws-sns';
import * as snsSubscriptions from 'aws-cdk-lib/aws-sns-subscriptions';
import type { Construct } from 'constructs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface BowspiritAuthStackProps extends StackProps {
  /** Email address subscribed to SNS alerts when a new visitor confirms their email */
  alertEmail?: string;
}

export class BowspiritAuthStack extends Stack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly signupAlertTopic: sns.Topic;

  constructor(scope: Construct, id: string, props?: BowspiritAuthStackProps) {
    super(scope, id, props);

    // SNS topic notifying site owner when a visitor confirms their email
    this.signupAlertTopic = new sns.Topic(this, 'VisitorSignupAlertTopic', {
      topicName: 'bowspirit-visitor-signup-alerts',
      displayName: 'BowspiritTech Visitor Alerts',
    });

    if (props?.alertEmail) {
      this.signupAlertTopic.addSubscription(
        new snsSubscriptions.EmailSubscription(props.alertEmail),
      );
    }

    const postConfirmLogGroup = new logs.LogGroup(this, 'PostConfirmLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const postConfirmFn = new lambdaNodejs.NodejsFunction(this, 'PostConfirmationAlertFn', {
      functionName: 'bowspirit-cognito-post-confirmation',
      description: 'Publishes an SNS alert when a BowspiritTech visitor verifies their email',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/api/src/triggers/post-confirmation.ts'),
      handler: 'handler',
      timeout: Duration.seconds(10),
      memorySize: 256,
      logGroup: postConfirmLogGroup,
      environment: {
        SIGNUP_ALERT_TOPIC_ARN: this.signupAlertTopic.topicArn,
      },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    this.signupAlertTopic.grantPublish(postConfirmFn);

    // Free up to 10,000 Monthly Active Users (MAUs)
    this.userPool = new cognito.UserPool(this, 'VisitorUserPool', {
      userPoolName: 'bowspirit-tech-visitors',
      selfSignUpEnabled: true,
      signInAliases: {
        email: true,
      },
      autoVerify: {
        email: true,
      },
      userVerification: {
        emailSubject: 'BowspiritTech — Confirm your email address',
        emailBody:
          'Thanks for visiting BowspiritTech! Enter this 6-digit code to verify your email and unlock the Insider Engineering Portal: {####}',
        emailStyle: cognito.VerificationEmailStyle.CODE,
      },
      standardAttributes: {
        email: {
          required: true,
          mutable: true,
        },
        fullname: {
          required: true,
          mutable: true,
        },
        nickname: {
          // Optional Company / Role field shown in Cognito user list
          required: false,
          mutable: true,
        },
      },
      passwordPolicy: {
        minLength: 8,
        requireLowercase: true,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    this.userPool.addTrigger(cognito.UserPoolOperation.POST_CONFIRMATION, postConfirmFn);

    this.userPoolClient = this.userPool.addClient('WebAppClient', {
      userPoolClientName: 'bowspirit-web-spa',
      generateSecret: false,
      authFlows: {
        userPassword: true,
        userSrp: true,
      },
      preventUserExistenceErrors: false,
      accessTokenValidity: Duration.hours(1),
      idTokenValidity: Duration.hours(1),
      refreshTokenValidity: Duration.days(7),
    });

    // Lightweight Lambda Function URL for email-first sign-in vs. create-account routing
    const checkEmailLogGroup = new logs.LogGroup(this, 'CheckEmailLogGroup', {
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    const checkEmailFn = new lambdaNodejs.NodejsFunction(this, 'CheckEmailFn', {
      functionName: 'bowspirit-auth-check-email',
      description: 'Checks if a visitor email exists in Cognito to auto-route to Sign In or Create Account',
      runtime: lambda.Runtime.NODEJS_22_X,
      architecture: lambda.Architecture.ARM_64,
      entry: path.resolve(__dirname, '../../apps/api/src/auth/check-email.ts'),
      handler: 'handler',
      timeout: Duration.seconds(5),
      memorySize: 256,
      logGroup: checkEmailLogGroup,
      environment: {
        USER_POOL_ID: this.userPool.userPoolId,
      },
      bundling: {
        format: lambdaNodejs.OutputFormat.ESM,
        minify: true,
        sourceMap: false,
        externalModules: ['@aws-sdk/*'],
      },
    });

    checkEmailFn.addToRolePolicy(
      new iam.PolicyStatement({
        sid: 'AllowAdminGetUserOnVisitorPool',
        actions: ['cognito-idp:AdminGetUser'],
        resources: [this.userPool.userPoolArn],
      }),
    );

    const checkEmailUrl = checkEmailFn.addFunctionUrl({
      authType: lambda.FunctionUrlAuthType.NONE,
      cors: {
        allowedOrigins: [
          'https://bowspirittech.com',
          'https://www.bowspirittech.com',
          'https://gaming.bowspirittech.com',
          'https://d3b0edcvi9j16v.cloudfront.net',
          'http://localhost:5173',
          'http://127.0.0.1:5173',
        ],
        allowedMethods: [lambda.HttpMethod.POST],
        allowedHeaders: ['*'],
      },
    });

    new CfnOutput(this, 'CognitoRegion', {
      value: this.region,
      description: 'AWS Region for VITE_AWS_REGION',
    });

    new CfnOutput(this, 'UserPoolId', {
      value: this.userPool.userPoolId,
      description: 'Cognito User Pool ID for VITE_COGNITO_USER_POOL_ID',
    });

    new CfnOutput(this, 'UserPoolClientId', {
      value: this.userPoolClient.userPoolClientId,
      description: 'Cognito App Client ID for VITE_COGNITO_CLIENT_ID',
    });

    new CfnOutput(this, 'AuthCheckEmailUrl', {
      value: checkEmailUrl.url,
      description: 'Lambda Function URL for VITE_AUTH_CHECK_URL',
    });

    new CfnOutput(this, 'SignupAlertTopicArn', {
      value: this.signupAlertTopic.topicArn,
      description: 'SNS Topic ARN receiving verified visitor notifications',
    });
  }
}
