import { Suspense, useCallback, useState } from 'react';
import { Factory, Gamepad2, Sparkles } from 'lucide-react';
import { UnifiedLeaderboard } from './components/UnifiedLeaderboard.js';
import { GAME_REGISTRY } from './registry.js';
import type { GamingSession } from './types.js';
import './styles/gaming.css';

interface GamingHubProps {
  session: GamingSession;
  defaultGameId?: string;
}

export function GamingHub({ session, defaultGameId = 'factory' }: GamingHubProps) {
  const [activeId, setActiveId] = useState<string>(defaultGameId);
  const [leaderboardKey, setLeaderboardKey] = useState(0);
  const activeEntry = GAME_REGISTRY.find((g) => g.id === activeId) ?? GAME_REGISTRY[0];
  const ActiveComponent = activeEntry.component;

  const handleWalletChanged = useCallback(() => {
    setLeaderboardKey((k) => k + 1);
  }, []);

  return (
    <section className="section" style={{ paddingTop: 42 }}>
      <div className="container">
        <div className="section-header" style={{ marginBottom: 24 }}>
          <span className="eyebrow mono">
            <Gamepad2 size={15} />
            Bowspirit Gaming Hub · Shared AWS Bankroll
          </span>
          <h1 className="section-title" style={{ fontSize: 'clamp(1.9rem, 3.2vw, 2.5rem)' }}>
            Play on the Same Live AWS Ledger
          </h1>
          <p className="section-subtitle">
            Every game in this platform shares one persisted <strong>DynamoDB credit balance</strong> protected by
            Cognito JWT auth—win credits at the Blackjack table, invest them into your Cabinet Factory, or gamble your
            factory profits right back. Bust to zero and an EventBridge cron refills you to 1,000 credits every 10
            minutes.
          </p>
        </div>

        <div className="filter-bar" role="tablist" aria-label="Select a game">
          {GAME_REGISTRY.map((game) => (
            <button
              key={game.id}
              type="button"
              role="tab"
              aria-selected={activeEntry.id === game.id}
              className={`filter-pill mono ${activeEntry.id === game.id ? 'active' : ''}`}
              onClick={() => setActiveId(game.id)}
            >
              {game.id === 'factory' ? (
                <Factory size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              ) : (
                <Sparkles size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              )}
              {game.shortName}
            </button>
          ))}
        </div>

        <Suspense
          fallback={
            <div className="card mono" style={{ color: 'var(--text-muted)' }}>
              Loading {activeEntry.name}…
            </div>
          }
        >
          <ActiveComponent
            session={session}
            onSelectGame={setActiveId}
            onWalletChanged={handleWalletChanged}
            hideLeaderboard
          />
        </Suspense>

        <div style={{ marginTop: 22 }}>
          <UnifiedLeaderboard apiBaseUrl={session.apiBaseUrl} refreshKey={leaderboardKey} />
        </div>
      </div>
    </section>
  );
}
