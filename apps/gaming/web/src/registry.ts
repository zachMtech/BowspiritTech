import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { GameModuleProps } from './types.js';

export interface GameRegistryEntry {
  id: string;
  name: string;
  shortName: string;
  category: 'Strategy / ERP' | 'Casino' | 'Arcade';
  statusBadge: string;
  statusTone: 'green' | 'amber' | 'cyan' | 'violet';
  tagline: string;
  highlights: string[];
  accentHex: string;
  component: LazyExoticComponent<ComponentType<GameModuleProps>>;
}

/**
 * Config-driven game registry.
 * Adding a new game is a single entry here, and Vite automatically code-splits
 * each game into its own lazy chunk.
 */
export const GAME_REGISTRY: GameRegistryEntry[] = [
  {
    id: 'factory',
    name: 'Cabinet Factory',
    shortName: 'Cabinet Factory (In Testing)',
    category: 'Strategy / ERP',
    statusBadge: 'In Testing · Beta',
    statusTone: 'amber',
    tagline:
      'Turn-based supply chain & manufacturing sim: buy American & Vietnamese lumber, manage crew payroll, survive market shocks, and ship retail SLAs.',
    highlights: ['3 lumber tiers & lead times', 'Crew payroll & CapEx upgrades', 'Daily market events'],
    accentHex: '#38bdf8',
    component: lazy(() =>
      import('./games/factory/CabinetFactoryGame.js').then((m) => ({
        default: m.CabinetFactoryGame,
      })),
    ),
  },
  {
    id: 'blackjack',
    name: 'Bowspirit Blackjack',
    shortName: 'Blackjack',
    category: 'Casino',
    statusBadge: 'Live · Free Trial',
    statusTone: 'green',
    tagline:
      'Classic 3:2 Blackjack with server-side crypto.randomInt shuffles, hidden hole card, Double Down, and guest balance carryover.',
    highlights: ['Blackjack pays 3:2', 'Dealer stands on all 17s', 'Play 1 free hand as guest'],
    accentHex: '#f59e0b',
    component: lazy(() =>
      import('./games/blackjack/BlackjackTable.js').then((m) => ({
        default: m.BlackjackTable,
      })),
    ),
  },
  {
    id: 'roulette',
    name: 'European Roulette',
    shortName: 'Roulette',
    category: 'Casino',
    statusBadge: 'New · Single-Zero',
    statusTone: 'cyan',
    tagline:
      'Authentic 37-pocket European wheel with animated SVG spin, multi-spot chip stacking across Red/Black, Dozens (2:1), and Straight-Up (35:1).',
    highlights: ['Single-zero 2.7% house edge', 'Multi-bet board up to 2,500 cr', '35:1 Straight-Up payouts'],
    accentHex: '#f43f5e',
    component: lazy(() =>
      import('./games/roulette/RouletteTable.js').then((m) => ({
        default: m.RouletteTable,
      })),
    ),
  },
  {
    id: 'baccarat',
    name: 'Punto Banco Baccarat',
    shortName: 'Baccarat',
    category: 'Casino',
    statusBadge: 'New · High Roller',
    statusTone: 'violet',
    tagline:
      '6-deck casino Baccarat with authentic 3rd-card Player & Banker tableau rules, Natural 8/9 detection, and a live shoe bead-plate roadmap.',
    highlights: ['Player 1:1 · Banker 0.95:1', 'Tie pays 8:1 (Push on P/B)', 'Authentic 3rd-card rules'],
    accentHex: '#a78bfa',
    component: lazy(() =>
      import('./games/baccarat/BaccaratTable.js').then((m) => ({
        default: m.BaccaratTable,
      })),
    ),
  },
];
