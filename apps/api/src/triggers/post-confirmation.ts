import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import type { PostConfirmationTriggerEvent, PostConfirmationTriggerHandler } from 'aws-lambda';

const sns = new SNSClient({});

/**
 * Cognito PostConfirmation Lambda trigger.
 * Fires immediately after a BowspiritTech visitor confirms their 6-digit email code
 * and publishes a clean summary alert to Amazon SNS.
 */
export const handler: PostConfirmationTriggerHandler = async (
  event: PostConfirmationTriggerEvent,
): Promise<PostConfirmationTriggerEvent> => {
  // Only alert on new visitor signups (ignore forgot-password confirmations)
  if (event.triggerSource !== 'PostConfirmation_ConfirmSignUp') {
    return event;
  }

  const topicArn = process.env.SIGNUP_ALERT_TOPIC_ARN;
  const attrs = event.request.userAttributes ?? {};
  const email = attrs.email || '(unknown email)';
  const name = attrs.name || '(no name provided)';
  const company = attrs.nickname || 'Not specified';
  const confirmedAt = new Date().toISOString();

  // Structured CloudWatch log for observability & Log Insights queries
  console.log(
    JSON.stringify({
      event: 'BOWSPIRIT_VISITOR_CONFIRMED',
      userPoolId: event.userPoolId,
      username: event.userName,
      name,
      email,
      company,
      confirmedAt,
    }),
  );

  if (!topicArn) {
    console.warn('SIGNUP_ALERT_TOPIC_ARN not set; skipping SNS notification.');
    return event;
  }

  const subject = `BowspiritTech Visitor Verified: ${name}`;
  const message = [
    'A new visitor just confirmed their email and unlocked the BowspiritTech Insider Portal.',
    '',
    `Name:           ${name}`,
    `Email:          ${email}`,
    `Company / Role: ${company}`,
    `Confirmed At:   ${confirmedAt}`,
    `User Pool:      ${event.userPoolId}`,
    '',
    'View all verified visitors in AWS Cognito:',
    `https://us-east-1.console.aws.amazon.com/cognito/v2/idp/user-pools/${event.userPoolId}/user-management/users?region=us-east-1`,
  ].join('\n');

  try {
    await sns.send(
      new PublishCommand({
        TopicArn: topicArn,
        Subject: subject.slice(0, 100), // SNS Subject max length is 100 chars
        Message: message,
      }),
    );
  } catch (err) {
    // Never block a visitor's signup if notification delivery fails
    console.error('Failed to publish visitor signup SNS alert:', err);
  }

  // Cognito triggers MUST return the event object
  return event;
};
