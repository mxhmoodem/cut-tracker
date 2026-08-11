import { useApp } from '../state/store';
import { C, CARD_SHADOW, FONT } from '../theme';
import { BLOCK_DAYS, DOW, TEMPLATES } from '../domain/plan';
import { addDays, diffDays, dowIndex, dt, fdate, flong } from '../domain/dates';
import { n, sg } from '../domain/format';
import {
  adherence, avgSteps, blockStart, consumed, dayNum, dayOf, isFlex, mealMacros, templateIdFor,
} from '../domain/selectors';
import { wt } from '../domain/units';
import { Card, CardLabel, Mono } from '../components/ui';

/** Floor for the step chart's y-axis, so a quiet block still reads honestly. */
const STEP_FLOOR = 16000;
const STEP_CHART_H = 62;

export function Log() {
  const { data, ui, setUi, today } = useApp();
  const set = data.settings;
  const T = set.targets;
  const bi = ui.block;
  const bstart = blockStart(data, bi);

  const cells = Array.from({ length: BLOCK_DAYS }, (_, i) => addDays(bstart, i));
  const stepMax = Math.max(STEP_FLOOR, ...cells.map((c) => dayOf(data, c).steps));

  const selK = ui.sel && cells.includes(ui.sel) ? ui.sel : null;
  const logged = cells.filter((c) => !!data.days[c]);
  const blockWeighIns = data.weighIns.filter((w) => cells.includes(w.date));

  const blockStats = logged.length
    ? [
        { k: 'Adherence', v: `${adherence(data, cells)}%` },
        { k: 'Avg steps', v: n(avgSteps(data, cells)) },
        {
          k: 'Weight',
          v: blockWeighIns.length > 1
            ? sg(wt(data, blockWeighIns[blockWeighIns.length - 1].kg - blockWeighIns[0].kg), 1)
            : '—',
        },
      ]
    : [{ k: 'Adherence', v: '—' }, { k: 'Avg steps', v: '—' }, { k: 'Weight', v: '—' }];

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 20px' }}>
      {/* --- block nav --- */}
      <div
        style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          gap: 10, paddingTop: 18,
        }}
      >
        <div>
          <div
            style={{
              fontFamily: FONT.display, fontSize: 22, fontWeight: 600, letterSpacing: '-.02em',
            }}
          >
            {`Block ${bi + 1}`}
          </div>
          <div
            style={{
              fontSize: 11.5, color: C.muted2, marginTop: 4,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {`Days ${bi * BLOCK_DAYS + 1}–${(bi + 1) * BLOCK_DAYS} · ${fdate(bstart)} to ${fdate(addDays(bstart, BLOCK_DAYS - 1))}`}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            onClick={() => { if (bi > 0) setUi({ block: bi - 1, sel: null }); }}
            aria-label="Previous block"
            className="fr"
            style={navBtn(bi > 0 ? C.muted : C.ghost2)}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setUi({ block: bi + 1, sel: null })}
            aria-label="Next block"
            className="fr"
            style={navBtn(C.muted)}
          >
            ›
          </button>
        </div>
      </div>

      {/* --- 14-day calendar --- */}
      <div
        style={{
          background: C.card, borderRadius: 18, overflow: 'hidden', display: 'grid',
          gridTemplateColumns: 'repeat(7,1fr)', gap: 1, boxShadow: CARD_SHADOW,
        }}
      >
        {cells.map((key) => {
          const dd = data.days[key];
          const future = diffDays(key, today) < 0;
          const isToday = key === today;
          const selected = ui.sel === key;
          const fx = isFlex(key);
          const tpl = TEMPLATES[templateIdFor(data, key)];
          const con = dd ? consumed(data, key) : [0, 0, 0, 0];
          const ad = !dd ? 0 : fx ? Math.min(1, con[0] / T.kcal) : dd.done.length / 5;
          const wi = data.weighIns.find((w) => w.date === key);

          return (
            <button
              key={key}
              type="button"
              onClick={() => setUi({ sel: key })}
              aria-label={flong(key)}
              aria-pressed={selected}
              className="fr-in"
              style={{
                minHeight: 92,
                background: selected ? '#F3EEE6' : isToday ? '#FBF8F3' : future ? '#FCFAF7' : C.card,
                border: 0,
                borderTop: `3px solid ${selected ? C.ink : isToday ? C.ghost2 : 'transparent'}`,
                padding: '9px 3px 10px', display: 'flex', flexDirection: 'column',
                alignItems: 'center', gap: 5, cursor: 'pointer', transition: 'background .2s',
              }}
            >
              <span style={{ fontSize: 9.5, color: C.faint2 }}>
                {DOW[dowIndex(key)].slice(0, 2)}
              </span>
              <Mono size={11} color={future ? C.ghost : C.muted2}>
                {dt(key).getUTCDate()}
              </Mono>
              <span
                style={{
                  fontFamily: FONT.display, fontSize: 19, fontWeight: 700, lineHeight: 1,
                  color: future ? C.ghost2 : fx ? C.muted3 : C.ink,
                }}
              >
                {tpl.id}
              </span>
              {/* adherence sliver */}
              <span
                style={{
                  width: 20, height: 4, background: C.track, borderRadius: 2,
                  position: 'relative', overflow: 'hidden',
                }}
              >
                <span
                  style={{
                    position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2,
                    background: ad >= 1 ? C.ink : '#BBB4AA', width: `${(ad * 100).toFixed(0)}%`,
                  }}
                />
              </span>
              <Mono size={9.5} color={wi ? C.muted : C.ghost2}>
                {wi ? wt(data, wi.kg).toFixed(1) : '·'}
              </Mono>
            </button>
          );
        })}
      </div>

      {/* --- steps across the block --- */}
      <Card pad>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <CardLabel>Steps</CardLabel>
          <Mono size={11.5} color={C.muted}>{`${n(avgSteps(data, cells))} avg`}</Mono>
        </div>
        <div
          style={{
            marginTop: 13, position: 'relative', height: STEP_CHART_H,
            display: 'flex', alignItems: 'flex-end', gap: 3,
          }}
        >
          {cells.map((key) => {
            const s = dayOf(data, key).steps;
            return (
              <div
                key={key}
                style={{
                  flex: 1, minHeight: 2, height: `${((s / stepMax) * 100).toFixed(1)}%`,
                  background: s >= set.stepTarget ? C.ink : s ? C.ghost : C.track,
                  borderRadius: 3,
                }}
              />
            );
          })}
          {/* target line */}
          <div
            style={{
              position: 'absolute', left: 0, right: 0,
              bottom: `${((set.stepTarget / stepMax) * STEP_CHART_H).toFixed(1)}px`,
              height: 1, background: '#D9D2C7',
            }}
          />
        </div>
        <div
          style={{
            fontSize: 11, color: C.faint2, marginTop: 9, fontVariantNumeric: 'tabular-nums',
          }}
        >
          {`Target ${n(set.stepTarget)}`}
        </div>
      </Card>

      {/* --- selected day --- */}
      {selK && <DayDetail dateKey={selK} />}

      <div
        style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 10, padding: '2px 2px 0',
        }}
      >
        {blockStats.map((s) => (
          <div key={s.k}>
            <div style={{ fontSize: 11, color: C.muted3 }}>{s.k}</div>
            <div
              style={{
                fontFamily: FONT.mono, fontSize: 18, fontWeight: 500,
                fontVariantNumeric: 'tabular-nums', marginTop: 5,
              }}
            >
              {s.v}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function DayDetail({ dateKey }: { dateKey: string }) {
  const { data } = useApp();
  const sd = data.days[dateKey];
  const con = consumed(data, dateKey);
  const fx = isFlex(dateKey);
  const tpl = TEMPLATES[templateIdFor(data, dateKey)];

  const stats = [
    { k: 'kcal', v: sd ? n(con[0]) : '—' },
    { k: 'protein', v: sd ? `${Math.round(con[1])} g` : '—' },
    { k: 'steps', v: sd && sd.steps ? n(sd.steps) : '—' },
  ];

  let rows: Array<{ name: string; kcal: string; bd: string; bg: string; fg: string }>;
  if (fx) {
    rows = (sd?.manual ?? []).map((e) => ({
      name: e.name, kcal: n(e.m[0]), bd: C.ink, bg: C.ink, fg: C.text2,
    }));
    if (!rows.length) {
      rows = [{
        name: 'Nothing logged on this flex day',
        kcal: '', bd: C.ghost2, bg: 'transparent', fg: C.faint,
      }];
    }
  } else {
    const done = sd?.done ?? [];
    rows = tpl.meals.map((m) => {
      const on = done.includes(m.id);
      return {
        name: m.slot,
        kcal: n(mealMacros(data, m, dateKey)[0]),
        bd: on ? C.ink : C.ghost2,
        bg: on ? C.ink : 'transparent',
        fg: on ? C.text2 : C.faint,
      };
    });
  }

  return (
    <Card style={{ overflow: 'hidden' }}>
      <div
        style={{
          padding: '15px 18px', borderBottom: `1px solid ${C.line}`, display: 'flex',
          justifyContent: 'space-between', alignItems: 'baseline', gap: 8,
        }}
      >
        <div
          style={{
            fontFamily: FONT.display, fontSize: 17, fontWeight: 600, letterSpacing: '-.015em',
          }}
        >
          {`${flong(dateKey)} · day ${dayNum(data, dateKey)}`}
        </div>
        <div style={{ fontSize: 11, color: C.muted3 }}>
          {fx ? `Flex, day ${tpl.id}` : `Day ${tpl.id} · ${tpl.kind.toLowerCase()}`}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr' }}>
        {stats.map((s) => (
          <div key={s.k} style={{ padding: '13px 14px 14px', borderRight: `1px solid ${C.line}` }}>
            <div style={{ fontSize: 11, color: C.muted3 }}>{s.k}</div>
            <div
              style={{
                fontFamily: FONT.mono, fontSize: 16, fontWeight: 500,
                fontVariantNumeric: 'tabular-nums', marginTop: 5,
              }}
            >
              {s.v}
            </div>
          </div>
        ))}
      </div>

      <div style={{ borderTop: `1px solid ${C.line}`, padding: '12px 18px 15px' }}>
        {rows.map((m, i) => (
          <div
            key={`${m.name}-${i}`}
            style={{ display: 'flex', alignItems: 'center', gap: 10, minHeight: 27 }}
          >
            <span
              style={{
                width: 11, height: 11, borderRadius: '50%',
                border: `1.5px solid ${m.bd}`, background: m.bg, flex: '0 0 auto',
              }}
            />
            <span style={{ flex: 1, fontSize: 12.5, color: m.fg }}>{m.name}</span>
            <Mono size={11} color={C.faint2}>{m.kcal}</Mono>
          </div>
        ))}
      </div>
    </Card>
  );
}

const navBtn = (color: string) => ({
  width: 44,
  height: 44,
  display: 'grid' as const,
  placeItems: 'center' as const,
  background: C.card,
  border: `1px solid ${C.borderAlt}`,
  borderRadius: 13,
  color,
  fontSize: 15,
  cursor: 'pointer' as const,
});
