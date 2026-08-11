import { requireSupabase } from './supabase';
import { mergeStatesDetailed } from './merge';
import {
  fromDay, fromMeasurement, fromSettings, fromWeighIn,
  toDay, toMeasurement, toSettings, toWeighIn,
} from './rows';
import type { DayRow, MeasurementRow, SettingsRow, WeighInRow } from './rows';
import type { DayLog, Measurement, PersistedState, WeighIn } from '../domain/types';

export { mergeStates, pendingCount } from './merge';

export interface SyncResult {
  state: PersistedState;
  pushed: number;
  pulled: number;
}

/**
 * PostgREST's answer when a column in the payload is not in its schema cache —
 * which is what an unapplied migration looks like from here.
 */
const isUnknownColumn = (e: { code?: string; message?: string }): boolean =>
  e.code === 'PGRST204' || /column .* of 'settings'|Could not find the/i.test(e.message ?? '');

/**
 * One full reconciliation: pull everything, resolve per row by last-write-wins,
 * then push back only the rows where the local copy is ahead.
 *
 * A 12-week cut is a few hundred rows at most, so a whole-table pull is cheaper
 * and far easier to reason about than incremental cursors.
 */
export async function syncOnce(userId: string, local: PersistedState): Promise<SyncResult> {
  const sb = requireSupabase();

  const [settingsRes, daysRes, weighRes, measRes] = await Promise.all([
    sb.from('settings').select('*').eq('user_id', userId).maybeSingle(),
    sb.from('days').select('*').eq('user_id', userId),
    sb.from('weigh_ins').select('*').eq('user_id', userId),
    sb.from('measurements').select('*').eq('user_id', userId),
  ]);

  for (const r of [settingsRes, daysRes, weighRes, measRes]) {
    if (r.error) throw new Error(r.error.message);
  }

  const dayRowsIn = (daysRes.data ?? []) as DayRow[];
  const weighRowsIn = (weighRes.data ?? []) as WeighInRow[];
  const measRowsIn = (measRes.data ?? []) as MeasurementRow[];

  // With no settings row yet this is a first sync; local settings then win by
  // definition and get pushed below.
  const remote: PersistedState = {
    settings: settingsRes.data
      ? toSettings(settingsRes.data as SettingsRow)
      : { ...local.settings, updatedAt: '1970-01-01T00:00:00.000Z' },
    days: Object.fromEntries(dayRowsIn.map((r) => [r.date, toDay(r)])),
    weighIns: weighRowsIn.map(toWeighIn),
    measurements: measRowsIn.map(toMeasurement),
  };

  const pulled =
    dayRowsIn.length + weighRowsIn.length + measRowsIn.length + (settingsRes.data ? 1 : 0);

  const m = mergeStatesDetailed(local, remote);
  const { state } = m;

  /* ---- push the rows we won ---- */

  let pushed = 0;

  const upsert = async (
    table: 'days' | 'weigh_ins' | 'measurements',
    rows: object[],
  ) => {
    if (!rows.length) return;
    const { error } = await sb.from(table).upsert(rows, { onConflict: 'user_id,date' });
    if (error) throw new Error(error.message);
    pushed += rows.length;
  };

  // Push settings when ours are ahead, or when the row does not exist yet.
  if (m.settingsLocalWins || !settingsRes.data) {
    const row = fromSettings(state.settings, userId);
    let { error } = await sb.from('settings').upsert(row);

    // A database still on migration 0001 has no food columns. Retry without
    // them rather than failing the whole run: the log is what matters, and the
    // food edits keep working locally until the migration is applied.
    if (error && isUnknownColumn(error)) {
      const { foods, custom_foods, ...legacy } = row;
      void foods; void custom_foods;
      ({ error } = await sb.from('settings').upsert(legacy));
    }
    if (error) throw new Error(error.message);
    pushed += 1;
  }

  const dayByKey = state.days;
  await upsert(
    'days',
    m.dayWins.map((k) => fromDay(k, dayByKey[k] as DayLog, userId)),
  );

  const weighByKey = new Map(state.weighIns.map((w) => [w.date, w]));
  await upsert(
    'weigh_ins',
    m.weighWins.map((k) => fromWeighIn(weighByKey.get(k) as WeighIn, userId)),
  );

  const measByKey = new Map(state.measurements.map((x) => [x.date, x]));
  await upsert(
    'measurements',
    m.measurementWins.map((k) => fromMeasurement(measByKey.get(k) as Measurement, userId)),
  );

  return { state, pushed, pulled };
}
