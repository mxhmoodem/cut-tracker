import { BLOCK_DAYS, MON, TEMPLATES } from './plan';
import { addDays, diffDays, dowIndex, dt } from './dates';
import { fixedOf, groupOf } from './foods';
import { isSwapComp } from './types';
import type {
  Comp, DayLog, Macro, Meal, PersistedState, ResolvedComp, TemplateId, TrendPoint,
} from './types';
import { EMPTY_DAY } from './types';

/* ---- plan resolution ---- */

export const templateIdFor = (s: PersistedState, key: string): TemplateId =>
  s.settings.rotation[dowIndex(key)];

export const templateFor = (s: PersistedState, key: string) => TEMPLATES[templateIdFor(s, key)];

/** Sunday is the free-choice day; it ignores the template rotation. */
export const isFlex = (key: string): boolean => dowIndex(key) === 6;

export const dayOf = (s: PersistedState, key: string): DayLog => s.days[key] ?? EMPTY_DAY;

export const dayNum = (s: PersistedState, key: string): number =>
  diffDays(s.settings.startDate, key) + 1;

/** Scales a serving string, e.g. `100 g` at u=1.5 -> `150 g`. */
export function scaleAmt(per: string, u: number): string {
  const m = /^([\d.]+)\s*(.*)$/.exec(per);
  if (!m) return per;
  let v = parseFloat(m[1]) * u;
  v = v >= 10 ? Math.round(v) : Math.round(v * 10) / 10;
  let unit = m[2];
  if (v !== 1 && unit === 'wrap') unit = 'wraps';
  return `${v} ${unit}`;
}

/**
 * Resolves a component against the day's swaps, falling back to the template
 * default. Both sides read through `domain/foods.ts`, so a food carrying your
 * own brand figures resolves to those everywhere at once.
 */
export function resolveComp(s: PersistedState, c: Comp, key: string): ResolvedComp {
  if (!isSwapComp(c)) {
    const f = fixedOf(s.settings, c);
    return { id: f.id, name: f.name, amt: f.amt, m: f.m, sw: false };
  }
  const grp = groupOf(s.settings, c.g);
  const chosen = dayOf(s, key).swaps?.[c.id]
    ?? (c.g === 'latte' ? s.settings.latteDefault : c.mem);

  const mem =
    grp.members.find((x) => x.id === chosen) ??
    grp.members.find((x) => x.id === c.mem) ??
    grp.members[0];

  const u = c.u ?? 1;
  return {
    id: c.id,
    name: mem.name,
    amt: scaleAmt(mem.per, u),
    sw: true,
    g: c.g,
    u,
    memId: mem.id,
    m: mem.m.map((v) => Math.round(v * u)) as Macro,
  };
}

export const sumMacros = (list: Macro[]): Macro =>
  list.reduce<Macro>((a, m) => [a[0] + m[0], a[1] + m[1], a[2] + m[2], a[3] + m[3]], [0, 0, 0, 0]);

export const mealMacros = (s: PersistedState, meal: Meal, key: string): Macro =>
  sumMacros(meal.comps.map((c) => resolveComp(s, c, key).m));

/**
 * What has actually been eaten: ticked meals plus anything logged by hand.
 * A flex day carries no template, so there it is the manual log alone.
 */
export function consumed(s: PersistedState, key: string): Macro {
  const d = dayOf(s, key);
  const manual = sumMacros(d.manual.map((e) => e.m));
  if (isFlex(key)) return manual;
  const done = d.done;
  return sumMacros([
    manual,
    ...templateFor(s, key).meals
      .filter((m) => done.includes(m.id))
      .map((m) => mealMacros(s, m, key)),
  ]);
}

/** What the day's template adds up to. Flex days fall back to the raw targets. */
export function planned(s: PersistedState, key: string): Macro {
  const t = s.settings.targets;
  if (isFlex(key)) return [t.kcal, t.protein, t.fat, t.carbs];
  return sumMacros(templateFor(s, key).meals.map((m) => mealMacros(s, m, key)));
}

