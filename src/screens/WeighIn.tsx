import { useApp } from '../state/store';
import { C, FONT } from '../theme';
import { diffDays, fdate, flong } from '../domain/dates';
import { sg } from '../domain/format';
import { dayNum, series, weeklyRate } from '../domain/selectors';
import { ln, lu, toCm, toKg, wt, wu } from '../domain/units';
import { Card, CardHead, CardLabel, Mono, Note } from '../components/ui';
import { TrendChart } from '../components/TrendChart';

export function WeighIn({
  signalColor,
  rawDotWeight,
}: {
  signalColor: string;
  rawDotWeight: number;
}) {
  const { data, ui, setUi, setWeighIn, setMeasurement, today } = useApp();
  const set = data.settings;
  const pts = series(data);
  const last = pts.length ? pts[pts.length - 1] : null;
  const rate = weeklyRate(data);

  const todayW = data.weighIns.find((w) => w.date === today);
  const placeholder = todayW
    ? wt(data, todayW.kg).toFixed(1)
    : last
      ? wt(data, last.kg).toFixed(1)
      : '90.0';

  const bump = (delta: number) => {
    const base = parseFloat(ui.wIn) || parseFloat(placeholder) || 90;
    setUi({ wIn: (base + delta).toFixed(1) });
  };

  const logWeight = () => {
    const val = parseFloat(ui.wIn);
    if (Number.isNaN(val)) return;
    setWeighIn(today, Math.round(toKg(data, val) * 100) / 100);
    setUi({ wIn: '' });
  };

  const lastM = data.measurements.length ? data.measurements[data.measurements.length - 1] : null;
  const dueIn = lastM ? 7 - diffDays(lastM.date, today) : 0;

  const logWaist = () => {
    const val = parseFloat(ui.waistIn);
    if (Number.isNaN(val)) return;
    setMeasurement(today, Math.round(toCm(data, val) * 10) / 10);
    setUi({ waistIn: '' });
  };

  // The note changes as the early water loss works through.
  const dn = dayNum(data, today);
  const waterNote =
    dn <= 4
      ? 'Days 1 to 4. Most of this drop is glycogen and the water bound to it. Do not read it as fat.'
      : dn <= 9
        ? 'Days 5 to 9 usually flatten while water refills the space fat left. The line under the dots is still moving.'
        : 'Days 1 to 9 were water and glycogen, shaded on the chart. Read the slope from day 10 onward.';

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 20px' }}>
      <div style={{ paddingTop: 18 }}>
        <div
          style={{
            fontFamily: FONT.display, fontSize: 24, fontWeight: 600, letterSpacing: '-.02em',
          }}
        >
          Weigh-in
        </div>
        <div style={{ fontSize: 12.5, color: C.muted2, marginTop: 4, textWrap: 'pretty' }}>
          First thing, after the bathroom, before food or water.
        </div>
      </div>

      <Card style={{ padding: '18px 16px 16px' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 14, padding: '0 2px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <span style={{ width: 16, height: 3, borderRadius: 2, background: signalColor }} />
              <span style={{ fontSize: 11, fontWeight: 500, color: C.muted }}>7-day average</span>
            </div>
            <div
              style={{
                fontFamily: FONT.mono, fontSize: 52, lineHeight: 0.98, fontWeight: 500,
                letterSpacing: '-.05em', fontVariantNumeric: 'tabular-nums', marginTop: 9,
                // An em dash at 52px reads as a slab, so mute it when empty.
                color: last ? C.ink : C.ghost2,
              }}
            >
              {last ? wt(data, last.avg).toFixed(2) : '—'}
            </div>
          </div>
          <div
            style={{
              flex: 1, paddingBottom: 6, fontFamily: FONT.mono,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <div style={{ fontSize: 11.5, color: C.text2 }}>
              {last
                ? `${sg(wt(data, last.avg) - wt(data, set.startWeight), 2)} ${wu(data)} from ${wt(data, set.startWeight).toFixed(1)}`
                : 'no readings yet'}
            </div>
            <div style={{ fontSize: 11.5, color: C.muted3, marginTop: 5 }}>
              {rate == null
                ? 'trend needs 7 readings'
                : `${wt(data, rate).toFixed(2)} ${wu(data)} / week`}
            </div>
            <div style={{ fontSize: 11, color: C.faint2, marginTop: 5 }}>
              {last?.prov ? `provisional · ${last.n} of 7 readings` : `${pts.length} readings`}
            </div>
          </div>
        </div>

        <div style={{ marginTop: 14 }}>
          {pts.length ? (
            <TrendChart signalColor={signalColor} rawDotWeight={rawDotWeight} />
          ) : (
            <div
              style={{
                height: 212, borderRadius: 14, background: C.band, display: 'grid',
                placeItems: 'center', padding: '0 28px', textAlign: 'center',
                fontSize: 12.5, lineHeight: 1.5, color: C.muted2, textWrap: 'pretty',
              }}
            >
              Log your first morning below. The trend line appears once there are
              seven readings to average.
            </div>
          )}
        </div>

        <div
          style={{
            marginTop: 12, display: 'flex', gap: 14,
            alignItems: 'center', flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#BBB4AA' }} />
            <span style={{ fontSize: 11, color: C.muted3 }}>Daily · noise</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 16, height: 3, borderRadius: 2, background: signalColor }} />
            <span style={{ fontSize: 11, color: C.text2 }}>7-day mean · signal</span>
          </div>
          <button
            type="button"
            onClick={() => setUi({ waistOn: !ui.waistOn })}
            aria-pressed={ui.waistOn}
            className="fr"
            style={{
              marginLeft: 'auto', height: 44, padding: '0 14px',
              background: ui.waistOn ? C.ink : C.card,
              border: `1px solid ${ui.waistOn ? C.ink : C.borderStrong}`,
              borderRadius: 13, color: ui.waistOn ? C.cream : C.muted,
              fontSize: 12, fontWeight: 500, cursor: 'pointer',
            }}
          >
            {ui.waistOn ? 'Waist on' : 'Show waist'}
          </button>
        </div>
      </Card>

      <Note style={{ padding: '14px 16px', lineHeight: 1.55 }}>{waterNote}</Note>

      <Card pad>
        <CardHead
          label={todayW ? 'Logged this morning' : 'Log this morning'}
          meta={`${flong(today)} · ${wu(data)}`}
        />

        <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
          <button
            type="button" onClick={() => bump(-0.1)} aria-label="Down 0.1"
            className="fr hov-arrow" style={stepper}
          >
            −
          </button>
          <input
            className="inp"
            value={ui.wIn}
            onChange={(e) => setUi({ wIn: e.target.value })}
            inputMode="decimal"
            placeholder={placeholder}
            aria-label="Morning weight"
            style={{
              flex: 1, minWidth: 0, height: 60, textAlign: 'center', background: C.inputBg,
              border: `1px solid ${C.border}`, borderRadius: 15, fontFamily: FONT.mono,
              fontSize: 27, fontWeight: 500, letterSpacing: '-.02em',
              fontVariantNumeric: 'tabular-nums', color: C.ink,
            }}
          />
          <button
            type="button" onClick={() => bump(0.1)} aria-label="Up 0.1"
            className="fr hov-arrow" style={stepper}
          >
            +
          </button>
        </div>

        <button
          type="button"
          onClick={logWeight}
          className="fr hov-dark"
          style={{
            width: '100%', height: 52, marginTop: 10, background: C.ink, color: C.cream,
            border: 0, borderRadius: 15, fontSize: 14, fontWeight: 600, cursor: 'pointer',
          }}
        >
          {todayW ? 'Update weight' : 'Log weight'}
        </button>

        <div style={{ marginTop: 18, paddingTop: 16, borderTop: `1px solid ${C.line}` }}>
          <div
            style={{
              display: 'flex', justifyContent: 'space-between',
              alignItems: 'baseline', gap: 10,
            }}
          >
            <CardLabel>Waist, at navel</CardLabel>
            <Mono size={11} color={C.faint2}>
              {lastM
                ? `${ln(data, lastM.waistCm).toFixed(1)} ${lu(data)} on ${fdate(lastM.date)}${dueIn > 0 ? ` · next in ${dueIn}d` : ' · due'}`
                : 'not measured'}
            </Mono>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
            <input
              className="inp"
              value={ui.waistIn}
              onChange={(e) => setUi({ waistIn: e.target.value })}
              inputMode="decimal"
              placeholder={lastM ? ln(data, lastM.waistCm).toFixed(1) : '92.0'}
              aria-label="Waist measurement"
              style={{
                flex: 1, minWidth: 0, height: 48, background: C.inputBg,
                border: `1px solid ${C.border}`, borderRadius: 13, padding: '0 14px',
                fontFamily: FONT.mono, fontSize: 15,
                fontVariantNumeric: 'tabular-nums', color: C.ink,
              }}
            />
            <button
              type="button"
              onClick={logWaist}
              className="fr hov-tint"
              style={{
                height: 48, padding: '0 20px', background: C.tint, border: 0, borderRadius: 13,
                color: C.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer',
              }}
            >
              Log
            </button>
          </div>
        </div>
      </Card>
    </section>
  );
}

const stepper = {
  width: 54,
  height: 60,
  background: C.inputBg,
  border: `1px solid ${C.border}`,
  borderRadius: 15,
  color: C.muted,
  fontSize: 19,
  cursor: 'pointer' as const,
};
