import { withSplitLattes } from '../domain/plan';
import type {
  CustomFood, DayLog, FoodEdit, ManualEntry, Measurement, Settings, Strength, TemplateId, WeighIn,
} from '../domain/types';

/* Postgres row shapes, snake_case as they come back from PostgREST. */

export interface SettingsRow {
  user_id: string;
  targets: Settings['targets'];
  rotation: TemplateId[];
  latte_default: string;
  units: Settings['units'];
  len: Settings['len'];
  start_weight: number;
  start_bf: number;
  goal_bf: number;
  start_date: string;
  step_target: number;
  /** Null on a row written before the foods migration. */
  foods: Record<string, FoodEdit> | null;
  custom_foods: CustomFood[] | null;
  updated_at: string;
}

export interface DayRow {
  user_id: string;
  date: string;
  steps: number;
  strength: Strength;
  swaps: Record<string, string>;
  done: string[];
  manual: ManualEntry[];
  updated_at: string;
}

export interface WeighInRow {
  user_id: string;
  date: string;
  kg: number;
  updated_at: string;
}

export interface MeasurementRow {
  user_id: string;
  date: string;
  waist_cm: number;
  updated_at: string;
}

/* Postgres returns numerics as strings when they exceed JS-safe precision; the
 * values here never do, but coercing keeps the domain strictly numeric. */
const num = (v: number | string) => (typeof v === 'number' ? v : parseFloat(v));

const iso = (v: string) => new Date(v).toISOString();

/* ---- row -> domain ---- */

export const toSettings = (r: SettingsRow): Settings => ({
  targets: r.targets,
  rotation: r.rotation,
  latteDefault: r.latte_default,
  units: r.units,
  len: r.len,
  startWeight: num(r.start_weight),
  startBF: num(r.start_bf),
  goalBF: num(r.goal_bf),
  startDate: r.start_date,
  stepTarget: num(r.step_target),
  foods: r.foods ?? {},
  customFoods: r.custom_foods ?? [],
  updatedAt: iso(r.updated_at),
});

export const toDay = (r: DayRow): DayLog => ({
  steps: num(r.steps),
  strength: r.strength ?? null,
  swaps: r.swaps ?? {},
  done: withSplitLattes(r.done ?? []),
  manual: r.manual ?? [],
  updatedAt: iso(r.updated_at),
});

export const toWeighIn = (r: WeighInRow): WeighIn => ({
  date: r.date,
  kg: num(r.kg),
  updatedAt: iso(r.updated_at),
});

export const toMeasurement = (r: MeasurementRow): Measurement => ({
  date: r.date,
  waistCm: num(r.waist_cm),
  updatedAt: iso(r.updated_at),
});

/* ---- domain -> row ---- */

export const fromSettings = (s: Settings, userId: string): SettingsRow => ({
  user_id: userId,
  targets: s.targets,
  rotation: s.rotation,
  latte_default: s.latteDefault,
  units: s.units,
  len: s.len,
  start_weight: s.startWeight,
  start_bf: s.startBF,
  goal_bf: s.goalBF,
  start_date: s.startDate,
  step_target: s.stepTarget,
  foods: s.foods ?? {},
  custom_foods: s.customFoods ?? [],
  updated_at: s.updatedAt,
});

export const fromDay = (date: string, d: DayLog, userId: string): DayRow => ({
  user_id: userId,
  date,
  steps: d.steps,
  strength: d.strength,
  swaps: d.swaps,
  done: d.done,
  manual: d.manual,
  updated_at: d.updatedAt,
});

export const fromWeighIn = (w: WeighIn, userId: string): WeighInRow => ({
  user_id: userId,
  date: w.date,
  kg: w.kg,
  updated_at: w.updatedAt,
});

export const fromMeasurement = (m: Measurement, userId: string): MeasurementRow => ({
  user_id: userId,
  date: m.date,
  waist_cm: m.waistCm,
  updated_at: m.updatedAt,
});
