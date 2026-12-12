import type { RouletteProfileResponse, RouletteSpinResponse } from '@bowspirit/shared/gaming';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getJwtIdentity, getRouteKey, jsonResponse } from '../../shared/http.js';
import {
  getOrCreateWallet,
  getWalletTableName,
  settleWalletDelta,
  type SharedWalletRecord,
} from '../../shared/wallet.js';
import { evaluateRouletteSpin, spinEuropeanWheel, validateRouletteBets } from './engine.js';

function formatProfile(record: SharedWalletRecord): RouletteProfileResponse {
  const stats = record.gameNet?.roulette;
  return {
    balance: record.balance,
    peakBalance: record.peakBalance,
    outOfCredits: record.balance <= 0,
    lastRefillAt: record.lastRefillAt ?? null,
    spinsPlayed: stats?.plays ?? 0,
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

    if (routeKey === 'GET /roulette/profile') {
      return jsonResponse(200, formatProfile(wallet));
    }

    if (routeKey === 'POST /roulette/spin') {
      const body = event.body ? (JSON.parse(event.body) as { bets?: unknown }) : {};
      const validation = validateRouletteBets(body.bets);
      if (!validation.ok) {
        return jsonResponse(400, { error: validation.error });
      }

      if (wallet.balance < validation.totalWager) {
        return jsonResponse(400, {
          error:
            wallet.balance <= 0
              ? 'Out of credits! Wait for the 10-minute EventBridge cron refill or earn credits in Cabinet Factory.'
              : `Insufficient credits. Wager is ${validation.totalWager.toLocaleString()} (balance: ${wallet.balance.toLocaleString()}).`,
          ...formatProfile(wallet),
        });
      }

      const winningNumber = spinEuropeanWheel();
      const result = evaluateRouletteSpin(validation.bets, winningNumber);
      const nextBalance = wallet.balance - result.totalWager + result.totalPayout;

      const prevStats = wallet.gameNet?.roulette;
      const nextPlays = (prevStats?.plays ?? 0) + 1;
      const nextNet = (prevStats?.netCredits ?? 0) + result.netChange;

      const nextGameNet = {
        ...(wallet.gameNet ?? {}),
        roulette: {
          label: 'Bowspirit Roulette',
          netCredits: nextNet,
          plays: nextPlays,
          detail: `${nextPlays} spin${nextPlays === 1 ? '' : 's'}`,
        },
      };

      const updated = await settleWalletDelta(wallet, nextBalance, { gameNet: nextGameNet });

      const response: RouletteSpinResponse = {
        ...formatProfile(updated),
        ...result,
      };
      return jsonResponse(200, response);
    }

    return jsonResponse(404, { error: `Unknown route: ${routeKey}` });
  } catch (err) {
    console.error('Roulette API error:', err);
    return jsonResponse(500, { error: 'Internal server error processing Roulette request.' });
  }
};
