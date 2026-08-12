import { TEMPLATES, today } from './plan';
import { addDays, dowIndex } from './dates';
import type { DayLog, Macro, PersistedState, Settings, Strength } from './types';

/** `[dayOffset, mealsTicked, steps, strength]` — offsets are days from the start. */
type SeedRow = [number, number, number, Strength];

/** `[name, kcal, protein, fat, carbs]` */
type SeedEntry = [string, number, number, number, number];

const ROWS: SeedRow[] = [
  [0, 6, 12840, null],
  [1, 0, 11200, null],
  [2, 6, 14320, 'held'],
  [3, 6, 15010, 'held'],
  [4, 5, 13760, null],
  [5, 6, 14480, 'lost'],
  [6, 4, 11890, 'lost'],
  [7, 6, 14120, null],
  [8, 0, 12300, null],
  [9, 6, 14900, 'lost'],
  [10, 2, 6240, null],
];

const FLEX_A: SeedEntry[] = [
  ['Eggs, wrap, peppers', 398, 35, 17, 25],
  ['Latte', 140, 10, 5, 14],
  ['Latte', 140, 10, 5, 14],
  ['Prawn salad, avocado', 444, 52, 23, 13],
  ['Chicken, potato, greens', 464, 54, 6, 45],
];

const FLEX_B: SeedEntry[] = [
  ['Yogurt, whey, berries', 257, 41, 2, 19],
  ['Latte', 140, 10, 5, 14],
  ['Latte', 140, 10, 5, 14],
  ['Chicken wrap, salad', 574, 56, 18, 45],
  ['Sirloin, rice, broccoli', 443, 40, 6, 54],
  ['Two eggs, smoked salmon', 286, 31, 16, 3],
];

const WEIGHTS = [90.0, 89.6, 89.2, 89.0, 89.1, 88.9, 89.0, 88.8, 88.4, 88.1];

/** The demo history spans this many days, ending on the current day. */
export const DEMO_SPAN = ROWS.length;

const now = () => new Date().toISOString();

export function defaultSettings(startDate = today()): Settings {
  return {
    targets: { kcal: 1850, protein: 180, fat: 56, carbs: 155 },
    rotation: ['A', 'C', 'B', 'A', 'C', 'B', 'B'],
    latteDefault: 'semi',
    units: 'kg',
    len: 'cm',
    startWeight: 90,
    startBF: 24,
    goalBF: 15,
    startDate,
    stepTarget: 14000,
    foods: {},
    customFoods: [],
    updatedAt: now(),
  };
}

/** A fresh account: real start date, nothing logged. */
export function emptyState(startDate = today()): PersistedState {
  return {
    settings: defaultSettings(startDate),
    days: {},
    weighIns: [],
    measurements: [],
  };
}

/**
 * The demo history from the original design, rebased so it ends on `todayKey`.
 * Offered in Setup so the charts and checkpoint have something to show before
 * you have logged eleven real days.
 */
export function demoState(todayKey = today()): PersistedState {
  const startDate = addDays(todayKey, -(DEMO_SPAN - 1));
  const settings = defaultSettings(startDate);
  const stamp = now();
  const days: Record<string, DayLog> = {};

  // The first flex day in the window gets the shorter menu, later ones the longer.
  let seenFlex = 0;

  for (const [offset, ticked, steps, strength] of ROWS) {
    const key = addDays(startDate, offset);
    const dow = dowIndex(key);
    const day: DayLog = {
      steps, strength, swaps: {}, done: [], manual: [], updatedAt: stamp,
    };

    if (dow === 6) {
      const src = seenFlex === 0 ? FLEX_A : FLEX_B;
      seenFlex += 1;
      day.manual = src.map(([name, kcal, p, f, c], i) => ({
        id: `${key}-${i}`,
        name,
        m: [kcal, p, f, c] as Macro,
      }));
    } else {
      day.done = TEMPLATES[settings.rotation[dow]].meals.slice(0, ticked).map((m) => m.id);
    }
    days[key] = day;
  }

  // Weigh-ins stop the day before today, leaving this morning to log.
  const weighIns = WEIGHTS.map((kg, i) => ({
    date: addDays(startDate, i),
    kg,
    updatedAt: stamp,
  }));

  return {
    settings,
    days,
    weighIns,
    measurements: [
      { date: startDate, waistCm: 92.0, updatedAt: stamp },
      { date: addDays(startDate, 7), waistCm: 90.8, updatedAt: stamp },
    ],
  };
}
