import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
} from 'react';
import type { ReactNode } from 'react';
import { demoState, emptyState } from '../domain/seed';
import { today as liveToday, withSplitLattes } from '../domain/plan';
import { currentBlock } from '../domain/selectors';
import { EMPTY_DAY } from '../domain/types';
import type {
  DayLog, Measurement, PersistedState, ScreenId, Settings, SyncStatus, UiState, WeighIn,
} from '../domain/types';
import { isRemoteConfigured } from '../sync/supabase';
import { mergeStates, pendingCount, syncOnce } from '../sync/engine';

/** Bumped when the persisted shape changes. Scoped per user so accounts never mix. */
const STORAGE_PREFIX = 'cutTracker.v3';
const storageKey = (userId: string | null) => `${STORAGE_PREFIX}:${userId ?? 'local'}`;

/** Re-check the wall clock this often, so a session left open rolls over at midnight. */
const CLOCK_MS = 60_000;
/** Background reconciliation interval. */
const SYNC_MS = 10 * 60_000;
/** Quiet period after an edit before pushing. */
const PUSH_DEBOUNCE_MS = 4_000;
/**
 * Floor between *automatic* runs — the timer, reconnect, and regaining focus.
 * Tabbing in and out of the app is not a reason to talk to the server again.
 * Edits and the Sync now button bypass it.
 */
const AUTO_GAP_MS = 60_000;

const stamp = () => new Date().toISOString();

function load(userId: string | null): PersistedState {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (raw) {
      const p = JSON.parse(raw) as PersistedState;
      if (p?.settings?.targets && Array.isArray(p.settings.rotation)) {
        return {
          // Food edits arrived after v3 shipped; a log written before then has none.
          settings: {
            ...p.settings,
            foods: p.settings.foods ?? {},
            customFoods: p.settings.customFoods ?? [],
          },
          days: Object.fromEntries(
            Object.entries(p.days ?? {}).map(([k, d]) => {
              const day = { ...EMPTY_DAY, ...d };
              return [k, { ...day, done: withSplitLattes(day.done) }];
            }),
          ),
          weighIns: (p.weighIns ?? []).filter((w) => w?.date && typeof w.kg === 'number'),
          measurements: (p.measurements ?? []).filter((m) => m?.date),
        };
      }
    }
  } catch {
    /* corrupt or unavailable storage falls back to an empty log */
  }
  return emptyState();
}

function save(userId: string | null, data: PersistedState) {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(data));
  } catch {
    /* private mode / quota — the session still works, and sync still pushes */
  }
}

