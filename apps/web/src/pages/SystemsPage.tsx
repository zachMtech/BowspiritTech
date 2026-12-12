import { ArrowRight, Lock, Sparkles, Unlock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { FlagshipSystems } from '../components/FlagshipSystems';
import { KEY_METRICS } from '../data/profile';

export function SystemsPage() {
  const { user } = useAuth();

  return (
    <>
      <section style={{ padding: '44px 0 0' }}>
        <div className="container">
          <div className="metrics-grid" style={{ marginTop: 0 }}>
            {KEY_METRICS.map((metric) => (
              <div key={metric.label} className="metric-card">
                <div className="metric-value mono">{metric.value}</div>
                <div className="metric-label">{metric.label}</div>
                <div className="metric-detail">{metric.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <FlagshipSystems />

      <section style={{ padding: '0 0 72px' }}>
        <div className="container">
          <div className="dive-cta-banner">
            <div>
              <span className={`badge mono ${user ? 'badge-green' : 'badge-amber'}`} style={{ marginBottom: 8 }}>
                {user ? <Unlock size={12} /> : <Lock size={12} />}
                {user ? 'Unlocked Insider Access' : 'Want the Technical Deep-Dives?'}
              </span>
              <h3 style={{ margin: '0 0 4px', fontSize: '1.16rem' }}>
                Go behind the architecture of these systems
              </h3>
              <p className="card-summary" style={{ margin: 0 }}>
                Explore the 4 Architecture Decision Records, interactive 2D sheet-nesting optimizer, and ERP Event/DLQ
                sandbox inside the Insider Lab.
              </p>
            </div>
            <Link to="/labs" className="btn btn-primary">
              <Sparkles size={15} />
              {user ? 'Open Insider Lab' : 'Dive Deeper'}
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
