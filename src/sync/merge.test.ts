import { describe, expect, it } from 'vitest';
import { mergeStates, mergeStatesDetailed, pendingCount, sameState } from './merge';
import { defaultSettings } from '../domain/seed';
import type { DayLog, PersistedState, Settings } from '../domain/types';

const T0 = '2026-08-01T10:00:00.000Z';
const T1 = '2026-08-01T11:00:00.000Z';
const T2 = '2026-08-01T12:00:00.000Z';

const settings = (updatedAt: string, patch: Partial<Settings> = {}): Settings => ({
  ...defaultSettings('2026-07-25'),
  ...patch,
  updatedAt,
});

const day = (updatedAt: string, patch: Partial<DayLog> = {}): DayLog => ({
  steps: 0, strength: null, swaps: {}, done: [], manual: [], updatedAt, ...patch,
});

const state = (p: Partial<PersistedState> = {}): PersistedState => ({
  settings: settings(T0),
  days: {},
  weighIns: [],
  measurements: [],
  ...p,
});

describe('mergeStatesDetailed', () => {
  it('keeps the newer side of a conflicting day', () => {
    const local = state({ days: { '2026-08-01': day(T2, { steps: 9000 }) } });
    const remote = state({ days: { '2026-08-01': day(T1, { steps: 1000 }) } });

    const fwd = mergeStatesDetailed(local, remote);
    expect(fwd.state.days['2026-08-01'].steps).toBe(9000);
    expect(fwd.dayWins).toEqual(['2026-08-01']);

    // Symmetric: whichever side is older loses, regardless of argument position.
    const rev = mergeStatesDetailed(remote, local);
    expect(rev.state.days['2026-08-01'].steps).toBe(9000);
    expect(rev.dayWins).toEqual([]);
  });

  it('unions rows that only one side has', () => {
    const local = state({ days: { a: day(T1, { steps: 1 }) } });
    const remote = state({ days: { b: day(T1, { steps: 2 }) } });

    const m = mergeStatesDetailed(local, remote);
    expect(Object.keys(m.state.days).sort()).toEqual(['a', 'b']);
    // Only the row the remote lacks needs pushing.
    expect(m.dayWins).toEqual(['a']);
  });

  it('treats an equal timestamp as no work to do', () => {
    const local = state({ days: { a: day(T1) } });
    const remote = state({ days: { a: day(T1) } });

    const m = mergeStatesDetailed(local, remote);
    expect(m.dayWins).toEqual([]);
    expect(m.settingsLocalWins).toBe(false);
  });

  it('pushes settings only when strictly newer', () => {
    expect(mergeStatesDetailed(
      state({ settings: settings(T2, { stepTarget: 12000 }) }),
      state({ settings: settings(T1) }),
    )).toMatchObject({ settingsLocalWins: true });

    expect(mergeStatesDetailed(
      state({ settings: settings(T1) }),
      state({ settings: settings(T1) }),
    )).toMatchObject({ settingsLocalWins: false });

    const remoteWins = mergeStatesDetailed(
      state({ settings: settings(T1) }),
      state({ settings: settings(T2, { stepTarget: 20000 }) }),
    );
    expect(remoteWins.settingsLocalWins).toBe(false);
    expect(remoteWins.state.settings.stepTarget).toBe(20000);
  });

  it('keeps weigh-ins and measurements sorted by date', () => {
    const local = state({
      weighIns: [{ date: '2026-08-03', kg: 88, updatedAt: T1 }],
      measurements: [{ date: '2026-08-03', waistCm: 90, updatedAt: T1 }],
    });
    const remote = state({
      weighIns: [{ date: '2026-08-01', kg: 89, updatedAt: T1 }],
      measurements: [{ date: '2026-08-01', waistCm: 92, updatedAt: T1 }],
    });

    const m = mergeStatesDetailed(local, remote);
    expect(m.state.weighIns.map((w) => w.date)).toEqual(['2026-08-01', '2026-08-03']);
    expect(m.state.measurements.map((x) => x.date)).toEqual(['2026-08-01', '2026-08-03']);
  });

  it('resolves each row independently rather than whole-table', () => {
    // The realistic offline case: two devices each edited a different day.
    const local = state({
      days: { '2026-08-01': day(T2, { steps: 111 }), '2026-08-02': day(T0, { steps: 0 }) },
    });
    const remote = state({
      days: { '2026-08-01': day(T0, { steps: 0 }), '2026-08-02': day(T2, { steps: 222 }) },
    });

    const m = mergeStatesDetailed(local, remote);
    expect(m.state.days['2026-08-01'].steps).toBe(111);
    expect(m.state.days['2026-08-02'].steps).toBe(222);
    expect(m.dayWins).toEqual(['2026-08-01']);
  });
});

