import type { DayLog, PersistedState, Synced } from '../domain/types';

/**
 * Conflict resolution for sync. Pure — no network, no Supabase, no Vite env — so
 * it can be reasoned about and tested on its own.
 *
 * Every synced row carries the ISO timestamp of its last local edit. Because
 * `Date#toISOString` is fixed-width UTC, lexicographic comparison of those
 * strings is the same as chronological comparison, and both sides of a sync are
 * normalised to that format before they ever get here.
 */

export const isNewer = (a: Synced, b: Synced) => a.updatedAt > b.updatedAt;

export interface MergeResult<T> {
  merged: Map<string, T>;
  /** Keys where the local copy is ahead — exactly the rows that need pushing. */
  localWins: string[];
}

/** Merges a keyed collection, taking the later `updatedAt` per key. */
export function mergeByKey<T extends Synced>(
  local: Map<string, T>,
  remote: Map<string, T>,
): MergeResult<T> {
  const merged = new Map(remote);
  const localWins: string[] = [];

  for (const [key, mine] of local) {
    const theirs = remote.get(key);
    if (!theirs || isNewer(mine, theirs)) {
      merged.set(key, mine);
      localWins.push(key);
    }
  }
  return { merged, localWins };
}

export const byDate = <T extends { date: string }>(list: T[]) =>
  new Map(list.map((x) => [x.date, x]));

const sortByDate = <T extends { date: string }>(m: Map<string, T>) =>
  [...m.values()].sort((a, b) => (a.date < b.date ? -1 : 1));

export interface StateMerge {
  state: PersistedState;
  /**
   * True only when local settings are *strictly* newer. A tie keeps the local
   * copy in `state` but needs no push, which is what stops an idle app from
   * re-uploading its settings row on every sync.
   */
  settingsLocalWins: boolean;
  dayWins: string[];
  weighWins: string[];
  measurementWins: string[];
}

/**
 * Last-write-wins merge of two whole states, preferring `local` on a tie, and
 * reporting which rows the local side won.
 */
export function mergeStatesDetailed(
  local: PersistedState,
  remote: PersistedState,
): StateMerge {
  const days = mergeByKey(
    new Map(Object.entries(local.days) as [string, DayLog][]),
    new Map(Object.entries(remote.days) as [string, DayLog][]),
  );
  const weigh = mergeByKey(byDate(local.weighIns), byDate(remote.weighIns));
  const meas = mergeByKey(byDate(local.measurements), byDate(remote.measurements));

  const remoteSettingsNewer = isNewer(remote.settings, local.settings);

  return {
    state: {
      settings: remoteSettingsNewer ? remote.settings : local.settings,
      days: Object.fromEntries(days.merged),
      weighIns: sortByDate(weigh.merged),
      measurements: sortByDate(meas.merged),
    },
    settingsLocalWins: isNewer(local.settings, remote.settings),
    dayWins: days.localWins,
    weighWins: weigh.localWins,
    measurementWins: meas.localWins,
  };
}

const sameStamps = <T extends Synced>(a: Map<string, T>, b: Map<string, T>): boolean => {
  if (a.size !== b.size) return false;
  for (const [key, mine] of a) {
    if (b.get(key)?.updatedAt !== mine.updatedAt) return false;
  }
  return true;
};

const keyed = (days: Record<string, DayLog>) => new Map(Object.entries(days));

/**
 * Whether two states hold the same rows, by the only equality sync recognises:
 * same keys, same edit stamps. Two rows written at the same instant *are* the
 * same write, so this never hides a real difference.
 */
export const sameState = (a: PersistedState, b: PersistedState): boolean =>
  a.settings.updatedAt === b.settings.updatedAt
  && sameStamps(keyed(a.days), keyed(b.days))
  && sameStamps(byDate(a.weighIns), byDate(b.weighIns))
  && sameStamps(byDate(a.measurements), byDate(b.measurements));

/**
 * Folds a finished sync back into the store. Edits made while the request was in
 * flight carry newer stamps, so they survive here and push on the next run.
 *
 * Returns `local` itself when the sync changed nothing. That identity matters:
 * the store treats a new state object as "an edit happened", so allocating a
 * fresh one here would schedule another sync, which would land back here — a
 * loop that never settles.
 */
export function mergeStates(local: PersistedState, incoming: PersistedState): PersistedState {
  const next = mergeStatesDetailed(local, incoming).state;
  return sameState(local, next) ? local : next;
}

/** Rows edited since the last successful sync — what the badge counts as pending. */
export function pendingCount(s: PersistedState, lastSyncAt: string | null): number {
  const since = lastSyncAt ?? '';
  let n = 0;
  if (s.settings.updatedAt > since) n += 1;
  for (const d of Object.values(s.days)) if (d.updatedAt > since) n += 1;
  for (const w of s.weighIns) if (w.updatedAt > since) n += 1;
  for (const m of s.measurements) if (m.updatedAt > since) n += 1;
  return n;
}
