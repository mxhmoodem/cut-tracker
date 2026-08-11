import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { StoreProvider } from './state/store';
import { AuthProvider, useAuth } from './auth/AuthProvider';
import { SignIn } from './auth/SignIn';
import { isRemoteConfigured } from './sync/supabase';
import { C, DEFAULTS, FONT } from './theme';
import type { ScreenId } from './domain/types';
import './index.css';

const SCREENS: ScreenId[] = ['today', 'weigh', 'progress', 'log', 'setup'];

/** The design exposes `initialScreen` as a prop; here it is `?screen=progress`. */
function initialScreen(): ScreenId {
  const q = new URLSearchParams(window.location.search).get('screen');
  return SCREENS.includes(q as ScreenId) ? (q as ScreenId) : DEFAULTS.initialScreen;
}

function Splash() {
  return (
    <div
      style={{
        minHeight: '100dvh', display: 'grid', placeItems: 'center',
        background: C.paper, color: C.faint, fontFamily: FONT.sans, fontSize: 13,
      }}
    >
      Loading…
    </div>
  );
}

/**
 * Without Supabase configured the app runs unauthenticated on local storage.
 * With it configured, a session is required before any data is touched — the
 * store is keyed by user id, so accounts never share a cache.
 */
function Gate() {
  const { userId, loading } = useAuth();

  if (!isRemoteConfigured) {
    return (
      <StoreProvider userId={null} initialScreen={initialScreen()}>
        <App />
      </StoreProvider>
    );
  }
  if (loading) return <Splash />;
  if (!userId) return <SignIn />;

  return (
    <StoreProvider key={userId} userId={userId} initialScreen={initialScreen()}>
      <App />
    </StoreProvider>
  );
}

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(
  <StrictMode>
    <AuthProvider>
      <Gate />
    </AuthProvider>
  </StrictMode>,
);
