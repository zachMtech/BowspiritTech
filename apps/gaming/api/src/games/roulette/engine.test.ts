import { describe, expect, it } from 'vitest';
import {
  EUROPEAN_WHEEL_ORDER,
  evaluateRouletteSpin,
  getRouletteColor,
  RED_NUMBERS,
  validateRouletteBets,
} from './engine.js';

describe('European Roulette engine', () => {
  it('defines a complete 37-pocket European wheel with 18 red, 18 black, and 1 green (0)', () => {
    expect(EUROPEAN_WHEEL_ORDER).toHaveLength(37);
    expect(new Set(EUROPEAN_WHEEL_ORDER).size).toBe(37);
    expect(RED_NUMBERS.size).toBe(18);
    expect(getRouletteColor(0)).toBe('green');
    expect(getRouletteColor(17)).toBe('black');
    expect(getRouletteColor(32)).toBe('red');
  });

  it('pays 35:1 (36x return) on winning straight-up bets and settles outside bets accurately', () => {
    const result = evaluateRouletteSpin(
      [
        { type: 'straight', number: 17, amount: 25 },
        { type: 'black', amount: 100 },
        { type: 'odd', amount: 50 },
        { type: 'dozen2', amount: 50 },
        { type: 'red', amount: 100 }, // loses
      ],
      17, // 17 is black, odd, 2nd dozen
    );

    expect(result.winningColor).toBe('black');
    expect(result.totalWager).toBe(325);
    // 25*36 (900) + 100*2 (200) + 50*2 (100) + 50*3 (150) + 0 = 1350
    expect(result.totalPayout).toBe(1350);
    expect(result.netChange).toBe(1025);
  });

  it('loses all outside bets on green 0 while paying a straight-up 0 bet', () => {
    const result = evaluateRouletteSpin(
      [
        { type: 'even', amount: 100 },
        { type: 'low', amount: 100 },
        { type: 'red', amount: 100 },
        { type: 'dozen1', amount: 100 },
        { type: 'straight', number: 0, amount: 25 },
      ],
      0,
    );

    expect(result.winningColor).toBe('green');
    expect(result.totalWager).toBe(425);
    expect(result.totalPayout).toBe(25 * 36);
    expect(result.betResults.filter((r) => r.won)).toHaveLength(1);
  });

  it('validates minimum bet, straight number range, and total wager limits', () => {
    expect(validateRouletteBets([]).ok).toBe(false);
    expect(validateRouletteBets([{ type: 'red', amount: 10 }]).ok).toBe(false);
    expect(validateRouletteBets([{ type: 'straight', number: 37, amount: 25 }]).ok).toBe(false);
    expect(validateRouletteBets([{ type: 'red', amount: 3000 }]).ok).toBe(false);

    const valid = validateRouletteBets([
      { type: 'red', amount: 100 },
      { type: 'straight', number: 0, amount: 25 },
    ]);
    expect(valid.ok).toBe(true);
    if (valid.ok) expect(valid.totalWager).toBe(125);
  });
});
