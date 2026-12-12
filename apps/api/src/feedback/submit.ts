import { randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const sns = new SNSClient({});

export type FeedbackCategory = 'bug' | 'cabinet_factory' | 'blackjack' | 'feature' | 'contact';

const CATEGORY_LABELS: Record<FeedbackCategory, string> = {
  bug: 'Bug Report',
  cabinet_factory: 'Cabinet Factory Beta',
  blackjack: 'Blackjack',
  feature: 'Feature Idea',
  contact: 'Message for Zach',
};

export interface FeedbackInput {
  category?: unknown;
  title?: unknown;
  details?: unknown;
  page?: unknown;
}

export interface ValidatedFeedback {
  category: FeedbackCategory;
  categoryLabel: string;
  title: string;
  details: string;
  page: string;
}

export function validateFeedbackPayload(
  input: FeedbackInput,
): { ok: true; value: ValidatedFeedback } | { ok: false; error: string } {
  const rawCategory = String(input.category ?? '').trim() as FeedbackCategory;
  if (!(rawCategory in CATEGORY_LABELS)) {
    return { ok: false, error: 'Please choose a valid feedback category.' };
  }

  const title = String(input.title ?? '').trim();
  if (title.length < 3 || title.length > 120) {
    return { ok: false, error: 'Summary title must be between 3 and 120 characters.' };
  }

  const details = String(input.details ?? '').trim();
  if (details.length < 10 || details.length > 2000) {
    return { ok: false, error: 'Details must be between 10 and 2,000 characters.' };
  }

  const page = String(input.page ?? '/').trim().slice(0, 200) || '/';

  return {
    ok: true,
    value: {
      category: rawCategory,
      categoryLabel: CATEGORY_LABELS[rawCategory],
      title,
      details,
      page,
    },
  };
}

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  };
}

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  const tableName = process.env.FEEDBACK_TABLE_NAME;
  const topicArn = process.env.FEEDBACK_ALERT_TOPIC_ARN;

  if (!tableName) {
    return json(500, { error: 'FEEDBACK_TABLE_NAME not configured' });
  }

  const claims = event.requestContext?.authorizer?.jwt?.claims ?? {};
  const userId = String(claims.sub || '').trim();
  const userEmail = String(claims.email || '').trim();
  const userName = String(claims.name || userEmail.split('@')[0] || 'Visitor').trim();

  if (!userId) {
    return json(401, { error: 'Unauthorized — please sign in to submit feedback.' });
  }

  let parsedBody: FeedbackInput;
  try {
    parsedBody = event.body ? (JSON.parse(event.body) as FeedbackInput) : {};
  } catch {
    return json(400, { error: 'Invalid JSON request body.' });
  }

  const validation = validateFeedbackPayload(parsedBody);
  if (!validation.ok) {
    return json(400, { error: validation.error });
  }

  const { category, categoryLabel, title, details, page } = validation.value;
  const reportId = `FB-${randomUUID().slice(0, 8).toUpperCase()}`;
  const createdAt = new Date().toISOString();

  try {
    await ddb.send(
      new PutCommand({
        TableName: tableName,
        Item: {
          reportId,
          createdAt,
          status: 'OPEN',
          userId,
          userEmail,
          userName,
          category,
          categoryLabel,
          title,
          details,
          page,
        },
      }),
    );

    if (topicArn) {
      const subject = `[BowspiritTech ${categoryLabel}] ${title}`.slice(0, 100);
      const message = [
        `New submission on BowspiritTech (${reportId})`,
        '',
        `Category: ${categoryLabel}`,
        `From:     ${userName} <${userEmail}>`,
        `Page:     ${page}`,
        `Time:     ${createdAt}`,
        '',
        `Summary:  ${title}`,
        '',
        'Details:',
        details,
      ].join('\n');

      await sns.send(
        new PublishCommand({
          TopicArn: topicArn,
          Subject: subject,
          Message: message,
        }),
      );
    }

    console.log(
      JSON.stringify({
        event: 'FEEDBACK_SUBMITTED',
        reportId,
        category,
        page,
        userId,
        createdAt,
      }),
    );

    return json(201, {
      ok: true,
      reportId,
      message: `Thanks, ${userName}! Report ${reportId} was saved and emailed directly to Zach.`,
    });
  } catch (err) {
    console.error('Feedback submit error:', err);
    return json(500, { error: 'Unable to submit feedback right now. Please try again.' });
  }
};
