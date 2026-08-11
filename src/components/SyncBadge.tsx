import { useEffect, useState } from 'react';
import { useApp } from '../state/store';
import { C, FONT } from '../theme';

/**
 * How long an unsettled state has to persist before it is worth a badge. A push
 * that lands in a few hundred milliseconds is not news, and a badge that blinks
 * on every edit reads as something being wrong.
 */
const QUIET_MS = 1_200;

/**
 * Sync state, shown only when it is not the boring case.
 *
 * A synced, online app says nothing — the badge exists to explain an outbox
 * that has not drained yet, or a sync that failed.
 */
export function SyncBadge() {
  const { sync, syncNow } = useApp();

  const settled = sync.phase === 'local' || (sync.phase === 'idle' && sync.pending === 0);
  const failed = sync.phase === 'error';
  const [show, setShow] = useState(false);

  // Deliberately keyed on the transition rather than on `sync` itself: phase and
  // pending churn while unsettled, and restarting the timer on each change would
  // keep a genuinely stuck outbox permanently hidden.
  useEffect(() => {
    if (settled) { setShow(false); return; }
    if (failed) { setShow(true); return; }
    const id = window.setTimeout(() => setShow(true), QUIET_MS);
    return () => window.clearTimeout(id);
  }, [settled, failed]);

  if (settled || !show) return null;

  const label =
    sync.phase === 'syncing' ? 'Syncing…'
      : sync.phase === 'offline' ? (sync.pending ? `Offline · ${sync.pending} saved here` : 'Offline')
        : sync.phase === 'error' ? 'Sync failed · tap to retry'
          : `${sync.pending} to sync`;

  return (
    <button
      type="button"
      onClick={syncNow}
      aria-live="polite"
      className="fr"
      style={{
        position: 'absolute', left: '50%', bottom: 74, transform: 'translateX(-50%)',
        zIndex: 20, height: 30, padding: '0 13px', borderRadius: 15, border: 0,
        background: failed ? '#8A3E23' : 'rgba(26,25,23,.86)', color: C.cream,
        fontFamily: FONT.sans, fontSize: 11.5, fontWeight: 500, whiteSpace: 'nowrap',
        cursor: 'pointer', boxShadow: '0 6px 18px -8px rgba(26,25,23,.55)',
        animation: 'cutFade .2s ease-out',
      }}
    >
      {label}
    </button>
  );
}
