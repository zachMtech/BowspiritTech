import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { AuthGateCard } from '../components/AuthGateCard';
import { InsiderPortal } from '../components/InsiderPortal';

export function LabsPage() {
  const { user, loading } = useAuth();
  const isLocked = !loading && !user;

  return (
    <div className="gated-page-wrap">
      <div className={isLocked ? 'gated-content-blurred' : undefined} aria-hidden={isLocked || undefined}>
        <InsiderPortal previewBlurred={isLocked} />
      </div>

      {isLocked && (
        <div className="gated-page-overlay" role="dialog" aria-modal="true" aria-label="Sign in to unlock Insider Lab">
          <div className="gated-overlay-inner">
            <AuthGateCard
              initialStep="email"
              title="Unlock the Insider Engineering Lab"
              subtitle="You're peeking at the live ADRs, 2D sheet-nesting optimizer, and ERP Event/DLQ sandbox right behind this glass. Enter your email to continue."
            />
            <div style={{ textAlign: 'center', marginTop: 14 }}>
              <Link to="/" className="link-btn mono" style={{ fontSize: '0.82rem' }}>
                <ArrowLeft size={13} />
                Back to Public Overview
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
