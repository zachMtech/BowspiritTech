import { useEffect } from 'react';
import { X } from 'lucide-react';
import { AuthGateCard } from './AuthGateCard';

interface AuthModalProps {
  open: boolean;
  initialStep: 'email' | 'signup' | 'signin';
  onClose: () => void;
  onAuthenticated: () => void;
}

export function AuthModal({ open, initialStep, onClose, onAuthenticated }: AuthModalProps) {
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="BowspiritTech Insider Portal Authentication"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-shell">
        <button
          type="button"
          className="modal-close icon-btn"
          onClick={onClose}
          aria-label="Close sign-in dialog"
          title="Close (Esc)"
        >
          <X size={18} />
        </button>
        <AuthGateCard initialStep={initialStep} onAuthenticated={onAuthenticated} />
      </div>
    </div>
  );
}
