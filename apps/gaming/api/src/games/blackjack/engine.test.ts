import type { ActiveHand, Card } from '@bowspirit/shared/gaming';
import { describe, expect, it } from 'vitest';
import {
  buildActiveHandView,
  buildResolvedHandView,
  createShuffledDeck,
  evaluateCards,
  resolveDealerAndPayout,
} from './engine.js';

function c(rank: Card['rank'], suit: Card['suit'] = 'S'): Card {
  return { rank, suit };
}

function makeHand(overrides: Partial<ActiveHand>): ActiveHand {
  return {
    bet: 100,
    doubled: false,
    playerCards: [c('10'), c('8')],
    dealerCards: [c('9', 'H'), c('8', 'D')],
    deck: [c('2', 'C'), c('3', 'C'), c('4', 'C')],
    ...overrides,
  };
}

describe('Blackjack engine', () => {
  describe('createShuffledDeck', () => {
    it('creates a complete 52-card standard deck with no duplicates', () => {
      const deck = createShuffledDeck();
      expect(deck).toHaveLength(52);
      const unique = new Set(deck.map((card) => `${card.rank}-${card.suit}`));
      expect(unique.size).toBe(52);
    });
  });

  describe('evaluateCards', () => {
    it('scores a natural 2-card Ace + 10-value hand as Blackjack', () => {
      expect(evaluateCards([c('A'), c('K')])).toEqual({
        total: 21,
        soft: true,
        isBlackjack: true,
      });
    });

    it('scores a 3-card 21 as non-Blackjack', () => {
      expect(evaluateCards([c('7'), c('7'), c('7')])).toEqual({
        total: 21,
        soft: false,
        isBlackjack: false,
      });
    });

    it('converts soft Aces from 11 to 1 to avoid busting', () => {
      expect(evaluateCards([c('A'), c('9'), c('5')])).toEqual({
        total: 15,
        soft: false,
        isBlackjack: false,
      });
      expect(evaluateCards([c('A', 'S'), c('A', 'H'), c('9', 'D')])).toEqual({
        total: 21,
        soft: true,
        isBlackjack: false,
      });
    });
  });

  describe('resolveDealerAndPayout', () => {
    it('pays 3:2 on natural player Blackjack when dealer does not have Blackjack', () => {
      const hand = makeHand({
        bet: 100,
        playerCards: [c('A'), c('Q')],
        dealerCards: [c('10', 'H'), c('9', 'D')],
      });
      const result = resolveDealerAndPayout(hand);
      expect(result.outcome).toBe('blackjack');
      expect(result.payout).toBe(250);
    });

    it('pushes when both player and dealer have natural Blackjack', () => {
      const hand = makeHand({
        bet: 100,
        playerCards: [c('A'), c('J')],
        dealerCards: [c('K', 'H'), c('A', 'D')],
      });
      const result = resolveDealerAndPayout(hand);
      expect(result.outcome).toBe('push');
      expect(result.payout).toBe(100);
    });

    it('returns 0 payout immediately when player busts without drawing dealer cards', () => {
      const hand = makeHand({
        bet: 50,
        playerCards: [c('10'), c('8'), c('5')],
        dealerCards: [c('6', 'H'), c('5', 'D')],
        deck: [c('10', 'C')],
      });
      const result = resolveDealerAndPayout(hand);
      expect(result.outcome).toBe('player_bust');
      expect(result.payout).toBe(0);
      expect(result.finalDealerCards).toHaveLength(2);
    });

    it('forces dealer to hit until reaching 17 and pays 2x on dealer bust', () => {
      const hand = makeHand({
        bet: 100,
        playerCards: [c('10'), c('8')],
        dealerCards: [c('10', 'H'), c('6', 'D')],
        deck: [c('9', 'C')], // popped from end -> dealer gets 25 (bust)
      });
      const result = resolveDealerAndPayout(hand);
      expect(result.outcome).toBe('dealer_bust');
      expect(result.payout).toBe(200);
      expect(result.finalDealerCards).toHaveLength(3);
    });

    it('has dealer stand on 17 and settles player win, dealer win, and push correctly', () => {
      const win = resolveDealerAndPayout(
        makeHand({
          bet: 100,
          playerCards: [c('10'), c('9')],
          dealerCards: [c('10', 'H'), c('7', 'D')],
        }),
      );
      expect(win.outcome).toBe('player_win');
      expect(win.payout).toBe(200);

      const loss = resolveDealerAndPayout(
        makeHand({
          bet: 100,
          playerCards: [c('10'), c('7')],
          dealerCards: [c('10', 'H'), c('9', 'D')],
        }),
      );
      expect(loss.outcome).toBe('dealer_win');
      expect(loss.payout).toBe(0);

      const push = resolveDealerAndPayout(
        makeHand({
          bet: 100,
          playerCards: [c('10'), c('8')],
          dealerCards: [c('9', 'H'), c('9', 'D')],
        }),
      );
      expect(push.outcome).toBe('push');
      expect(push.payout).toBe(100);
    });
  });

  describe('hand view builders', () => {
    it('hides the dealer hole card during active play and gates double-down on balance', () => {
      const hand = makeHand({ bet: 100, playerCards: [c('5'), c('6')] });

      const canDoubleView = buildActiveHandView(hand, 100);
      expect(canDoubleView.dealerCards[1]).toEqual({ hidden: true });
      expect(canDoubleView.canDouble).toBe(true);

      const lowBalanceView = buildActiveHandView(hand, 50);
      expect(lowBalanceView.canDouble).toBe(false);
    });

    it('computes netChange accurately in resolved view', () => {
      const hand = makeHand({ bet: 100, playerCards: [c('A'), c('K')] });
      const view = buildResolvedHandView(hand, 'blackjack', 250, 'Blackjack!', [c('10'), c('8')]);
      expect(view.netChange).toBe(150);
      expect(view.canDouble).toBe(false);
    });
  });
});
