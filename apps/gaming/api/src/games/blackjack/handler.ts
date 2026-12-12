import { UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  STARTING_CREDITS,
  type ActiveHand,
  type BlackjackProfileResponse,
  type GuestCarryover,
  type HandView,
} from '@bowspirit/shared/gaming';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import { getJwtIdentity, getRouteKey, jsonResponse } from '../../shared/http.js';
import {
  ddb,
  fetchUnifiedLeaderboard,
  getOrCreateWallet,
  getWalletTableName,
  settleWalletDelta,
  type SharedWalletRecord,
} from '../../shared/wallet.js';
import {
  buildActiveHandView,
  buildResolvedHandView,
  createShuffledDeck,
  evaluateCards,
  MAX_BET,
  MIN_BET,
  resolveDealerAndPayout,
} from './engine.js';

function formatProfile(record: SharedWalletRecord, hand?: HandView | null): BlackjackProfileResponse {
  const activeView =
    hand !== undefined
      ? hand
      : record.activeHand
        ? buildActiveHandView(record.activeHand, record.balance)
        : null;

  return {
    balance: record.balance,
    startingCredits: STARTING_CREDITS,
    handsPlayed: record.handsPlayed,
    handsWon: record.handsWon,
    peakBalance: record.peakBalance,
    outOfCredits: record.balance <= 0,
    lastRefillAt: record.lastRefillAt ?? null,
    hand: activeView,
  };
}

