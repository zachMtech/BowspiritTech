import { describe, expect, it } from 'vitest';
import { createInitialFactoryState } from '../games/factory/engine.js';
import { buildPlayerEarningsSources } from './wallet.js';

describe('Unified Leaderboard Earnings Breakdown (buildPlayerEarningsSources)', () => {
  it('aggregates Blackjack, Cabinet Factory, EventBridge refills, and extensible future games', () => {
    const factory = createInitialFactoryState();
    factory.day = 5;
    factory.contractsCompleted = 4;
    factory.totalRevenue = 2400;
    factory.totalExpenses = 1100;

    const sources = buildPlayerEarningsSources({
      balance: 3650,
      handsPlayed: 12,
      handsWon: 8,
      blackjackNet: 450,
      refillCount: 1,
      factory,
      gameNet: {
        roulette: { label: 'Bowspirit Roulette', netCredits: -100, detail: '5 spins' },
      },
    });

    expect(sources).toHaveLength(4);
    // Sorted by absolute credit impact
    expect(sources[0]).toMatchObject({
      gameId: 'factory',
      label: 'Cabinet Factory',
      netCredits: 1300,
    });
    expect(sources[1]).toMatchObject({
      gameId: 'refills',
      netCredits: 1000,
    });
    expect(sources[2]).toMatchObject({
      gameId: 'blackjack',
      label: 'Bowspirit Blackjack',
      netCredits: 450,
      detail: '8W / 12 hands',
    });
    expect(sources[3]).toMatchObject({
      gameId: 'roulette',
      label: 'Bowspirit Roulette',
      netCredits: -100,
    });
  });

  it('derives fallback Blackjack net cleanly for legacy players without blackjackNet persisted', () => {
    const sources = buildPlayerEarningsSources({
      balance: 1450,
      handsPlayed: 5,
      handsWon: 3,
    });

    expect(sources).toHaveLength(1);
    expect(sources[0]).toMatchObject({
      gameId: 'blackjack',
      netCredits: 450,
      detail: '3W / 5 hands',
    });
  });
});
