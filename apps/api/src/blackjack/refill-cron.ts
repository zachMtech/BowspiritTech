import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { STARTING_CREDITS } from './engine.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME || '';
const GSI_NAME = process.env.OUT_OF_CREDITS_INDEX || 'OutOfCreditsIndex';

/**
 * Scheduled EventBridge cron Lambda (runs every 10 minutes).
 * Queries the sparse DynamoDB GSI for players whose balance hit 0
 * and refills them back to STARTING_CREDITS (1,000) without scanning the table.
 */
export const handler = async (): Promise<{ refilledCount: number }> => {
  if (!TABLE_NAME) {
    throw new Error('TABLE_NAME not configured');
  }

  const queryRes = await ddb.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      IndexName: GSI_NAME,
      KeyConditionExpression: 'outOfCredits = :ooc',
      ExpressionAttributeValues: { ':ooc': 'YES' },
    }),
  );

  const brokePlayers = queryRes.Items ?? [];
  const now = new Date().toISOString();
  let refilledCount = 0;

  for (const player of brokePlayers) {
    const userId = String(player.userId);
    try {
      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { userId },
          ConditionExpression: 'balance <= :zero AND attribute_not_exists(activeHand)',
          UpdateExpression: 'SET balance = :credits, lastRefillAt = :now REMOVE outOfCredits',
          ExpressionAttributeValues: {
            ':zero': 0,
            ':credits': STARTING_CREDITS,
            ':now': now,
          },
        }),
      );
      refilledCount += 1;
    } catch (err) {
      // Skip if player's state changed concurrently
      if (!(err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException')) {
        console.error(`Failed to refill user ${userId}:`, err);
      }
    }
  }

  console.log(
    JSON.stringify({
      event: 'BLACKJACK_CRON_REFILL_RUN',
      checkedCount: brokePlayers.length,
      refilledCount,
      refillAmount: STARTING_CREDITS,
      timestamp: now,
    }),
  );

  return { refilledCount };
};
