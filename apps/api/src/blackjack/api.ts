import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand, PutCommand, ScanCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyResultV2 } from 'aws-lambda';
import {
  buildActiveHandView,
  buildResolvedHandView,
  createShuffledDeck,
  evaluateCards,
  MAX_BET,
  MIN_BET,
  resolveDealerAndPayout,
  STARTING_CREDITS,
  type ActiveHand,
  type HandView,
} from './engine.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.TABLE_NAME || '';

interface PlayerRecord {
  userId: string;
  email: string;
  name: string;
  balance: number;
  handsPlayed: number;
  handsWon: number;
  peakBalance: number;
  activeHand?: ActiveHand | null;
  outOfCredits?: 'YES';
  lastPlayedAt: string;
  lastRefillAt?: string;
}

function json(statusCode: number, body: unknown): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(body),
  };
}

function getIdentity(event: APIGatewayProxyEventV2WithJWTAuthorizer) {
  const claims = event.requestContext.authorizer?.jwt?.claims ?? {};
  const userId = String(claims.sub || '');
  const email = String(claims.email || '');
  const name = String(claims.name || email.split('@')[0] || 'Player');
  return { userId, email, name };
}

function formatProfileResponse(record: PlayerRecord, hand?: HandView | null) {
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

interface GuestCarryover {
  balance?: number;
  handsPlayed?: number;
  handsWon?: number;
  peakBalance?: number;
}

async function getOrCreatePlayer(
  userId: string,
  email: string,
  name: string,
  guestCarryover?: GuestCarryover,
): Promise<PlayerRecord> {
  const existing = await ddb.send(
    new GetCommand({
      TableName: TABLE_NAME,
      Key: { userId },
    }),
  );

  if (existing.Item) {
    return existing.Item as PlayerRecord;
  }

  // Carry over a brand-new player's guest trial balance & stats (clamped server-side for safety)
  const hasGuestCarryover =
    guestCarryover &&
    typeof guestCarryover.balance === 'number' &&
    Number.isFinite(guestCarryover.balance) &&
    typeof guestCarryover.handsPlayed === 'number' &&
    guestCarryover.handsPlayed > 0;

  const initialBalance = hasGuestCarryover
    ? Math.max(0, Math.min(Math.floor(guestCarryover.balance!), 2500))
    : STARTING_CREDITS;
  const handsPlayed = hasGuestCarryover
    ? Math.max(1, Math.min(Math.floor(guestCarryover.handsPlayed!), 25))
    : 0;
  const handsWon = hasGuestCarryover
    ? Math.max(0, Math.min(Math.floor(guestCarryover.handsWon ?? 0), handsPlayed))
    : 0;
  const peakBalance = hasGuestCarryover
    ? Math.max(initialBalance, Math.min(Math.floor(guestCarryover.peakBalance ?? initialBalance), 2500))
    : initialBalance;
  const now = new Date().toISOString();

  const fresh: PlayerRecord = {
    userId,
    email,
    name,
    balance: initialBalance,
    handsPlayed,
    handsWon,
    peakBalance,
    ...(initialBalance <= 0 ? { outOfCredits: 'YES' as const } : {}),
    lastPlayedAt: now,
  };

  try {
    await ddb.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: fresh,
        ConditionExpression: 'attribute_not_exists(userId)',
      }),
    );
    return fresh;
  } catch (err) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException') {
      const retry = await ddb.send(new GetCommand({ TableName: TABLE_NAME, Key: { userId } }));
      if (retry.Item) return retry.Item as PlayerRecord;
    }
    throw err;
  }
}

