/** `[kcal, protein, fat, carbs]` — the shape every macro total uses. */
export type Macro = [number, number, number, number];

export type TemplateId = 'A' | 'B' | 'C';
export type SwapGroupId = 'carb' | 'lean' | 'dairy' | 'latte';
export type Strength = 'held' | 'lost' | null;
export type WeightUnit = 'kg' | 'lb';
export type LengthUnit = 'cm' | 'in';
export type ScreenId = 'today' | 'weigh' | 'progress' | 'log' | 'setup';

export interface SwapMember {
  id: string;
  name: string;
  /** Serving description, e.g. `100 g`. Scaled by a component's `u`. */
  per: string;
  m: Macro;
  /** Servings per day this member may not exceed. */
  cap?: number;
}

export interface SwapGroup {
  name: string;
  members: SwapMember[];
}

/** A component with fixed macros — not swappable. */
export interface FixedComp {
  id: string;
  name: string;
  amt: string;
  m: Macro;
}

/** A component drawn from a swap group, optionally scaled by `u` servings. */
export interface SwapComp {
  id: string;
  g: SwapGroupId;
  /** Default member id when the day carries no swap. */
  mem: string;
  u?: number;
}

export type Comp = FixedComp | SwapComp;

export const isSwapComp = (c: Comp): c is SwapComp => 'g' in c;

/** A component resolved against a specific day's swaps. */
export interface ResolvedComp {
  id: string;
  name: string;
  amt: string;
  m: Macro;
  /** True when this slot can be swapped — drives the tap target. */
  sw: boolean;
  g?: SwapGroupId;
  u?: number;
  memId?: string;
}

export interface Meal {
  id: string;
  slot: string;
  note?: string;
  comps: Comp[];
}

export interface Template {
  id: TemplateId;
  kind: 'Training' | 'Rest';
  sub: string;
  meals: Meal[];
}

export interface ManualEntry {
  id: string;
  name: string;
  m: Macro;
}

/**
 * Every synced row carries the ISO timestamp of its last local edit.
 * Sync resolves conflicts per row by taking the later `updatedAt`.
 */
export interface Synced {
  updatedAt: string;
}

export interface DayLog extends Synced {
  steps: number;
  strength: Strength;
  /** component id -> swap member id, for this day only. */
  swaps: Record<string, string>;
  /** ids of meals ticked off. */
  done: string[];
  /** free-text entries, used on flex days. */
  manual: ManualEntry[];
}

export interface WeighIn extends Synced {
  date: string;
  kg: number;
}

export interface Measurement extends Synced {
  date: string;
  waistCm: number;
}

export interface Targets {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

/** Name, serving and macros — everything that makes one food different from another. */
export interface FoodValue {
  name: string;
  /** Serving description, e.g. `100 g`. */
  per: string;
  m: Macro;
}

/**
 * Your numbers for a food the plan ships. Brands differ — the plan's figures are
 * a starting point, not a fact — so any of the three may be replaced.
 *
 * Stored against a key from `domain/foods.ts`, never against a template's
 * component id, so one edit covers every meal the item appears in.
 */
export type FoodEdit = Partial<FoodValue>;

/** A food you added yourself, offered alongside the plan's own in its swap group. */
export interface CustomFood extends FoodValue {
  id: string;
  g: SwapGroupId;
}

export interface Settings extends Synced {
  targets: Targets;
  /** Template per weekday, Monday-first. Index 6 (Sunday) is the flex day. */
  rotation: TemplateId[];
  latteDefault: string;
  units: WeightUnit;
  len: LengthUnit;
  startWeight: number;
  startBF: number;
  goalBF: number;
  startDate: string;
  stepTarget: number;
  /** Brand edits to the plan's foods, keyed by `domain/foods.ts` food key. */
  foods: Record<string, FoodEdit>;
  /** Foods added by hand, in the order they were added. */
  customFoods: CustomFood[];
}

export interface PersistedState {
  settings: Settings;
  days: Record<string, DayLog>;
  weighIns: WeighIn[];
  measurements: Measurement[];
}

/** Where a save has got to, for the Save bar. */
export type SyncPhase = 'local' | 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  /** ISO timestamp of the last fully successful save. */
  lastSyncAt: string | null;
  /** Rows this device is holding that the server has not accepted. */
  pending: number;
  error: string | null;
}

/** Which component the swap sheet is open for. */
export interface SwapTarget {
  compId: string;
  mealId: string;
  date: string;
}

/** What the food editor in Setup is open on: an existing food, or a new one. */
export interface FoodTarget {
  /** Food key being edited; null when adding a food to `g`. */
  key: string | null;
  /** Swap group a new food joins. */
  g?: SwapGroupId;
}

/** The manual-entry form on a flex day. */
export interface ManualInput {
  n: string;
  k: string;
  p: string;
  f: string;
  c: string;
}

export interface UiState {
  screen: ScreenId;
  /** Which day the Today screen is showing. */
  date: string;
  swap: SwapTarget | null;
  food: FoodTarget | null;
  /** 14-day block index on the Log screen. */
  block: number;
  waistOn: boolean;
  /** Selected day on the Log screen. */
  sel: string | null;
  wIn: string;
  waistIn: string;
  stepsIn: string;
  mIn: ManualInput;
}

/** A day with its 7-day rolling mean attached. */
export interface TrendPoint {
  date: string;
  kg: number;
  avg: number;
  /** True until the window holds a full 7 readings. */
  prov: boolean;
  n: number;
}

/**
 * Read-only stand-in for a day with nothing logged. Never persisted — writes go
 * through `patchDay`, which spreads this and stamps a fresh `updatedAt`.
 */
export const EMPTY_DAY: DayLog = {
  steps: 0,
  strength: null,
  swaps: {},
  done: [],
  manual: [],
  updatedAt: '1970-01-01T00:00:00.000Z',
};
