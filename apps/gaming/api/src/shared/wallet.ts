import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  STARTING_CREDITS,
  type ActiveHand,
  type FactoryLeaderboardEntry,
  type FactoryState,
  type GuestCarryover,
  type LeaderboardEntry,
} from '@bowspirit/shared/gaming';
import type { JwtIdentity } from './http.js';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export function getWalletTableName(): string {
  return process.env.TABLE_NAME || '';
}

/**
 * Unified DynamoDB player record shared across all Bowspirit games
 * (Blackjack, Cabinet Factory, and future games like Roulette / Baccarat).
 */
export interface SharedWalletRecord {
  userId: string;
  email: string;
  name: string;
  balance: number;
  handsPlayed: number;
  handsWon: number;
  peakBalance: number;
  activeHand?: ActiveHand | null;
  factory?: FactoryState;
  outOfCredits?: 'YES';
  lastPlayedAt: string;
  lastRefillAt?: string;
}

export async function getOrCreateWallet(
  identity: JwtIdentity,
  guestCarryover?: GuestCarryover,
): Promise<SharedWalletRecord> {
  const tableName = getWalletTableName();
  const existing = await ddb.send(
    new GetCommand({
      TableName: tableName,
      Key: { userId: identity.userId },
    }),
  );

  if (existing.Item) {
    return existing.Item as SharedWalletRecord;
  }

  // Carry over a brand-new player's guest trial balance & stats (clamped server-side)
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

  const fresh: SharedWalletRecord = {
    userId: identity.userId,
    email: identity.email,
    name: identity.name,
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
        TableName: tableName,
        Item: fresh,
        ConditionExpression: 'attribute_not_exists(userId)',
      }),
    );
    return fresh;
  } catch (err) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'ConditionalCheckFailedException') {
      const retry = await ddb.send(
        new GetCommand({ TableName: tableName, Key: { userId: identity.userId } }),
      );
      if (retry.Item) return retry.Item as SharedWalletRecord;
    }
    throw err;
  }
}

/**
 * Atomic balance settlement helper usable by any future stateless game (Roulette, Baccarat, etc.).
 * Automatically updates peakBalance and toggles the sparse OutOfCreditsIndex flag when balance hits 0.
 */
export async function settleWalletDelta(
  record: SharedWalletRecord,
  newBalance: number,
  extraSets?: Record<string, unknown>,
  extraRemovals: string[] = [],
): Promise<SharedWalletRecord> {
  const tableName = getWalletTableName();
  const safeBalance = Math.max(0, Math.floor(newBalance));
  const peakBalance = Math.max(record.peakBalance ?? STARTING_CREDITS, safeBalance);
  const now = new Date().toISOString();
  const isBroke = safeBalance <= 0;

  const setParts: string[] = ['balance = :b', 'peakBalance = :pb', 'lastPlayedAt = :now'];
  const values: Record<string, unknown> = {
    ':b': safeBalance,
    ':pb': peakBalance,
    ':now': now,
  };
  const removeParts = [...extraRemovals];

  if (isBroke) {
    setParts.push('outOfCredits = :ooc');
    values[':ooc'] = 'YES';
  } else {
    removeParts.push('outOfCredits');
  }

  if (extraSets) {
    let idx = 0;
    for (const [key, val] of Object.entries(extraSets)) {
      const placeholder = `:ext${idx++}`;
      setParts.push(`${key} = ${placeholder}`);
      values[placeholder] = val;
    }
  }

  const updateExpression =
    removeParts.length > 0
      ? `SET ${setParts.join(', ')} REMOVE ${removeParts.join(', ')}`
      : `SET ${setParts.join(', ')}`;

  await ddb.send(
    new UpdateCommand({
      TableName: tableName,
      Key: { userId: record.userId },
      UpdateExpression: updateExpression,
      ExpressionAttributeValues: values,
    }),
  );

  const next: SharedWalletRecord = {
    ...record,
    ...(extraSets as Partial<SharedWalletRecord>),
    balance: safeBalance,
    peakBalance,
    lastPlayedAt: now,
    outOfCredits: isBroke ? 'YES' : undefined,
  };
  for (const r of extraRemovals) {
    if (r === 'activeHand') next.activeHand = null;
  }
  return next;
}

export async function fetchChipLeaderboard(limit = 5): Promise<LeaderboardEntry[]> {
  const scan = await ddb.send(
    new ScanCommand({
      TableName: getWalletTableName(),
      ProjectionExpression: '#n, balance, handsWon, handsPlayed, peakBalance',
      ExpressionAttributeNames: { '#n': 'name' },
    }),
  );

  return (scan.Items ?? [])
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
    .slice(0, limit);
}

export async function fetchFactoryLeaderboard(limit = 5): Promise<FactoryLeaderboardEntry[]> {
  const scan = await ddb.send(
    new ScanCommand({
      TableName: getWalletTableName(),
      ProjectionExpression: '#n, factory',
      ExpressionAttributeNames: { '#n': 'name' },
    }),
  );

  return (scan.Items ?? [])
    .filter((item) => item.factory && typeof item.factory === 'object')
    .map((item) => {
      const fullName = String(item.name || 'Plant Manager').trim();
      const parts = fullName.split(/\s+/);
      const displayName = parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
      const f = item.factory as Partial<FactoryState>;
      const totalRevenue = Number(f.totalRevenue ?? 0);
      const totalExpenses = Number(f.totalExpenses ?? 0);
      return {
        displayName,
        netProfit: totalRevenue - totalExpenses,
        contractsCompleted: Number(f.contractsCompleted ?? 0),
        day: Number(f.day ?? 1),
        crewCount: Array.isArray(f.employees) ? f.employees.length : 1,
      };
    })
    .sort((a, b) => b.netProfit - a.netProfit || b.contractsCompleted - a.contractsCompleted)
    .slice(0, limit);
}