async function resolveAndPersist(
  record: SharedWalletRecord,
  hand: ActiveHand,
): Promise<{ updated: SharedWalletRecord; view: HandView }> {
  const resolution = resolveDealerAndPayout(hand);
  const won =
    resolution.outcome === 'blackjack' ||
    resolution.outcome === 'player_win' ||
    resolution.outcome === 'dealer_bust';

  const updated = await settleWalletDelta(
    record,
    record.balance + resolution.payout,
    {
      handsPlayed: record.handsPlayed + 1,
      handsWon: record.handsWon + (won ? 1 : 0),
      blackjackNet: (record.blackjackNet ?? 0) + (resolution.payout - hand.bet),
    },
    ['activeHand'],
  );

  const view = buildResolvedHandView(
    hand,
    resolution.outcome,
    resolution.payout,
    resolution.message,
    resolution.finalDealerCards,
  );

  return { updated, view };
}

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  const tableName = getWalletTableName();
  if (!tableName) {
    return jsonResponse(500, { error: 'TABLE_NAME not configured' });
  }

  const routeKey = getRouteKey(event);

  if (routeKey === 'GET /gaming/leaderboard' || routeKey === 'GET /blackjack/leaderboard') {
    const leaders = await fetchUnifiedLeaderboard(10);
    return jsonResponse(200, { leaders });
  }

  const identity = getJwtIdentity(event);
  if (!identity.userId) {
    return jsonResponse(401, { error: 'Unauthorized' });
  }

  try {
    if (routeKey === 'GET /blackjack/profile') {
      const qs = event.queryStringParameters ?? {};
      const carryover: GuestCarryover | undefined =
        qs.guestBalance !== undefined && qs.guestHandsPlayed !== undefined
          ? {
              balance: Number(qs.guestBalance),
              handsPlayed: Number(qs.guestHandsPlayed),
              handsWon: qs.guestHandsWon !== undefined ? Number(qs.guestHandsWon) : 0,
              peakBalance: qs.guestPeakBalance !== undefined ? Number(qs.guestPeakBalance) : undefined,
            }
          : undefined;

      const wallet = await getOrCreateWallet(identity, carryover);
      return jsonResponse(200, formatProfile(wallet));
    }

    if (routeKey === 'POST /blackjack/deal') {
      const body = event.body ? (JSON.parse(event.body) as { bet?: number }) : {};
      const bet = Math.floor(Number(body.bet ?? 0));

      if (!Number.isFinite(bet) || bet < MIN_BET || bet > MAX_BET) {
        return jsonResponse(400, { error: `Bet must be between ${MIN_BET} and ${MAX_BET} credits.` });
      }

      const wallet = await getOrCreateWallet(identity);
      if (wallet.activeHand) {
        return jsonResponse(409, {
          error: 'Finish your current hand before dealing a new one.',
          ...formatProfile(wallet),
        });
      }

      if (wallet.balance < bet) {
        return jsonResponse(400, {
          error:
            wallet.balance <= 0
              ? 'Out of credits! The AWS EventBridge cron refills broke accounts to 1,000 credits every 10 minutes.'
              : `Insufficient credits (balance: ${wallet.balance}).`,
          ...formatProfile(wallet),
        });
      }

      const deck = createShuffledDeck();
      const playerCards = [deck.pop()!, deck.pop()!];
      const dealerCards = [deck.pop()!, deck.pop()!];
      const hand: ActiveHand = { bet, deck, playerCards, dealerCards, doubled: false };

      const now = new Date().toISOString();
      await ddb.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { userId: identity.userId },
          ConditionExpression: 'balance >= :bet AND attribute_not_exists(activeHand)',
          UpdateExpression:
            'SET balance = balance - :bet, activeHand = :hand, lastPlayedAt = :now REMOVE outOfCredits',
          ExpressionAttributeValues: { ':bet': bet, ':hand': hand, ':now': now },
        }),
      );

      const debited: SharedWalletRecord = {
        ...wallet,
        balance: wallet.balance - bet,
        activeHand: hand,
        lastPlayedAt: now,
      };

      const pEval = evaluateCards(playerCards);
      const dEval = evaluateCards(dealerCards);
      if (pEval.isBlackjack || dEval.isBlackjack) {
        const { updated, view } = await resolveAndPersist(debited, hand);
        return jsonResponse(200, formatProfile(updated, view));
      }

      return jsonResponse(200, formatProfile(debited));
    }

    if (routeKey === 'POST /blackjack/action') {
      const body = event.body ? (JSON.parse(event.body) as { action?: string }) : {};
      const action = body.action;

      if (action !== 'hit' && action !== 'stand' && action !== 'double') {
        return jsonResponse(400, { error: 'Action must be hit, stand, or double.' });
      }

      const wallet = await getOrCreateWallet(identity);
      if (!wallet.activeHand) {
        return jsonResponse(400, { error: 'No active hand in progress.', ...formatProfile(wallet) });
      }

      const hand: ActiveHand = {
        ...wallet.activeHand,
        deck: [...wallet.activeHand.deck],
        playerCards: [...wallet.activeHand.playerCards],
        dealerCards: [...wallet.activeHand.dealerCards],
      };

      if (action === 'stand') {
        const { updated, view } = await resolveAndPersist(wallet, hand);
        return jsonResponse(200, formatProfile(updated, view));
      }

      if (action === 'double') {
        if (hand.playerCards.length !== 2 || hand.doubled) {
          return jsonResponse(400, { error: 'Double down is only allowed on your first two cards.' });
        }
        if (wallet.balance < hand.bet) {
          return jsonResponse(400, { error: 'Not enough credits to double down.' });
        }

        const extraBet = hand.bet;
        hand.bet += extraBet;
        hand.doubled = true;
        hand.playerCards.push(hand.deck.pop()!);

        const { updated, view } = await resolveAndPersist(
          { ...wallet, balance: wallet.balance - extraBet },
          hand,
        );
        return jsonResponse(200, formatProfile(updated, view));
      }

      hand.playerCards.push(hand.deck.pop()!);
      if (evaluateCards(hand.playerCards).total >= 21) {
        const { updated, view } = await resolveAndPersist(wallet, hand);
        return jsonResponse(200, formatProfile(updated, view));
      }

      const now = new Date().toISOString();
      await ddb.send(
        new UpdateCommand({
          TableName: tableName,
          Key: { userId: identity.userId },
          UpdateExpression: 'SET activeHand = :hand, lastPlayedAt = :now',
          ExpressionAttributeValues: { ':hand': hand, ':now': now },
        }),
      );

      return jsonResponse(200, formatProfile({ ...wallet, activeHand: hand, lastPlayedAt: now }));
    }

    return jsonResponse(404, { error: `Unknown route: ${routeKey}` });
  } catch (err) {
    console.error('Blackjack API error:', err);
    return jsonResponse(500, { error: 'Internal server error processing Blackjack request.' });
  }
};
