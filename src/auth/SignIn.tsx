import { useState } from 'react';
import { useAuth } from './AuthProvider';
import { C, CARD_SHADOW, FONT } from '../theme';

/** Email + password gate. Sign-up is here too so the first account can be made. */
export function SignIn() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'in') await signIn(email.trim(), password);
      else setNotice(await signUp(email.trim(), password));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        width: '100%', maxWidth: 430, margin: '0 auto', minHeight: '100dvh',
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        padding: '0 16px 40px', background: C.paper, color: C.ink, fontFamily: FONT.sans,
      }}
    >
      <div style={{ padding: '0 2px 22px' }}>
        <div
          style={{
            fontFamily: FONT.display, fontSize: 34, fontWeight: 700, letterSpacing: '-.03em',
          }}
        >
          Cut Tracker
        </div>
        <div style={{ fontSize: 13, color: C.muted2, marginTop: 6, textWrap: 'pretty' }}>
          {mode === 'in'
            ? 'Sign in to reach your log from any device.'
            : 'Create the account your log will live under.'}
        </div>
      </div>

      <form
        onSubmit={submit}
        style={{
          background: C.card, borderRadius: 18, padding: '18px 18px 20px',
          boxShadow: CARD_SHADOW, display: 'flex', flexDirection: 'column', gap: 10,
        }}
      >
        <label style={label}>
          Email
          <input
            className="inp"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={field}
          />
        </label>

        <label style={label}>
          Password
          <input
            className="inp"
            type="password"
            autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={field}
          />
        </label>

        {error && (
          <div style={{ ...banner, background: '#FBEAE4', color: '#8A3E23' }}>{error}</div>
        )}
        {notice && (
          <div style={{ ...banner, background: C.band, color: C.text3 }}>{notice}</div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="fr hov-dark"
          style={{
            height: 52, marginTop: 4, background: C.ink, color: C.cream, border: 0,
            borderRadius: 15, fontSize: 14, fontWeight: 600,
            cursor: busy ? 'progress' : 'pointer', opacity: busy ? 0.7 : 1,
          }}
        >
          {busy ? 'Working…' : mode === 'in' ? 'Sign in' : 'Create account'}
        </button>

        <button
          type="button"
          onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setError(null); setNotice(null); }}
          className="fr"
          style={{
            height: 44, background: 'transparent', border: 0, color: C.muted3,
            fontSize: 12.5, cursor: 'pointer', borderRadius: 12,
          }}
        >
          {mode === 'in' ? 'Need an account? Create one' : 'Already have an account? Sign in'}
        </button>
      </form>
    </div>
  );
}

const label = {
  display: 'flex' as const,
  flexDirection: 'column' as const,
  gap: 7,
  fontSize: 11,
  fontWeight: 500,
  color: C.muted3,
};

const field = {
  height: 48,
  background: C.inputBg,
  border: `1px solid ${C.border}`,
  borderRadius: 13,
  padding: '0 14px',
  fontSize: 14,
  color: C.ink,
};

const banner = {
  borderRadius: 12,
  padding: '10px 12px',
  fontSize: 12.5,
  lineHeight: 1.45,
  textWrap: 'pretty' as const,
};
