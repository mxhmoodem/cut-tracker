/** Rounded, thousands-separated, using a true minus sign rather than a hyphen. */
export function n(v: number): string {
  const s = String(Math.abs(Math.round(v))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (v < 0 ? '−' : '') + s;
}

/** Always-signed fixed-point, e.g. `+0.4` / `−0.4`. */
export function sg(v: number, d = 1): string {
  const t = Math.abs(v).toFixed(d);
  return (v < 0 ? '−' : '+') + t;
}

export const pct = (frac: number) => `${(frac * 100).toFixed(1)}%`;