describe('mergeStates (folding a sync result back in)', () => {
  it('preserves an edit made while the request was in flight', () => {
    // Sync started from a snapshot at T0 and returned at T1; the user ticked a
    // meal at T2 in between. That edit must survive.
    const current = state({ days: { '2026-08-01': day(T2, { done: ['a1'] }) } });
    const synced = state({ days: { '2026-08-01': day(T1, { done: [] }) } });

    expect(mergeStates(current, synced).days['2026-08-01'].done).toEqual(['a1']);
  });

  it('accepts remote rows the local side has never seen', () => {
    const current = state();
    const synced = state({ days: { '2026-07-30': day(T1, { steps: 4242 }) } });

    expect(mergeStates(current, synced).days['2026-07-30'].steps).toBe(4242);
  });

  /*
   * The store reads a new state object as "an edit happened" and schedules a
   * push. A sync that changed nothing must therefore hand back the object it was
   * given, or every sync provokes the next one and the app never stops talking
   * to the server.
   */
  it('returns the same object when the sync changed nothing', () => {
    const current = state({
      days: { '2026-08-01': day(T1) },
      weighIns: [{ date: '2026-08-01', kg: 88, updatedAt: T1 }],
      measurements: [{ date: '2026-08-01', waistCm: 90, updatedAt: T1 }],
    });
    // What a round trip returns: equal by value, all fresh objects.
    const synced = JSON.parse(JSON.stringify(current)) as PersistedState;

    expect(mergeStates(current, synced)).toBe(current);
    expect(sameState(current, synced)).toBe(true);
  });

  it('still hands back a new object when a row actually moved', () => {
    const current = state({ days: { '2026-08-01': day(T1) } });
    const synced = state({ days: { '2026-08-01': day(T2, { steps: 9000 }) } });

    expect(mergeStates(current, synced)).not.toBe(current);
  });

  it('sees an added or dropped row as a change', () => {
    const one = state({ days: { a: day(T1) } });
    const two = state({ days: { a: day(T1), b: day(T1) } });

    expect(sameState(one, two)).toBe(false);
    expect(sameState(two, one)).toBe(false);
  });
});

describe('pendingCount', () => {
  it('counts every row edited since the last sync', () => {
    const s = state({
      settings: settings(T2),
      days: { a: day(T2), b: day(T0) },
      weighIns: [{ date: '2026-08-01', kg: 88, updatedAt: T2 }],
      measurements: [{ date: '2026-08-01', waistCm: 90, updatedAt: T0 }],
    });
    // settings + day a + the weigh-in
    expect(pendingCount(s, T1)).toBe(3);
  });

  it('counts everything when there has never been a sync', () => {
    const s = state({ days: { a: day(T0), b: day(T0) } });
    expect(pendingCount(s, null)).toBe(3); // settings + two days
  });

  it('is zero once a sync covers the latest edit', () => {
    const s = state({ settings: settings(T0), days: { a: day(T0) } });
    expect(pendingCount(s, T1)).toBe(0);
  });
});
