import type { ReactNode } from 'react';
import { useApp } from '../state/store';
import { C, FONT } from '../theme';
import { addDays, diffDays } from '../domain/dates';
import { blockStart, currentBlock, series } from '../domain/selectors';
import { ln, wt } from '../domain/units';
import type { TrendPoint } from '../domain/types';

const W = 358, H = 212, L = 4, R = 40, TOP = 16, BOT = 26;

/**
 * Daily weigh-ins as dots against the 7-day rolling mean as a line, over the
 * current 14-day block. The first 9 days are shaded because that drop is water
 * and glycogen rather than fat, and the mean is drawn faintly until its window
 * fills so a provisional trend never looks settled.
 */
export function TrendChart({
  signalColor,
  rawDotWeight,
}: {
  signalColor: string;
  rawDotWeight: number;
}) {
  const { data, ui, today } = useApp();
  const raw = Math.max(0.15, Math.min(1, rawDotWeight));
  const all = series(data);
  if (!all.length) return null;

  const bs = blockStart(data, currentBlock(data, today));
  const x = (key: string) => L + (diffDays(bs, key) / 13) * (W - L - R);

  const inWindow = all.filter((p) => {
    const d = diffDays(bs, p.date);
    return d >= 0 && d <= 13;
  });
  if (!inWindow.length) return null;

  const vals = inWindow.flatMap((p) => [p.kg, p.avg]);
  const lo = Math.floor((Math.min(...vals) - 0.28) * 2) / 2;
  const hi = Math.ceil((Math.max(...vals) + 0.28) * 2) / 2;
  const y = (v: number) => TOP + ((hi - v) / (hi - lo)) * (H - TOP - BOT);

  const g: ReactNode[] = [];

  // Water/glycogen band across the first 9 days of the block.
  const bx = x(bs);
  g.push(
    <rect key="band" x={bx} y={TOP} width={x(addDays(bs, 8)) - bx} height={H - TOP - BOT} rx={8} fill={C.band} />,
    <text key="bandlab" x={bx + 9} y={TOP + 13} fill="#B0A99E" fontSize={9} fontFamily={FONT.mono}>
      water · glycogen
    </text>,
  );

  // Half-unit gridlines with right-hand labels.
  for (let v = lo; v <= hi + 1e-6; v += 0.5) {
    g.push(
      <line key={`g${v}`} x1={L} x2={W - R + 3} y1={y(v)} y2={y(v)} stroke="#EDE8E0" strokeWidth={1} />,
      <text key={`gt${v}`} x={W - R + 8} y={y(v) + 3.6} fill={C.faint} fontSize={9.5} fontFamily={FONT.mono}>
        {wt(data, v).toFixed(1)}
      </text>,
    );
  }

  // Checkpoint marker at the end of the block.
  const cx = x(addDays(bs, 13));
  g.push(
    <line key="cp" x1={cx} x2={cx} y1={TOP} y2={H - BOT} stroke="#DDD6CB" strokeWidth={1} strokeDasharray="2 4" />,
    <text key="cpl" x={cx - 4} y={TOP + 13} fill={C.faint} fontSize={9} textAnchor="end" fontFamily={FONT.mono}>
      check
    </text>,
  );

  for (const d of [1, 4, 7, 10, 14]) {
    g.push(
      <text
        key={`x${d}`}
        x={x(addDays(bs, d - 1))}
        y={H - 8}
        fill={C.faint}
        fontSize={9.5}
        textAnchor="middle"
        fontFamily={FONT.mono}
      >
        {d}
      </text>,
    );
  }

  for (const p of inWindow) {
    g.push(<circle key={`d${p.date}`} cx={x(p.date)} cy={y(p.kg)} r={2.8} fill="#B4ACA1" opacity={raw} />);
  }

  const path = (pts: TrendPoint[]) =>
    pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)} ${y(p.avg).toFixed(1)}`).join(' ');

  const prov = inWindow.filter((p) => p.prov);
  const full = inWindow.filter((p) => !p.prov);

  if (prov.length > 1) {
    g.push(
      <path
        key="prov"
        d={path(prov)}
        fill="none"
        stroke={signalColor}
        strokeWidth={1.75}
        opacity={0.34}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ animation: 'cutFade .8s ease-out' }}
      />,
    );
  }

  // Bridge the last provisional point into the settled line so there is no gap.
  const bridge = prov.length && full.length ? [prov[prov.length - 1], ...full] : full;
  if (bridge.length > 1) {
    g.push(
      <path
        key="full"
        d={path(bridge)}
        fill="none"
        stroke={signalColor}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={100}
        style={{ strokeDasharray: 100, animation: 'cutDraw 1.15s cubic-bezier(.35,0,.2,1)' }}
      />,
    );
  }

  const last = inWindow[inWindow.length - 1];
  g.push(
    <line
      key="lead"
      x1={x(last.date)} x2={W - R + 3} y1={y(last.avg)} y2={y(last.avg)}
      stroke={signalColor} strokeWidth={1} opacity={0.4} strokeDasharray="2 4"
    />,
    <circle key="end2" cx={x(last.date)} cy={y(last.avg)} r={8} fill={signalColor} opacity={0.16} />,
    <circle
      key="end" cx={x(last.date)} cy={y(last.avg)} r={4}
      fill={signalColor} stroke={C.card} strokeWidth={1.5}
    />,
  );

  // Waist overlay rides its own scale — it shares the chart, not the axis.
  if (ui.waistOn) {
    const ms = data.measurements.filter((m) => {
      const d = diffDays(bs, m.date);
      return d >= 0 && d <= 13;
    });
    if (ms.length) {
      const wv = ms.map((m) => m.waistCm);
      const wlo = Math.min(...wv) - 1.2;
      const whi = Math.max(...wv) + 1.2;
      const wy = (v: number) => TOP + ((whi - v) / (whi - wlo)) * (H - TOP - BOT);

      if (ms.length > 1) {
        g.push(
          <path
            key="waist"
            fill="none"
            stroke={C.muted2}
            strokeWidth={1.75}
            strokeDasharray="5 4"
            strokeLinecap="round"
            d={ms.map((m, i) => `${i ? 'L' : 'M'}${x(m.date).toFixed(1)} ${wy(m.waistCm).toFixed(1)}`).join(' ')}
          />,
        );
      }
      for (const m of ms) {
        g.push(
          <rect
            key={`wq${m.date}`}
            x={x(m.date) - 3} y={wy(m.waistCm) - 3} width={6} height={6} rx={1.5}
            fill={C.card} stroke={C.muted} strokeWidth={1.5}
          />,
          <text
            key={`wl${m.date}`}
            x={x(m.date) + 8} y={wy(m.waistCm) + 3.4}
            fill={C.muted2} fontSize={9.5} fontFamily={FONT.mono}
          >
            {ln(data, m.waistCm).toFixed(1)}
          </text>,
        );
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width="100%"
      style={{ display: 'block', overflow: 'visible' }}
      role="img"
      aria-label="Weight trend: daily readings as dots, seven-day rolling average as a line"
    >
      {g}
    </svg>
  );
}