async function persistResolvedHand(
  record: PlayerRecord,
  hand: ActiveHand,
): Promise<{ updatedRecord: PlayerRecord; view: HandView }> {
  const resolution = resolveDealerAndPayout(hand);
  const newBalance = record.balance + resolution.payout;
  const won =
    resolution.outcome === 'blackjack' ||
    resolution.outcome === 'player_win' ||
    resolution.outcome === 'dealer_bust';
  const handsPlayed = record.handsPlayed + 1;
  const handsWon = record.handsWon + (won ? 1 : 0);
  const peakBalance = Math.max(record.peakBalance, newBalance);
  const now = new Date().toISOString();

  const setOutOfCredits = newBalance <= 0;

  await ddb.send(
    new UpdateCommand({
      TableName: TABLE_NAME,
      Key: { userId: record.userId },
      UpdateExpression: setOutOfCredits
        ? 'SET balance = :b, handsPlayed = :hp, handsWon = :hw, peakBalance = :pb, lastPlayedAt = :now, outOfCredits = :ooc REMOVE activeHand'
        : 'SET balance = :b, handsPlayed = :hp, handsWon = :hw, peakBalance = :pb, lastPlayedAt = :now REMOVE activeHand, outOfCredits',
      ExpressionAttributeValues: setOutOfCredits
        ? {
            ':b': newBalance,
            ':hp': handsPlayed,
            ':hw': handsWon,
            ':pb': peakBalance,
            ':now': now,
            ':ooc': 'YES',
          }
        : {
            ':b': newBalance,
            ':hp': handsPlayed,
            ':hw': handsWon,
            ':pb': peakBalance,
            ':now': now,
          },
    }),
  );

  const updatedRecord: PlayerRecord = {
    ...record,
    balance: newBalance,
    handsPlayed,
    handsWon,
    peakBalance,
    activeHand: null,
    outOfCredits: setOutOfCredits ? 'YES' : undefined,
    lastPlayedAt: now,
  };

  const view = buildResolvedHandView(
    hand,
    resolution.outcome,
    resolution.payout,
    resolution.message,
    resolution.finalDealerCards,
  );

  return { updatedRecord, view };
}