export interface Store {
  data: PersistedState;
  ui: UiState;
  /** Live local calendar date, refreshed while the app is open. */
  today: string;
  sync: SyncStatus;
  setUi: (patch: Partial<UiState>) => void;
  go: (screen: ScreenId) => void;
  patchDay: (key: string, fn: (cur: DayLog) => DayLog) => void;
  setWeighIn: (date: string, kg: number) => void;
  setMeasurement: (date: string, waistCm: number) => void;
  patchSettings: (patch: Partial<Settings>) => void;
  loadDemo: () => void;
  clearAll: () => void;
  syncNow: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({
  children,
  userId,
  initialScreen = 'today',
}: {
  children: ReactNode;
  userId: string | null;
  initialScreen?: ScreenId;
}) {
  const [data, setData] = useState<PersistedState>(() => load(userId));
  const [today, setToday] = useState(liveToday);

  const [ui, setUiState] = useState<UiState>(() => {
    const initial = load(userId);
    const t = liveToday();
    return {
      screen: initialScreen,
      date: t,
      swap: null,
      food: null,
      block: currentBlock(initial, t),
      waistOn: false,
      sel: t,
      wIn: '',
      waistIn: '',
      stepsIn: '',
      mIn: { n: '', k: '', p: '', f: '', c: '' },
    };
  });

  const [sync, setSync] = useState<SyncStatus>({
    phase: isRemoteConfigured ? 'idle' : 'local',
    lastSyncAt: null,
    pending: 0,
    error: null,
  });

  /* ---- persistence ---- */
  useEffect(() => { save(userId, data); }, [userId, data]);

  /* ---- clock ---- */
  useEffect(() => {
    const tick = () => setToday(liveToday());
    const id = window.setInterval(tick, CLOCK_MS);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, []);

  /* Follow the date over midnight if the app is still showing what was "today". */
  const prevToday = useRef(today);
  useEffect(() => {
    const was = prevToday.current;
    prevToday.current = today;
    if (was === today) return;
    setUiState((s) => ({
      ...s,
      date: s.date === was ? today : s.date,
      sel: s.sel === was ? today : s.sel,
    }));
  }, [today]);

  /* ---- mutations: always local first, always stamped ---- */

  const setUi = useCallback((patch: Partial<UiState>) => {
    setUiState((s) => ({ ...s, ...patch }));
  }, []);

  const go = useCallback((screen: ScreenId) => {
    setUiState((s) => ({ ...s, screen, swap: null, food: null }));
  }, []);

  const patchDay = useCallback((key: string, fn: (cur: DayLog) => DayLog) => {
    setData((s) => {
      const days = { ...s.days };
      days[key] = { ...fn({ ...EMPTY_DAY, ...(days[key] ?? {}) }), updatedAt: stamp() };
      return { ...s, days };
    });
  }, []);

  const setWeighIn = useCallback((date: string, kg: number) => {
    setData((s) => {
      const list: WeighIn[] = [
        ...s.weighIns.filter((w) => w.date !== date),
        { date, kg, updatedAt: stamp() },
      ];
      list.sort((a, b) => (a.date < b.date ? -1 : 1));
      return { ...s, weighIns: list };
    });
  }, []);

  const setMeasurement = useCallback((date: string, waistCm: number) => {
    setData((s) => {
      const list: Measurement[] = [
        ...s.measurements.filter((m) => m.date !== date),
        { date, waistCm, updatedAt: stamp() },
      ];
      list.sort((a, b) => (a.date < b.date ? -1 : 1));
      return { ...s, measurements: list };
    });
  }, []);

  const patchSettings = useCallback((patch: Partial<Settings>) => {
    setData((s) => ({ ...s, settings: { ...s.settings, ...patch, updatedAt: stamp() } }));
  }, []);

  const loadDemo = useCallback(() => {
    const next = demoState(liveToday());
    setData(next);
    setUiState((s) => ({ ...s, sel: liveToday(), block: currentBlock(next, liveToday()) }));
  }, []);

  const clearAll = useCallback(() => {
    const next = emptyState(liveToday());
    setData(next);
    setUiState((s) => ({ ...s, sel: liveToday(), block: 0 }));
  }, []);

  /* ---- sync ---- */

  // Latest state, so a sync run never captures a stale snapshot.
  const dataRef = useRef(data);
  dataRef.current = data;
  const running = useRef(false);
  /** An edit arrived mid-flight; run once more when this one finishes. */
  const again = useRef(false);
  const lastRunAt = useRef(0);
  const lastSyncAtRef = useRef<string | null>(null);
  /** Latest `runSync`, for the follow-up a finishing run schedules for itself. */
  const runRef = useRef<(force?: boolean) => Promise<void>>(async () => {});

  const runSync = useCallback(async (force = false): Promise<void> => {
    if (!isRemoteConfigured || !userId) return;

    // A run in flight already covers whatever triggered this one — but it read
    // its snapshot before that trigger, so make sure another follows.
    if (running.current) {
      if (force) again.current = true;
      return;
    }
    if (!force && Date.now() - lastRunAt.current < AUTO_GAP_MS) return;

    if (!navigator.onLine) {
      setSync((s) => ({ ...s, phase: 'offline' }));
      return;
    }

    running.current = true;
    lastRunAt.current = Date.now();
    // Stamped before the request, so an edit made mid-flight still reads as
    // pending afterwards and gets pushed rather than silently dropped.
    const startedAt = stamp();
    setSync((s) => ({ ...s, phase: 'syncing', error: null }));
    try {
      const result = await syncOnce(userId, dataRef.current);
      // Fold the result back in; edits made mid-flight are newer and survive.
      setData((cur) => mergeStates(cur, result.state));
      lastSyncAtRef.current = startedAt;
      setSync({
        phase: 'idle',
        lastSyncAt: startedAt,
        pending: pendingCount(dataRef.current, startedAt),
        error: null,
      });
    } catch (err) {
      setSync((s) => ({
        ...s,
        phase: navigator.onLine ? 'error' : 'offline',
        error: err instanceof Error ? err.message : String(err),
      }));
    } finally {
      running.current = false;
      if (again.current) {
        again.current = false;
        window.setTimeout(() => void runRef.current(true), PUSH_DEBOUNCE_MS);
      }
    }
  }, [userId]);

  runRef.current = runSync;

  /* Sync on sign-in, on reconnect, when the tab regains focus, and on a timer. */
  useEffect(() => {
    if (!isRemoteConfigured || !userId) return;
    void runSync(true);

    const onOnline = () => void runSync();
    const onVisible = () => { if (document.visibilityState === 'visible') void runSync(); };
    const onOffline = () => setSync((s) => ({ ...s, phase: 'offline' }));

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVisible);
    const id = window.setInterval(() => void runSync(), SYNC_MS);

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(id);
    };
  }, [userId, runSync]);

  /*
   * Push shortly after edits settle, and keep the pending count honest meanwhile.
   *
   * `data` changing is the "an edit happened" trigger, so nothing is scheduled
   * unless a row is actually ahead of the last sync — a merge that brought
   * rows *down* from the server has nothing to send back.
   */
  useEffect(() => {
    if (!isRemoteConfigured || !userId) return;
    const pending = pendingCount(data, lastSyncAtRef.current);
    setSync((s) => (s.pending === pending ? s : { ...s, pending }));
    if (!pending) return;

    const id = window.setTimeout(() => {
      // Re-checked at fire time: a sync may have landed since, taking these
      // rows with it.
      if (pendingCount(dataRef.current, lastSyncAtRef.current)) void runSync(true);
    }, PUSH_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, userId, runSync]);

  const value = useMemo<Store>(
    () => ({
      data, ui, today, sync,
      setUi, go, patchDay, setWeighIn, setMeasurement, patchSettings,
      loadDemo, clearAll, syncNow: () => void runSync(true),
    }),
    [
      data, ui, today, sync, setUi, go, patchDay, setWeighIn, setMeasurement,
      patchSettings, loadDemo, clearAll, runSync,
    ],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): Store {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside <StoreProvider>');
  return v;
}
