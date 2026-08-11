import type { PersistedState } from './types';

const LB_PER_KG = 2.20462;
const CM_PER_IN = 2.54;

/** kg -> display units. */
export const wt = (s: PersistedState, kg: number): number =>
  s.settings.units === 'lb' ? kg * LB_PER_KG : kg;

/** display units -> kg. */
export const toKg = (s: PersistedState, v: number): number =>
  s.settings.units === 'lb' ? v / LB_PER_KG : v;

export const wu = (s: PersistedState): string => (s.settings.units === 'lb' ? 'lb' : 'kg');

/** cm -> display units. */
export const ln = (s: PersistedState, cm: number): number =>
  s.settings.len === 'in' ? cm / CM_PER_IN : cm;

/** display units -> cm. */
export const toCm = (s: PersistedState, v: number): number =>
  s.settings.len === 'in' ? v * CM_PER_IN : v;

export const lu = (s: PersistedState): string => (s.settings.len === 'in' ? 'in' : 'cm');
