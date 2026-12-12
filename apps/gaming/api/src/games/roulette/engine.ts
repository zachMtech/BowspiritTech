import { randomInt } from 'node:crypto';
import type {
  RouletteBet,
  RouletteBetOutcome,
  RouletteBetType,
  RouletteColor,
} from '@bowspirit/shared/gaming';

export const MIN_ROULETTE_BET = 25;
export const MAX_ROULETTE_TOTAL_WAGER = 2500;
export const MAX_BETS_PER_SPIN = 12;

export const EUROPEAN_WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14,
  31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
] as const;

export const RED_NUMBERS = new Set<number>([
  1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36,
]);

const VALID_BET_TYPES = new Set<RouletteBetType>([
  'red',
  'black',
  'even',
  'odd',
  'low',
  'high',
  'dozen1',
  'dozen2',
  'dozen3',
  'straight',
]);

export function getRouletteColor(num: number): RouletteColor {
  if (num === 0) return 'green';
  return RED_NUMBERS.has(num) ? 'red' : 'black';
}

export function spinEuropeanWheel(): number {
  return randomInt(0, 37);
}

export function describeRouletteBet(bet: RouletteBet): string {
  switch (bet.type) {
    case 'red':
      return 'Red (1:1)';
    case 'black':
      return 'Black (1:1)';
    case 'even':
      return 'Even (1:1)';
    case 'odd':
      return 'Odd (1:1)';
    case 'low':
      return '1–18 Low (1:1)';
    case 'high':
      return '19–36 High (1:1)';
    case 'dozen1':
      return '1st 12 (2:1)';
    case 'dozen2':
      return '2nd 12 (2:1)';
    case 'dozen3':
      return '3rd 12 (2:1)';
    case 'straight':
      return `Straight #${bet.number} (35:1)`;
  }
}

export function validateRouletteBets(
  rawBets: unknown,
): { ok: true; bets: RouletteBet[]; totalWager: number } | { ok: false; error: string } {
  if (!Array.isArray(rawBets) || rawBets.length === 0) {
    return { ok: false, error: 'Place at least one bet on the roulette board before spinning.' };
  }
  if (rawBets.length > MAX_BETS_PER_SPIN) {
    return { ok: false, error: `Maximum ${MAX_BETS_PER_SPIN} distinct bets allowed per spin.` };
  }

  const bets: RouletteBet[] = [];
  let totalWager = 0;

  for (const item of rawBets) {
    if (!item || typeof item !== 'object') {
      return { ok: false, error: 'Invalid bet payload.' };
    }
    const candidate = item as { type?: unknown; number?: unknown; amount?: unknown };
    const type = String(candidate.type ?? '') as RouletteBetType;
    if (!VALID_BET_TYPES.has(type)) {
      return { ok: false, error: `Unsupported roulette bet type: ${String(candidate.type)}` };
    }

    const amount = Math.floor(Number(candidate.amount ?? 0));
    if (!Number.isFinite(amount) || amount < MIN_ROULETTE_BET) {
      return { ok: false, error: `Each bet must be at least ${MIN_ROULETTE_BET} credits.` };
    }

    if (type === 'straight') {
      const num = Math.floor(Number(candidate.number));
      if (!Number.isFinite(num) || num < 0 || num > 36) {
        return { ok: false, error: 'Straight-up bets must target a pocket between 0 and 36.' };
      }
      bets.push({ type, number: num, amount });
    } else {
      bets.push({ type, amount });
    }

    totalWager += amount;
  }

  if (totalWager > MAX_ROULETTE_TOTAL_WAGER) {
    return {
      ok: false,
      error: `Total spin wager cannot exceed ${MAX_ROULETTE_TOTAL_WAGER.toLocaleString()} credits.`,
    };
  }

  return { ok: true, bets, totalWager };
}

export function evaluateRouletteSpin(
  bets: RouletteBet[],
  winningNumber: number,
): {
  winningNumber: number;
  winningColor: RouletteColor;
  totalWager: number;
  totalPayout: number;
  netChange: number;
  betResults: RouletteBetOutcome[];
  message: string;
} {
  const winningColor = getRouletteColor(winningNumber);
  let totalWager = 0;
  let totalPayout = 0;
  const betResults: RouletteBetOutcome[] = [];

  for (const bet of bets) {
    totalWager += bet.amount;
    let multiplier = 0;

    switch (bet.type) {
      case 'red':
        if (winningColor === 'red') multiplier = 2;
        break;
      case 'black':
        if (winningColor === 'black') multiplier = 2;
        break;
      case 'even':
        if (winningNumber !== 0 && winningNumber % 2 === 0) multiplier = 2;
        break;
      case 'odd':
        if (winningNumber !== 0 && winningNumber % 2 === 1) multiplier = 2;
        break;
      case 'low':
        if (winningNumber >= 1 && winningNumber <= 18) multiplier = 2;
        break;
      case 'high':
        if (winningNumber >= 19 && winningNumber <= 36) multiplier = 2;
        break;
      case 'dozen1':
        if (winningNumber >= 1 && winningNumber <= 12) multiplier = 3;
        break;
      case 'dozen2':
        if (winningNumber >= 13 && winningNumber <= 24) multiplier = 3;
        break;
      case 'dozen3':
        if (winningNumber >= 25 && winningNumber <= 36) multiplier = 3;
        break;
      case 'straight':
        if (bet.number === winningNumber) multiplier = 36;
        break;
    }

    const payout = bet.amount * multiplier;
    totalPayout += payout;
    betResults.push({
      bet,
      won: payout > 0,
      payout,
      label: describeRouletteBet(bet),
    });
  }

  const netChange = totalPayout - totalWager;
  const colorLabel = winningColor.toUpperCase();
  const message =
    netChange > 0
      ? `Ball landed on ${winningNumber} ${colorLabel}! You won +${netChange.toLocaleString()} credits.`
      : netChange === 0
        ? `Ball landed on ${winningNumber} ${colorLabel} — broke even (0 net).`
        : `Ball landed on ${winningNumber} ${colorLabel}. Better luck next spin!`;

  return {
    winningNumber,
    winningColor,
    totalWager,
    totalPayout,
    netChange,
    betResults,
    message,
  };
}
