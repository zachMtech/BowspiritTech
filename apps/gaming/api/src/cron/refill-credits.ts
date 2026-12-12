import { QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { STARTING_CREDITS } from '@bowspirit/shared/gaming';
import { ddb, getWalletTableName } from '../shared/wallet.js';

const GSI_NAME = process.env.OUT_OF_CREDITS_INDEX || 'OutOfCreditsIndex';

/**
 * Scheduled EventBridge cron Lambda (runs every 10 minutes).
 * Queries the sparse DynamoDB GSI for players whose shared balance hit 0
 * and refills them back to STARTING_CREDITS (1,000) without scanning the table.
 */
export const handler = async (): Promise<{ refilledCount: number }> => {
  const tableName = getWalletTableName();
  if (!tableName) {
    throw new Error('TABLE_NAME not configured');
  }

  const queryRes = await ddb.send(
    new QueryCommand({
      TableName: tableName,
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
          TableName: tableName,
          Key: { userId },
          ConditionExpression: 'balance <= :zero AND attribute_not_exists(activeHand)',
          UpdateExpression:
            'SET balance = :credits, lastRefillAt = :now, refillCount = if_not_exists(refillCount, :zero) + :one REMOVE outOfCredits',
          ExpressionAttributeValues: {
            ':zero': 0,
            ':one': 1,
            ':credits': STARTING_CREDITS,
            ':now': now,
          },
        }),
      );
      refilledCount += 1;
    } catch (err) {
      if (!(err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException')) {
        console.error(`Failed to refill user ${userId}:`, err);
      }
    }
  }

  console.log(
    JSON.stringify({
      event: 'GAMING_WALLET_CRON_REFILL_RUN',
      checkedCount: brokePlayers.length,
      refilledCount,
      refillAmount: STARTING_CREDITS,
      timestamp: now,
    }),
  );

  return { refilledCount };
};
