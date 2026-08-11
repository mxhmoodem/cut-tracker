import { useApp } from '../state/store';
import { C, CARD_SHADOW, FONT } from '../theme';
import { BLOCK_DAYS, PLAN_DAYS } from '../domain/plan';
import { addDays, fdate } from '../domain/dates';
import { n, sg } from '../domain/format';
import { adherence, dayNum, projDate, series, weeklyRate } from '../domain/selectors';
import { ln, lu, wt, wu } from '../domain/units';
import { Card, CardLabel, Mono } from '../components/ui';
import { ImageSlot } from '../components/ImageSlot';

/** Share of lost weight assumed to be fat rather than lean mass. */
const FAT_FRACTION = 0.65;

/** Full-scale of the rate gauge, in kg/week. */
const GAUGE_MAX = 2.0;

/** The rate band the plan targets, in kg/week. */
const ZONE = [0.7, 1.0] as const;

export function Progress() {
  const { data, today } = useApp();
  const set = data.settings;
  const pts = series(data);
  const last = pts.length ? pts[pts.length - 1] : null;
  const rate = weeklyRate(data);
  const dn = dayNum(data, today);

  const trendKg = last ? last.avg : set.startWeight;
  const lostKg = set.startWeight - trendKg;
  const leanKg = set.startWeight * (1 - set.startBF / 100);
  const startFat = set.startWeight - leanKg;
  const fatNow = Math.max(0, startFat - lostKg * FAT_FRACTION);
  const bfNow = trendKg > 0 ? (fatNow / trendKg) * 100 : set.startBF;
  const goalKg = leanKg / (1 - set.goalBF / 100);

  const waistDelta =
    data.measurements.length > 1
      ? data.measurements[data.measurements.length - 1].waistCm - data.measurements[0].waistCm
      : 0;

  const stats = [
    { k: 'Body fat', v: `${bfNow.toFixed(1)}%`, sub: 'modelled' },
    { k: 'Waist', v: sg(ln(data, waistDelta), 1), sub: `${lu(data)} at navel` },
    { k: 'Weeks in', v: (dn / 7).toFixed(1), sub: 'of 12' },
    { k: 'To goal', v: wt(data, Math.max(0, trendKg - goalKg)).toFixed(1), sub: `${wu(data)} left` },
    { k: 'Goal weight', v: wt(data, goalKg).toFixed(1), sub: 'at 15% bf' },
    { k: 'Adherence', v: `${adherence(data)}%`, sub: 'meals ticked' },
  ];

  // Checkpoints land every 14 days; nothing is acted on until one locks.
  const cpIdx = Math.max(1, Math.ceil(dn / BLOCK_DAYS));
  const cpDay = cpIdx * BLOCK_DAYS;
  const cpDate = addDays(set.startDate, cpDay - 1);
  const locked = dn >= cpDay;

  const verdict = rate == null ? null : rate < ZONE[0] ? 'slow' : rate > ZONE[1] ? 'fast' : 'ok';
  const cpVerdict =
    verdict === 'ok' ? 'On track. Hold everything where it is.'
      : verdict === 'slow' ? 'Slow. Cut 150 kcal from carbs.'
        : verdict === 'fast' ? 'Fast. Add 150 kcal back to carbs.'
          : 'Not enough readings for a trend yet.';

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 20px' }}>
      <div style={{ paddingTop: 18, display: 'flex', alignItems: 'flex-end', gap: 14 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 11.5, color: C.muted2 }}>
            {`Progress · day ${dn} of ${PLAN_DAYS}`}
          </div>
          <div
            style={{
              fontFamily: FONT.mono, fontSize: 54, lineHeight: 0.98, fontWeight: 500,
              letterSpacing: '-.05em', fontVariantNumeric: 'tabular-nums', marginTop: 8,
            }}
          >
            {wt(data, trendKg).toFixed(1)}
          </div>
          <div style={{ fontSize: 11.5, color: C.muted3, marginTop: 6 }}>
            {`Trend weight, ${wu(data)}`}
          </div>
        </div>
        <div style={{ textAlign: 'right', paddingBottom: 4 }}>
          <div
            style={{
              fontFamily: FONT.mono, fontSize: 26, lineHeight: 1, fontWeight: 500,
              letterSpacing: '-.03em', fontVariantNumeric: 'tabular-nums',
            }}
          >
            {sg(-wt(data, lostKg), 1)}
          </div>
          <div style={{ fontSize: 11.5, color: C.muted3, marginTop: 7 }}>lost</div>
        </div>
      </div>

      {/* --- stat grid --- */}
      <div
        style={{
          background: C.card, borderRadius: 18, overflow: 'hidden', display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr', boxShadow: CARD_SHADOW,
        }}
      >
        {stats.map((s) => (
          <div
            key={s.k}
            style={{
              padding: '14px 10px 15px 14px',
              borderRight: `1px solid ${C.line}`,
              borderBottom: `1px solid ${C.line}`,
            }}
          >
            <div style={{ fontSize: 11, color: C.muted3, minHeight: 26 }}>{s.k}</div>
            <div
              style={{
                fontFamily: FONT.mono, fontSize: 20, fontWeight: 500, letterSpacing: '-.02em',
                fontVariantNumeric: 'tabular-nums', marginTop: 4,
              }}
            >
              {s.v}
            </div>
            <div style={{ fontSize: 10.5, color: C.faint2, marginTop: 4 }}>{s.sub}</div>
          </div>
        ))}
      </div>

      {/* --- checkpoint gauge --- */}
      <Card>
        <div
          style={{
            padding: '15px 16px', borderBottom: `1px solid ${C.line}`, display: 'flex',
            justifyContent: 'space-between', alignItems: 'center', gap: 8,
          }}
        >
          <CardLabel>{`Checkpoint ${cpIdx} · day ${cpDay}`}</CardLabel>
          <div
            style={{
              fontSize: 11, background: C.tint, padding: '5px 10px',
              borderRadius: 11, color: C.text3,
            }}
          >
            {locked ? 'Reading now' : `Provisional, locks ${fdate(cpDate)}`}
          </div>
        </div>

        <div style={{ padding: 16 }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
            <div
              style={{
                fontFamily: FONT.mono, fontSize: 38, lineHeight: 0.9, fontWeight: 500,
                letterSpacing: '-.04em', fontVariantNumeric: 'tabular-nums',
              }}
            >
              {rate == null ? '—' : wt(data, rate).toFixed(2)}
            </div>
            <div style={{ fontSize: 11.5, color: C.muted3, paddingBottom: 3, lineHeight: 1.5 }}>
              {`${wu(data)} / week`}
              <br />
              {`expected ${wt(data, ZONE[0]).toFixed(1)} – ${wt(data, ZONE[1]).toFixed(1)}`}
            </div>
          </div>

          <div style={{ position: 'relative', height: 40, marginTop: 16 }}>
            <div
              style={{
                position: 'absolute', left: 0, right: 0, top: 12, height: 6,
                borderRadius: 3, background: C.track,
              }}
            />
            <div
              style={{
                position: 'absolute', top: 12, height: 6, borderRadius: 3, background: '#DCD5C9',
                left: `${((ZONE[0] / GAUGE_MAX) * 100).toFixed(1)}%`,
                width: `${(((ZONE[1] - ZONE[0]) / GAUGE_MAX) * 100).toFixed(1)}%`,
              }}
            />
            {[0, 0.5, 1.0, 1.5, 2.0].map((t) => (
              <div
                key={t}
                style={{
                  position: 'absolute', top: 26, fontFamily: FONT.mono, fontSize: 10,
                  color: C.faint2, fontVariantNumeric: 'tabular-nums',
                  transform: 'translateX(-50%)', left: `${((t / GAUGE_MAX) * 100).toFixed(1)}%`,
                }}
              >
                {t.toFixed(1)}
              </div>
            ))}
            <div
              style={{
                position: 'absolute', top: 4, height: 22, width: 3, borderRadius: 2,
                background: C.ink,
                left: `${(Math.max(0, Math.min(1, (rate ?? 0) / GAUGE_MAX)) * 100).toFixed(1)}%`,
                transition: 'left .55s cubic-bezier(.2,.75,.2,1)',
              }}
            />
          </div>

          <div
            style={{
              fontSize: 14.5, fontWeight: 500, lineHeight: 1.45,
              marginTop: 14, textWrap: 'pretty',
            }}
          >
            {cpVerdict}
          </div>
          <div
            style={{
              fontSize: 12.5, lineHeight: 1.55, color: C.muted2,
              marginTop: 7, textWrap: 'pretty',
            }}
          >
            {locked
              ? 'Read from the 7-day mean only. Change one thing, then wait 14 days.'
              : `Nothing changes until day ${cpDay}. Days 1 to 9 were water, which still inflates this number.`}
          </div>
        </div>
      </Card>

      {/* --- projection --- */}
      <Card pad>
        <CardLabel>Projection to sub-15%</CardLabel>
        <div
          style={{
            fontFamily: FONT.display, fontSize: 30, fontWeight: 600,
            letterSpacing: '-.025em', marginTop: 9,
          }}
        >
          {rate && rate > 0 ? projDate(trendKg, goalKg, rate, today) : 'Needs a trend'}
        </div>
        <Mono size={11.5} color={C.muted} style={{ display: 'block', marginTop: 7 }}>
          {rate && rate > 0
            ? `${((trendKg - goalKg) / rate).toFixed(1)} weeks at ${wt(data, rate).toFixed(2)} ${wu(data)}/wk`
            : 'log 7 mornings to project'}
        </Mono>
        <Mono size={11.5} color={C.faint} style={{ display: 'block', marginTop: 5 }}>
          {`at 0.85 ${wu(data)}/wk: ${projDate(trendKg, goalKg, 0.85, today)}`}
        </Mono>

        <div
          style={{
            marginTop: 15, paddingTop: 14, borderTop: `1px solid ${C.line}`, display: 'flex',
            justifyContent: 'space-between', gap: 10, alignItems: 'baseline',
          }}
        >
          <div style={{ fontSize: 11.5, color: C.muted3 }}>Week 8 refeed</div>
          <Mono size={11.5} color={C.text2}>
            {`${fdate(addDays(set.startDate, 49))} · ${n(2700)} kcal, 5–7 days`}
          </Mono>
        </div>
      </Card>

      {/* --- photos --- */}
      <div>
        <CardLabel style={{ padding: '4px 2px 10px' }}>Photos</CardLabel>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
          <div>
            <div style={photoFrame}>
              <ImageSlot id="cut-photo-day-1" placeholder="day 1" />
            </div>
            <div style={photoCaption}>{`Day 1 · ${fdate(set.startDate)}`}</div>
          </div>
          <div>
            <div style={photoFrame}>
              <ImageSlot id="cut-photo-latest" placeholder="latest" />
            </div>
            <div style={photoCaption}>{`Day ${dn} · ${fdate(today)}`}</div>
          </div>
        </div>
      </div>
    </section>
  );
}

const photoFrame = {
  position: 'relative' as const,
  height: 180,
  borderRadius: 16,
  overflow: 'hidden' as const,
  background: C.chip,
};

const photoCaption = { fontSize: 11, color: C.muted3, marginTop: 8 };
