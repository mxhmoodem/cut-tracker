import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/store';
import { C, FONT } from '../theme';

/** How long the confirmation sits there after a save before it clears. */
const DONE_MS = 1_800;

/**
 * The one place edits leave this device.
 *
 * Every change is written to local storage the moment it is made, but none of it
 * reaches the database until this is pressed. So the bar is not decoration: while
 * it is up, the server does not have what is on screen, and it stays up until
 * that is no longer true.
 */
export function SaveBar() {
  const { sync, saveNow } = useApp();

  const busy = sync.phase === 'syncing';
  const failed = sync.phase === 'error';
  const offline = sync.phase === 'offline';

  const [done, setDone] = useState(false);
  /** Set by the press, so the opening reconciliation never says "Saved". */
  const asked = useRef(false);
  const wasBusy = useRef(busy);

  useEffect(() => {
    const landed = wasBusy.current && !busy;
    wasBusy.current = busy;
    // A save that leaves rows behind is not finished; the button stays instead.
    if (!landed || !asked.current || failed || offline || sync.pending) return;
    asked.current = false;
    setDone(true);
    const id = window.setTimeout(() => setDone(false), DONE_MS);
    return () => window.clearTimeout(id);
  }, [busy, failed, offline, sync.pending]);

  // No backend configured: this device is the only copy, and nothing to save to.
  if (sync.phase === 'local') return null;
  if (!busy && !failed && !sync.pending && !done) return null;

  const n = sync.pending;
  const label = done ? 'Saved'
    : busy ? 'Saving…'
      : failed ? 'Save failed · tap to retry'
        : offline ? `Offline · ${n} unsaved`
          : `Save ${n} change${n === 1 ? '' : 's'}`;

  return (
    <button
      type="button"
      onClick={() => {
        if (busy || done) return;
        asked.current = true;
        saveNow();
      }}
      disabled={busy || done}
      aria-live="polite"
      className={failed || done || busy ? 'fr' : 'fr hov-dark'}
      style={{
        position: 'absolute', left: '50%', bottom: 74, transform: 'translateX(-50%)',
        zIndex: 20, height: 38, padding: '0 18px', borderRadius: 19, border: 0,
        background: failed ? '#8A3E23' : done ? 'rgba(26,25,23,.72)' : C.ink,
        color: C.cream, fontFamily: FONT.sans, fontSize: 12.5, fontWeight: 600,
        whiteSpace: 'nowrap', cursor: busy || done ? 'default' : 'pointer',
        boxShadow: '0 8px 22px -8px rgba(26,25,23,.6)',
        animation: 'cutRise .2s cubic-bezier(.2,.8,.2,1)',
      }}
    >
      {label}
    </button>
  );
}
