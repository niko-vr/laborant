import type { ReactNode } from 'react';
import { useMotion } from '../motion';

export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: ReactNode }) {
  const { reduced, tokens } = useMotion();
  if (!open) return null;
  return (
    <>
      <div
        className="scrim"
        onClick={onClose}
        data-motion={reduced ? 'off' : 'on'}
        style={{ animationDuration: `${tokens.duration.base}ms` }}
      />
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        data-motion={reduced ? 'off' : 'on'}
        style={{ animationDuration: `${tokens.duration.slow}ms` }}
      >
        <div className="grabber" />
        {children}
      </div>
    </>
  );
}
