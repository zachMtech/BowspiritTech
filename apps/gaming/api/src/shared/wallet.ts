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
  type FactoryState,
  type GameEarningsSource,
  type GuestCarryover,
  type LeaderboardEntry,
} from '@bowspirit/shared/gaming';
import type { JwtIdentity } from './http.js';

export const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export function getWalletTableName(): string {
  return process.env.TABLE_NAME || '';
}

export interface ExtraGameNetEntry {
  label: string;
  netCredits: number;
  plays?: number;
  detail?: string;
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
  /** Cumulative net credits won/lost at Bowspirit Blackjack */
  blackjackNet?: number;
  /** Number of 10-minute EventBridge 0-credit refills received */
  refillCount?: number;
  /** Extensible per-game P&L map for future games (Roulette, Baccarat, etc.) */
  gameNet?: Record<string, ExtraGameNetEntry>;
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
  const blackjackNet = hasGuestCarryover ? initialBalance - STARTING_CREDITS : 0;
  const now = new Date().toISOString();

  const fresh: SharedWalletRecord = {
    userId: identity.userId,
    email: identity.email,
    name: identity.name,
    balance: initialBalance,
    handsPlayed,
    handsWon,
    peakBalance,
    blackjackNet,
    refillCount: 0,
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

/**
 * Pure earnings-source aggregator for the unified Bowspirit Leaderboard.
 * Automatically surfaces Blackjack, Cabinet Factory, EventBridge refills,
 * and any future game writing into `gameNet[gameId]`.
 */
export function buildPlayerEarningsSources(record: Partial<SharedWalletRecord>): GameEarningsSource[] {
  const sources: GameEarningsSource[] = [];
  const balance = Number(record.balance ?? 0);
  const handsPlayed = Number(record.handsPlayed ?? 0);
  const handsWon = Number(record.handsWon ?? 0);
  const refillCount = Number(record.refillCount ?? 0);

  let factoryNet = 0;
  if (record.factory && typeof record.factory === 'object') {
    const f = record.factory;
    const currentRunNet = Number(f.totalRevenue ?? 0) - Number(f.totalExpenses ?? 0);
    const archivedNet = Number(f.priorRunsNet ?? 0);
    factoryNet = currentRunNet + archivedNet;
    const day = Number(f.day ?? 1);
    const shipped = Number(f.contractsCompleted ?? 0);
    const crewCount = Array.isArray(f.employees) ? f.employees.length : 1;
    sources.push({
      gameId: 'factory',
      label: 'Cabinet Factory',
      netCredits: factoryNet,
      detail: `Day ${day} · ${shipped} shipped · ${crewCount} crew`,
    });
  }

  let extraGamesNet = 0;
  if (record.gameNet && typeof record.gameNet === 'object') {
    for (const [gameId, entry] of Object.entries(record.gameNet)) {
      if (!entry || typeof entry !== 'object') continue;
      const net = Number(entry.netCredits ?? 0);
      extraGamesNet += net;
      sources.push({
        gameId,
        label: entry.label || gameId,
        netCredits: net,
        detail: entry.detail || 'Shared ledger',
      });
    }
  }

  if (handsPlayed > 0 || typeof record.blackjackNet === 'number') {
    const bjNet =
      typeof record.blackjackNet === 'number'
        ? record.blackjackNet
        : balance - STARTING_CREDITS - factoryNet - extraGamesNet - refillCount * STARTING_CREDITS;
    sources.push({
      gameId: 'blackjack',
      label: 'Bowspirit Blackjack',
      netCredits: bjNet,
      detail: `${handsWon}W / ${handsPlayed} hands`,
    });
  }

  if (refillCount > 0) {
    sources.push({
      gameId: 'refills',
      label: '10m Cron Refills',
      netCredits: refillCount * STARTING_CREDITS,
      detail: `${refillCount}× EventBridge refill`,
    });
  }

  // Sort by highest absolute impact so top money-makers appear first
  sources.sort((a, b) => Math.abs(b.netCredits) - Math.abs(a.netCredits));
  return sources;
}

export async function fetchUnifiedLeaderboard(limit = 10): Promise<LeaderboardEntry[]> {
  const scan = await ddb.send(
    new ScanCommand({
      TableName: getWalletTableName(),
      ProjectionExpression:
        '#n, balance, handsWon, handsPlayed, peakBalance, blackjackNet, refillCount, factory, gameNet',
      ExpressionAttributeNames: { '#n': 'name' },
    }),
  );

  return (scan.Items ?? [])
    .map((item) => {
      const rec = item as Partial<SharedWalletRecord>;
      const fullName = String(rec.name || 'Player').trim();
      const parts = fullName.split(/\s+/);
      const displayName = parts.length > 1 ? `${parts[0]} ${parts[1][0]}.` : parts[0];
      return {
        displayName,
        balance: Number(rec.balance ?? 0),
        handsWon: Number(rec.handsWon ?? 0),
        handsPlayed: Number(rec.handsPlayed ?? 0),
        peakBalance: Number(rec.peakBalance ?? 0),
        sources: buildPlayerEarningsSources(rec),
      };
    })
    .sort((a, b) => b.balance - a.balance || b.peakBalance - a.peakBalance)
    .slice(0, limit);
}
