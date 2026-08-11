import { DOW, MON } from './plan';

/** All date maths runs in UTC so day boundaries never shift with the timezone. */
export function dt(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function ks(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(key: string, n: number): string {
  const d = dt(key);
  d.setUTCDate(d.getUTCDate() + n);
  return ks(d);
}

/** Whole days from `a` to `b`; negative when `b` is earlier. */
export function diffDays(a: string, b: string): number {
  return Math.round((dt(b).getTime() - dt(a).getTime()) / 86400000);
}

/** Monday-first weekday index, 0–6. */
export function dowIndex(key: string): number {
  return (dt(key).getUTCDay() + 6) % 7;
}

/** `4 Aug` */
export function fdate(key: string): string {
  const d = dt(key);
  return `${d.getUTCDate()} ${MON[d.getUTCMonth()]}`;
}

/** `Tue 4 Aug` */
export function flong(key: string): string {
  return `${DOW[dowIndex(key)]} ${fdate(key)}`;
}