/** Servings of the capped Weetabix already committed elsewhere in the day. */
export function weetUnits(s: PersistedState, key: string, skipId: string): number {
  if (isFlex(key)) return 0;
  let n = 0;
  for (const meal of templateFor(s, key).meals) {
    for (const c of meal.comps) {
      if (!isSwapComp(c) || c.g !== 'carb' || c.id === skipId) continue;
      const r = resolveComp(s, c, key);
      if (r.memId === 'weetabix') n += r.u ?? 1;
    }
  }
  return n;
}

/* ---- trend maths ---- */

/** Each weigh-in with its trailing 7-day mean. Marked provisional until the window fills. */
export function series(s: PersistedState): TrendPoint[] {
  const w = [...s.weighIns].sort((a, b) => (a.date < b.date ? -1 : 1));
  return w.map((e, i) => {
    const win = w.slice(Math.max(0, i - 6), i + 1);
    const avg = win.reduce((a, x) => a + x.kg, 0) / win.length;
    return { date: e.date, kg: e.kg, avg, prov: win.length < 7, n: win.length };
  });
}

/**
 * Least-squares slope through the settled 7-day means, in kg lost per week.
 * Positive means losing. `null` until there are two non-provisional points.
 */
export function weeklyRate(s: PersistedState): number | null {
  const pts = series(s).filter((p) => !p.prov);
  if (pts.length < 2) return null;

  const xs = pts.map((p) => diffDays(pts[0].date, p.date));
  const ys = pts.map((p) => p.avg);
  const n = xs.length;

  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i]; sy += ys[i]; sxx += xs[i] * xs[i]; sxy += xs[i] * ys[i];
  }
  const den = n * sxx - sx * sx;
  if (!den) return null;
  return -((n * sxy - sx * sy) / den) * 7;
}

/* ---- blocks ---- */

export const blockStart = (s: PersistedState, i: number): string =>
  addDays(s.settings.startDate, i * BLOCK_DAYS);

/** Index of the block containing `todayKey`. Clamped so a future start date reads 0. */
export const currentBlock = (s: PersistedState, todayKey: string): number =>
  Math.max(0, Math.floor((dayNum(s, todayKey) - 1) / BLOCK_DAYS));

/* ---- rollups ---- */

/**
 * How much of one day was followed, 0–1: the share of its meals ticked, or on a
 * flex day the calories logged against target. Clamped, so a meal id left over
 * from an older plan can never score more than a full day.
 */
export function dayAdherence(s: PersistedState, key: string): number {
  const d = s.days[key];
  if (!d) return 0;
  if (isFlex(key)) return Math.min(1, consumed(s, key)[0] / s.settings.targets.kcal);
  const meals = templateFor(s, key).meals.length;
  return meals ? Math.min(1, d.done.length / meals) : 0;
}

/** Mean of `dayAdherence` across the days logged, as a percentage. */
export function adherence(s: PersistedState, cells?: string[]): number {
  const keys = (cells ?? Object.keys(s.days)).filter((key) => s.days[key]);
  if (!keys.length) return 0;
  return Math.round((keys.reduce((a, key) => a + dayAdherence(s, key), 0) / keys.length) * 100);
}

/** Mean steps across days that actually recorded any. */
export function avgSteps(s: PersistedState, cells?: string[]): number {
  const keys = (cells ?? Object.keys(s.days)).filter((c) => dayOf(s, c).steps > 0);
  if (!keys.length) return 0;
  return keys.reduce((a, c) => a + dayOf(s, c).steps, 0) / keys.length;
}

/** Calendar date the trend reaches `to`, or an em dash when it never will. */
export function projDate(
  from: number,
  to: number,
  rate: number | null,
  todayKey: string,
): string {
  if (!rate || rate <= 0 || to >= from) return '—';
  const days = Math.round(((from - to) / rate) * 7);
  const d = dt(addDays(todayKey, days));
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}