export const handler = async (
  event: APIGatewayProxyEventV2WithJWTAuthorizer,
): Promise<APIGatewayProxyResultV2> => {
  if (!TABLE_NAME) {
    return json(500, { error: 'TABLE_NAME not configured' });
  }

  const routeKey = event.routeKey || `${event.requestContext.http.method} ${event.rawPath}`;

  // Public leaderboard route (shows first name / initials & chip count only — no emails exposed)
  if (routeKey === 'GET /blackjack/leaderboard') {
    const scan = await ddb.send(
      new ScanCommand({
        TableName: TABLE_NAME,
        ProjectionExpression: '#n, balance, handsWon, handsPlayed, peakBalance',
        ExpressionAttributeNames: { '#n': 'name' },
      }),
    );

    const leaders = (scan.Items ?? [])
      .map((item) => {
        const fullName = String(item.name || 'Player').trim();
        const parts = fullName.split(/\s+/);
        const displayName = parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
        return {
          displayName,
          balance: Number(item.balance ?? 0),
          handsWon: Number(item.handsWon ?? 0),
          handsPlayed: Number(item.handsPlayed ?? 0),
          peakBalance: Number(item.peakBalance ?? 0),
        };
      })
      .sort((a, b) => b.balance - a.balance || b.handsWon - a.handsWon)
      .slice(0, 5);

    return json(200, { leaders });
  }

  const { userId, email, name } = getIdentity(event);
  if (!userId) {
    return json(401, { error: 'Unauthorized' });
  }

  try {
    if (routeKey === 'GET /blackjack/profile') {
      const qs = event.queryStringParameters ?? {};
      const guestCarryover: GuestCarryover | undefined =
        qs.guestBalance !== undefined && qs.guestHandsPlayed !== undefined
          ? {
              balance: Number(qs.guestBalance),
              handsPlayed: Number(qs.guestHandsPlayed),
              handsWon: qs.guestHandsWon !== undefined ? Number(qs.guestHandsWon) : 0,
              peakBalance: qs.guestPeakBalance !== undefined ? Number(qs.guestPeakBalance) : undefined,
            }
          : undefined;
      const player = await getOrCreatePlayer(userId, email, name, guestCarryover);
      return json(200, formatProfileResponse(player));
    }

    if (routeKey === 'POST /blackjack/deal') {
      const body = event.body ? (JSON.parse(event.body) as { bet?: number }) : {};
      const bet = Math.floor(Number(body.bet ?? 0));

      if (!Number.isFinite(bet) || bet < MIN_BET || bet > MAX_BET) {
        return json(400, { error: `Bet must be between ${MIN_BET} and ${MAX_BET} credits.` });
      }

      const player = await getOrCreatePlayer(userId, email, name);

      if (player.activeHand) {
        return json(409, {
          error: 'Finish your current hand before dealing a new one.',
          ...formatProfileResponse(player),
        });
      }

      if (player.balance < bet) {
        return json(400, {
          error:
            player.balance <= 0
              ? 'Out of credits! The AWS EventBridge cron refills broke accounts to 1,000 credits every 10 minutes.'
              : `Insufficient credits (balance: ${player.balance}).`,
          ...formatProfileResponse(player),
        });
      }

      const deck = createShuffledDeck();
      const playerCards = [deck.pop()!, deck.pop()!];
      const dealerCards = [deck.pop()!, deck.pop()!];

      const hand: ActiveHand = {
        bet,
        deck,
        playerCards,
        dealerCards,
        doubled: false,
      };

      const afterBetBalance = player.balance - bet;
      const now = new Date().toISOString();

      // Atomic conditional debit prevents concurrent double-spending
      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { userId },
          ConditionExpression: 'balance >= :bet AND attribute_not_exists(activeHand)',
          UpdateExpression: 'SET balance = balance - :bet, activeHand = :hand, lastPlayedAt = :now REMOVE outOfCredits',
          ExpressionAttributeValues: {
            ':bet': bet,
            ':hand': hand,
            ':now': now,
          },
        }),
      );

      const workingPlayer: PlayerRecord = {
        ...player,
        balance: afterBetBalance,
        activeHand: hand,
        lastPlayedAt: now,
      };

      // Auto-resolve immediate natural Blackjack (player or dealer)
      const pEval = evaluateCards(playerCards);
      const dEval = evaluateCards(dealerCards);
      if (pEval.isBlackjack || dEval.isBlackjack) {
        const { updatedRecord, view } = await persistResolvedHand(workingPlayer, hand);
        return json(200, formatProfileResponse(updatedRecord, view));
      }

      return json(200, formatProfileResponse(workingPlayer));
    }

    if (routeKey === 'POST /blackjack/action') {
      const body = event.body ? (JSON.parse(event.body) as { action?: string }) : {};
      const action = body.action;

      if (action !== 'hit' && action !== 'stand' && action !== 'double') {
        return json(400, { error: 'Action must be hit, stand, or double.' });
      }

      const player = await getOrCreatePlayer(userId, email, name);
      if (!player.activeHand) {
        return json(400, { error: 'No active hand in progress.', ...formatProfileResponse(player) });
      }

      const hand: ActiveHand = {
        ...player.activeHand,
        deck: [...player.activeHand.deck],
        playerCards: [...player.activeHand.playerCards],
        dealerCards: [...player.activeHand.dealerCards],
      };

      if (action === 'stand') {
        const { updatedRecord, view } = await persistResolvedHand(player, hand);
        return json(200, formatProfileResponse(updatedRecord, view));
      }

      if (action === 'double') {
        if (hand.playerCards.length !== 2 || hand.doubled) {
          return json(400, { error: 'Double down is only allowed on your first two cards.' });
        }
        if (player.balance < hand.bet) {
          return json(400, { error: 'Not enough credits to double down.' });
        }

        const extraBet = hand.bet;
        hand.bet += extraBet;
        hand.doubled = true;
        hand.playerCards.push(hand.deck.pop()!);

        const debitedPlayer: PlayerRecord = {
          ...player,
          balance: player.balance - extraBet,
        };
        const { updatedRecord, view } = await persistResolvedHand(debitedPlayer, hand);
        return json(200, formatProfileResponse(updatedRecord, view));
      }

      // Hit
      hand.playerCards.push(hand.deck.pop()!);
      const pEval = evaluateCards(hand.playerCards);

      if (pEval.total >= 21) {
        const { updatedRecord, view } = await persistResolvedHand(player, hand);
        return json(200, formatProfileResponse(updatedRecord, view));
      }

      const now = new Date().toISOString();
      await ddb.send(
        new UpdateCommand({
          TableName: TABLE_NAME,
          Key: { userId },
          UpdateExpression: 'SET activeHand = :hand, lastPlayedAt = :now',
          ExpressionAttributeValues: {
            ':hand': hand,
            ':now': now,
          },
        }),
      );

      const updated: PlayerRecord = {
        ...player,
        activeHand: hand,
        lastPlayedAt: now,
      };
      return json(200, formatProfileResponse(updated));
    }

    return json(404, { error: `Unknown route: ${routeKey}` });
  } catch (err) {
    console.error('Blackjack API error:', err);
    return json(500, { error: 'Internal server error processing Blackjack request.' });
  }
};
