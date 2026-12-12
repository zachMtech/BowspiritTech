import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameModuleProps } from './types.js';

export interface GameRegistryEntry {
  id: string;
  name: string;
  shortName: string;
  category: 'Strategy / ERP' | 'Casino' | 'Arcade';
  tagline: string;
  component: LazyExoticComponent<ComponentType<GameModuleProps>>;
}

/**
 * Config-driven game registry.
 * Adding a new game (e.g. Roulette, Baccarat, Flappy Bird) is a single entry here,
 * and Vite automatically code-splits each game into its own lazy chunk.
 */
export const GAME_REGISTRY: GameRegistryEntry[] = [
  {
    id: 'factory',
    name: 'Cabinet Factory',
    shortName: 'Cabinet Factory (ERP / Supply Chain)',
    category: 'Strategy / ERP',
    tagline: 'Turn-based purchasing, inventory, production & retail SLA fulfillment.',
    component: lazy(() =>
      import('./games/factory/CabinetFactoryGame.js').then((m) => ({
        default: m.CabinetFactoryGame,
      })),
    ),
  },
  {
    id: 'blackjack',
    name: 'Bowspirit Blackjack',
    shortName: 'Bowspirit Blackjack',
    category: 'Casino',
    tagline: 'Server-shuffled 3:2 Blackjack sharing your live DynamoDB bankroll.',
    component: lazy(() =>
      import('./games/blackjack/BlackjackTable.js').then((m) => ({
        default: m.BlackjackTable,
      })),
    ),
  },
];
