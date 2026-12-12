import type {
  BaccaratBetSide,
  BaccaratDealResponse,
  BaccaratProfileResponse,
} from '@bowspirit/shared/gaming';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getJwtIdentity, getRouteKey, jsonResponse } from '../../shared/http.js';
import {
  getOrCreateWallet,
  getWalletTableName,
  settleWalletDelta,
  type SharedWalletRecord,
} from '../../shared/wallet.js';
import { MAX_BACCARAT_BET, MIN_BACCARAT_BET, playBaccaratRound } from './engine.js';

function formatProfile(record: SharedWalletRecord): BaccaratProfileResponse {
  const stats = record.gameNet?.baccarat;
  return {
    balance: record.balance,
    peakBalance: record.peakBalance,
    outOfCredits: record.balance <= 0,
    lastRefillAt: record.lastRefillAt ?? null,
    roundsPlayed: stats?.plays ?? 0,
    netCredits: stats?.netCredits ?? 0,
  };
}

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  const tableName = getWalletTableName();
  if (!tableName) {
    return jsonResponse(500, { error: 'TABLE_NAME not configured' });
  }

  const identity = getJwtIdentity(event);
  if (!identity.userId) {
    return jsonResponse(401, { error: 'Unauthorized' });
  }

  const routeKey = getRouteKey(event);

  try {
    const wallet = await getOrCreateWallet(identity);

    if (routeKey === 'GET /baccarat/profile') {
      return jsonResponse(200, formatProfile(wallet));
    }

    if (routeKey === 'POST /baccarat/deal') {
      const body = event.body
        ? (JSON.parse(event.body) as { side?: string; amount?: number })
        : {};
      const side = body.side as BaccaratBetSide;
      const amount = Math.floor(Number(body.amount ?? 0));

      if (side !== 'player' && side !== 'banker' && side !== 'tie') {
        return jsonResponse(400, { error: 'Bet side must be player, banker, or tie.' });
      }
      if (!Number.isFinite(amount) || amount < MIN_BACCARAT_BET || amount > MAX_BACCARAT_BET) {
        return jsonResponse(400, {
          error: `Bet must be between ${MIN_BACCARAT_BET} and ${MAX_BACCARAT_BET.toLocaleString()} credits.`,
        });
      }
      if (wallet.balance < amount) {
        return jsonResponse(400, {
          error:
            wallet.balance <= 0
              ? 'Out of credits! Wait for the 10-minute EventBridge cron refill or ship Cabinet Factory orders.'
              : `Insufficient credits (balance: ${wallet.balance.toLocaleString()}).`,
          ...formatProfile(wallet),
        });
      }

      const result = playBaccaratRound(side, amount);
      const nextBalance = wallet.balance - amount + result.payout;

      const prevStats = wallet.gameNet?.baccarat;
      const nextPlays = (prevStats?.plays ?? 0) + 1;
      const nextNet = (prevStats?.netCredits ?? 0) + result.netChange;

      const nextGameNet = {
        ...(wallet.gameNet ?? {}),
        baccarat: {
          label: 'Bowspirit Baccarat',
          netCredits: nextNet,
          plays: nextPlays,
          detail: `${nextPlays} hand${nextPlays === 1 ? '' : 's'}`,
        },
      };

      const updated = await settleWalletDelta(wallet, nextBalance, { gameNet: nextGameNet });

      const response: BaccaratDealResponse = {
        ...formatProfile(updated),
        ...result,
      };
      return jsonResponse(200, response);
    }

    return jsonResponse(404, { error: `Unknown route: ${routeKey}` });
  } catch (err) {
    console.error('Baccarat API error:', err);
    return jsonResponse(500, { error: 'Internal server error processing Baccarat request.' });
  }
};
