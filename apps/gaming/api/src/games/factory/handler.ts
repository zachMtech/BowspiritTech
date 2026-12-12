import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { FactoryApiResponse, FactoryState } from '@bowspirit/shared/gaming';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getJwtIdentity, getRouteKey, jsonResponse } from '../../shared/http.js';
import {
  ddb,
  fetchFactoryLeaderboard,
  getOrCreateWallet,
  getWalletTableName,
  settleWalletDelta,
  type SharedWalletRecord,
} from '../../shared/wallet.js';
import {
  applyFactoryAction,
  createInitialFactoryState,
  EMPLOYEE_ROLE_LIST,
  MATERIAL_LIST,
  normalizeFactoryState,
  SHOP_UPGRADE_LIST,
  type FactoryActionInput,
} from './engine.js';

function formatResponse(
  record: SharedWalletRecord,
  factory: FactoryState,
  notice?: string,
): FactoryApiResponse {
  return {
    balance: record.balance,
    peakBalance: record.peakBalance,
    outOfCredits: record.balance <= 0,
    lastRefillAt: record.lastRefillAt ?? null,
    materials: MATERIAL_LIST,
    employeeRoles: EMPLOYEE_ROLE_LIST,
    shopUpgrades: SHOP_UPGRADE_LIST,
    factory,
    notice: notice ?? null,
  };
}

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  const tableName = getWalletTableName();
  if (!tableName) {
    return jsonResponse(500, { error: 'TABLE_NAME not configured' });
  }

  const routeKey = getRouteKey(event);

  if (routeKey === 'GET /factory/leaderboard') {
    try {
      const leaderboard = await fetchFactoryLeaderboard(5);
      return jsonResponse(200, { leaderboard });
    } catch (err) {
      console.error('Factory leaderboard error:', err);
      return jsonResponse(500, { error: 'Unable to load factory leaderboard.' });
    }
  }

  const identity = getJwtIdentity(event);
  if (!identity.userId) {
    return jsonResponse(401, { error: 'Unauthorized' });
  }

  try {
    const wallet = await getOrCreateWallet(identity);
    let factory = wallet.factory ? normalizeFactoryState(wallet.factory) : undefined;

    if (!factory) {
      factory = createInitialFactoryState();
      await ddb.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { userId: identity.userId },
          UpdateExpression: 'SET factory = :f',
          ExpressionAttributeValues: { ':f': factory },
        }),
      );
    }

    if (routeKey === 'GET /factory/state') {
      return jsonResponse(200, formatResponse(wallet, factory));
    }

    if (routeKey === 'POST /factory/action') {
      const body = event.body ? (JSON.parse(event.body) as FactoryActionInput) : {};
      const outcome = applyFactoryAction(factory, wallet.balance, body);

      if (!outcome.ok) {
        return jsonResponse(outcome.statusCode, { error: outcome.error });
      }

      const updated = await settleWalletDelta(wallet, outcome.newBalance, {
        factory: outcome.factory,
      });
      return jsonResponse(200, formatResponse(updated, outcome.factory, outcome.notice));
    }

    return jsonResponse(404, { error: `Unknown route: ${routeKey}` });
  } catch (err) {
    console.error('Factory API error:', err);
    return jsonResponse(500, { error: 'Internal server error processing Factory request.' });
  }
};
