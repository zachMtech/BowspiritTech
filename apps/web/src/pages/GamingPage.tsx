import { useState } from 'react';
import { Factory, Gamepad2, Sparkles } from 'lucide-react';
import { BlackjackTable } from '../components/BlackjackTable';
import { CabinetFactoryGame } from '../components/CabinetFactoryGame';

interface GamingPageProps {
  onOpenAuth: (step: 'email' | 'signup' | 'signin') => void;
}

type ActiveGame = 'factory' | 'blackjack';

export function GamingPage({ onOpenAuth }: GamingPageProps) {
  const [activeGame, setActiveGame] = useState<ActiveGame>('factory');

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
            Both games share one persisted <strong>DynamoDB credit balance</strong> protected by Cognito JWT auth—win
            credits at the Blackjack table, invest them into your Cabinet Factory, or gamble your factory profits right
            back. Bust to zero and an EventBridge cron refills you to 1,000 credits every 10 minutes.
          </p>
        </div>

        <div className="filter-bar" role="tablist" aria-label="Select a game">
          <button
            type="button"
            role="tab"
            aria-selected={activeGame === 'factory'}
            className={`filter-pill mono ${activeGame === 'factory' ? 'active' : ''}`}
            onClick={() => setActiveGame('factory')}
          >
            <Factory size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Cabinet Factory (ERP / Supply Chain)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeGame === 'blackjack'}
            className={`filter-pill mono ${activeGame === 'blackjack' ? 'active' : ''}`}
            onClick={() => setActiveGame('blackjack')}
          >
            <Sparkles size={14} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            Bowspirit Blackjack
          </button>
        </div>

        {activeGame === 'factory' ? (
          <CabinetFactoryGame
            onOpenAuth={onOpenAuth}
            onSwitchToBlackjack={() => setActiveGame('blackjack')}
          />
        ) : (
          <div style={{ margin: '-12px -24px' }}>
            <BlackjackTable onOpenAuth={onOpenAuth} />
          </div>
        )}
      </div>
    </section>
  );
}
