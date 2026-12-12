import type { Card } from '@bowspirit/shared/gaming';
import { describe, expect, it } from 'vitest';
import { baccaratHandTotal, playBaccaratRound, shouldBankerDrawThird } from './engine.js';

function c(rank: Card['rank'], suit: Card['suit'] = 'S'): Card {
  return { rank, suit };
}

describe('Punto Banco Baccarat engine', () => {
  it('computes modulo-10 hand totals with 10/J/Q/K = 0 and A = 1', () => {
    expect(baccaratHandTotal([c('K'), c('9')])).toBe(9);
    expect(baccaratHandTotal([c('7'), c('8')])).toBe(5);
    expect(baccaratHandTotal([c('A'), c('10'), c('Q')])).toBe(1);
  });

  it('stands immediately on Natural 8 or 9 without drawing 3rd cards', () => {
    // P1=9, B1=2, P2=K -> Player 9 (Natural), B2=3 -> Banker 5
    const round = playBaccaratRound('player', 100, [c('9'), c('2'), c('K'), c('3'), c('4'), c('4')]);
    expect(round.natural).toBe(true);
    expect(round.playerCards).toHaveLength(2);
    expect(round.bankerCards).toHaveLength(2);
    expect(round.winner).toBe('player');
    expect(round.payout).toBe(200);
    expect(round.netChange).toBe(100);
  });

  it('applies standard 5% Banker commission (0.95:1) on winning Banker bets', () => {
    // P1=2, B1=4, P2=5 -> Player 7 (stands), B2=4 -> Banker 8 (Natural)
    const round = playBaccaratRound('banker', 100, [c('2'), c('4'), c('5'), c('4')]);
    expect(round.winner).toBe('banker');
    expect(round.payout).toBe(195);
    expect(round.netChange).toBe(95);
  });

  it('pushes Player/Banker bets on Tie and pays 8:1 (9x return) on Tie bets', () => {
    const cards = [c('4'), c('K'), c('4'), c('8')]; // Both Natural 8
    const playerTie = playBaccaratRound('player', 100, cards);
    expect(playerTie.winner).toBe('tie');
    expect(playerTie.payout).toBe(100);
    expect(playerTie.netChange).toBe(0);

    const tieWin = playBaccaratRound('tie', 100, cards);
    expect(tieWin.payout).toBe(900);
    expect(tieWin.netChange).toBe(800);
  });

  it('follows authentic casino Banker 3rd-card drawing tableau', () => {
    expect(shouldBankerDrawThird(3, 8)).toBe(false);
    expect(shouldBankerDrawThird(3, 7)).toBe(true);
    expect(shouldBankerDrawThird(4, 2)).toBe(true);
    expect(shouldBankerDrawThird(4, 8)).toBe(false);
    expect(shouldBankerDrawThird(6, 6)).toBe(true);
    expect(shouldBankerDrawThird(6, 5)).toBe(false);
    expect(shouldBankerDrawThird(5, null)).toBe(true);
    expect(shouldBankerDrawThird(6, null)).toBe(false);

    // Player gets 2+3=5 -> draws 8 (total 3). Banker has 1+2=3 -> stands vs Player 3rd card 8!
    const round = playBaccaratRound('tie', 50, [c('2'), c('A'), c('3'), c('2'), c('8'), c('5')]);
    expect(round.playerCards).toHaveLength(3);
    expect(round.bankerCards).toHaveLength(2);
    expect(round.playerTotal).toBe(3);
    expect(round.bankerTotal).toBe(3);
    expect(round.winner).toBe('tie');
  });
});
