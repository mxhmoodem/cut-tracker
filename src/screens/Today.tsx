import { useApp } from '../state/store';
import { C, FONT } from '../theme';
import { PLAN_DAYS } from '../domain/plan';
import { addDays, diffDays, flong } from '../domain/dates';
import { n } from '../domain/format';
import {
  consumed, dayNum, dayOf, isFlex, mealMacros, planned, resolveComp, templateFor,
} from '../domain/selectors';
import type { Macro, ManualEntry } from '../domain/types';
import { Card, CardHead, CardLabel, Mono, Note } from '../components/ui';

export function Today() {
  const { data, ui, setUi, patchDay, today } = useApp();
  const k = ui.date;
  /** A day that has not happened yet: readable, but nothing on it is loggable. */
  const ahead = k > today;
  const flex = isFlex(k);
  const tpl = templateFor(data, k);
  const day = dayOf(data, k);
  const T = data.settings.targets;
  const con = consumed(data, k);
  const plan = planned(data, k);

  const dateLine = `${relDay(today, k)}${flong(k)} · day ${dayNum(data, k)} of ${PLAN_DAYS}`;

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 20px' }}>
      {/* --- date nav --- */}
      <div
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 10, paddingTop: 16,
        }}
      >
        <div style={{ fontSize: 11.5, fontWeight: 500, color: C.muted2 }}>{dateLine}</div>
        <div style={{ display: 'flex', gap: 6 }}>
          {k !== today && (
            <button
              type="button"
              onClick={() => setUi({ date: today, swap: null })}
              className="fr hov-arrow"
              style={{
                ...arrowStyle(C.muted),
                width: 'auto', padding: '0 14px', fontSize: 12, fontWeight: 600,
              }}
            >
              Today
            </button>
          )}
          <button
            type="button"
            onClick={() => setUi({ date: addDays(k, -1), swap: null })}
            aria-label="Previous day"
            className="fr hov-arrow"
            style={arrowStyle(C.muted)}
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => setUi({ date: addDays(k, 1), swap: null })}
            aria-label="Next day"
            className="fr hov-arrow"
            style={arrowStyle(C.muted)}
          >
            ›
          </button>
        </div>
      </div>

      {/* --- template header --- */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '2px 2px 4px' }}>
        <div
          style={{
            fontFamily: FONT.display, fontWeight: 700, fontSize: 74,
            lineHeight: 0.8, letterSpacing: '-.05em',
          }}
        >
          {tpl.id}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'inline-flex', alignItems: 'center', height: 24, padding: '0 10px',
              borderRadius: 12, background: C.chip, fontSize: 11, fontWeight: 600, color: C.text3,
            }}
          >
            {flex ? 'Flex' : tpl.kind}
          </div>
          <div
            style={{
              fontFamily: FONT.display, fontSize: 19, fontWeight: 600,
              letterSpacing: '-.015em', marginTop: 7,
            }}
          >
            {flex ? 'Free choice' : tpl.sub}
          </div>
          <div
            style={{
              fontSize: 11.5, color: C.muted2, marginTop: 3, fontVariantNumeric: 'tabular-nums',
            }}
          >
            {flex ? `${n(T.kcal)} kcal budget` : `${n(plan[0])} kcal planned`}
          </div>
        </div>
      </div>

      {/* --- remaining + macro bars --- */}
      <Card>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
          <div style={{ padding: '16px 14px 16px 18px' }}>
            <CardLabel>{ahead ? 'kcal planned' : 'kcal left'}</CardLabel>
            <div style={bigNumber}>{n(ahead ? plan[0] : T.kcal - con[0])}</div>
            <div style={subNumber}>
              {ahead ? `${n(T.kcal)} target` : `${n(con[0])} of ${n(T.kcal)} eaten`}
            </div>
          </div>
          <div style={{ padding: '16px 18px 16px 14px', borderLeft: `1px solid ${C.track}` }}>
            <CardLabel>{ahead ? 'protein planned' : 'protein left'}</CardLabel>
            <div style={bigNumber}>
              {ahead
                ? Math.round(plan[1])
                : Math.max(0, Math.round(T.protein - con[1]))}
              <span style={{ fontSize: 19, letterSpacing: 0, color: C.faint2 }}>g</span>
            </div>
            <div style={subNumber}>
              {ahead
                ? `${T.protein} g floor`
                : con[1] >= T.protein
                  ? `floor cleared, ${Math.round(con[1])} g`
                  : `${Math.round(con[1])} of ${T.protein} g floor`}
            </div>
          </div>
        </div>

        <div
          style={{
            borderTop: `1px solid ${C.track}`, padding: '16px 18px 18px',
            display: 'flex', flexDirection: 'column', gap: 11,
          }}
        >
          {macroBars(ahead ? plan : con, plan, T).map((b) => (
            <div key={b.k} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 32, fontSize: 11, color: C.muted3 }}>{b.k}</div>
              <div
                style={{
                  flex: 1, height: 8, background: C.track, borderRadius: 4,
                  position: 'relative', overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    position: 'absolute', left: 0, top: 0, bottom: 0, background: C.ink,
                    borderRadius: 4, width: b.pct,
                    transition: 'width .55s cubic-bezier(.2,.75,.2,1)',
                  }}
                />
                {/* the target notch, so over/under is readable at a glance */}
                <div
                  style={{
                    position: 'absolute', top: 0, bottom: 0, width: 2,
                    background: C.card, opacity: 0.85, left: b.mark,
                  }}
                />
              </div>
              <Mono
                size={11}
                color={C.muted}
                style={{ width: 84, textAlign: 'right' }}
              >
                {b.txt}
              </Mono>
            </div>
          ))}
        </div>
      </Card>

      {ahead && (
        <Note>Preview. Ticking, swaps and logging open when the day comes round.</Note>
      )}

      {/* --- strength check, training days only --- */}
      {!flex && !ahead && tpl.kind === 'Training' && <StrengthCard dateKey={k} />}

      {/* --- the day's meals --- */}
      {!flex && (
        <Card style={{ overflow: 'hidden' }}>
          <CardHead
            label="Meals"
            meta={
              ahead
                ? `${tpl.meals.length} planned`
                : `${day.done.length} of ${tpl.meals.length} ticked`
            }
            metaMono
            style={{ padding: '16px 18px 12px' }}
          />
          {tpl.meals.map((m) => {
            const on = day.done.includes(m.id);
            const mm = mealMacros(data, m, k);
            return (
              <div
                key={m.id}
                style={{
                  borderTop: `1px solid ${C.line}`, padding: '12px 18px 14px 12px',
                  background: on ? '#FBF9F5' : 'transparent', transition: 'background .2s',
                }}
              >
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  {ahead ? (
                    <div aria-hidden="true" style={tickBox}>
                      <span style={{ ...tickDot, borderStyle: 'dashed' }} />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        patchDay(k, (cur) => ({
                          ...cur,
                          done: cur.done.includes(m.id)
                            ? cur.done.filter((x) => x !== m.id)
                            : [...cur.done, m.id],
                        }))
                      }
                      aria-pressed={on}
                      aria-label={`${on ? 'Untick' : 'Tick'} ${m.slot}`}
                      className="fr-in3"
                      style={{ ...tickBox, cursor: 'pointer' }}
                    >
                      <span
                        style={{
                          ...tickDot,
                          border: `1.5px solid ${on ? C.ink : C.ghost2}`,
                          background: on ? C.ink : 'transparent',
                        }}
                      >
                        {on ? '✓' : ''}
                      </span>
                    </button>
                  )}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        display: 'flex', justifyContent: 'space-between',
                        gap: 10, alignItems: 'baseline',
                      }}
                    >
                      <div
                        style={{
                          fontFamily: FONT.display, fontSize: 16, fontWeight: 600,
                          letterSpacing: '-.012em', color: on ? C.faint : C.ink,
                        }}
                      >
                        {m.slot}
                      </div>
                      <Mono size={11.5} color={on ? C.faint2 : C.muted}>
                        {`${n(mm[0])} kcal`}
                      </Mono>
                    </div>
                    <div
                      style={{
                        display: 'flex', justifyContent: 'space-between', gap: 10,
                        alignItems: 'baseline', marginTop: 3,
                      }}
                    >
                      <Mono size={11} color={C.faint}>
                        {`${mm[1]}P · ${mm[2]}F · ${mm[3]}C`}
                      </Mono>
                      <div style={{ fontSize: 11, color: C.faint2 }}>{m.note ?? ''}</div>
                    </div>

                    <div style={{ marginTop: 6 }}>
                      {m.comps.map((c) => {
                        const r = resolveComp(data, c, k);
                        return r.sw && !ahead ? (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setUi({ swap: { compId: c.id, mealId: m.id, date: k } })}
                            aria-label={`Swap ${r.name}`}
                            className="fr-in hov-row"
                            style={{
                              display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                              minHeight: 44, padding: '9px 10px 9px 0', background: 'transparent',
                              border: 0, borderBottom: `1px solid ${C.hair}`, textAlign: 'left',
                              cursor: 'pointer', borderRadius: 8,
                            }}
                          >
                            <span style={{ flex: 1, fontSize: 13, color: C.text2 }}>{r.name}</span>
                            <Mono size={11.5} color={C.muted3}>{r.amt}</Mono>
                            <span
                              style={{
                                width: 22, height: 22, borderRadius: '50%', background: '#F1ECE4',
                                display: 'grid', placeItems: 'center', fontSize: 11, color: C.muted,
                              }}
                            >
                              ⇆
                            </span>
                          </button>
                        ) : (
                          <div
                            key={c.id}
                            style={{
                              display: 'flex', alignItems: 'center', gap: 10, minHeight: 34,
                              padding: r.sw ? '4px 10px 4px 0' : '4px 32px 4px 0',
                              borderBottom: `1px solid ${r.sw ? C.hair : C.paper}`,
                            }}
                          >
                            <span style={{ flex: 1, fontSize: 13, color: C.muted2 }}>{r.name}</span>
                            <Mono size={11.5} color={C.faint}>{r.amt}</Mono>
                            {/* swappable, but only once the day is here */}
                            {r.sw && (
                              <span
                                style={{
                                  width: 22, height: 22, borderRadius: '50%', background: C.tint,
                                  display: 'grid', placeItems: 'center', fontSize: 11,
                                  color: C.faint2,
                                }}
                              >
                                ⇆
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {flex && (
        <Note>
          {ahead
            ? 'Flex day. Same macros, your food — nothing to plan.'
            : 'Flex day. Same macros, your food. Log what you eat as you go.'}
        </Note>
      )}

      {/* --- anything eaten off plan, and the whole log on a flex day --- */}
      {!ahead && (
        <ManualCard
          dateKey={k}
          entries={day.manual}
          label={flex ? 'Entries' : 'Other'}
          empty={flex ? 'Nothing logged yet.' : 'Nothing off plan today.'}
        />
      )}

      {!ahead && <StepsCard dateKey={k} />}
    </section>
  );
}

/* ---------- pieces ---------- */

function StrengthCard({ dateKey }: { dateKey: string }) {
  const { data, patchDay } = useApp();
  const cur = dayOf(data, dateKey).strength;

  // Ordered history of every session that recorded a verdict.
  const sessions = Object.keys(data.days)
    .sort()
    .filter((key) => data.days[key]?.strength)
    .map((key) => data.days[key].strength as 'held' | 'lost');
  const last3 = sessions.slice(-3);
  const flagged = last3.length === 3 && last3.every((x) => x === 'lost');

  const btn = (kind: 'held' | 'lost') => {
    const on = cur === kind;
    return (
      <button
        type="button"
        onClick={() =>
          patchDay(dateKey, (c) => ({ ...c, strength: c.strength === kind ? null : kind }))
        }
        className="fr"
        style={{
          flex: 1, height: 46, borderRadius: 13,
          border: `1px solid ${on ? C.ink : C.borderStrong}`,
          background: on ? C.ink : C.card, color: on ? C.cream : C.muted,
          fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'background .18s',
        }}
      >
        {kind === 'held' ? 'Held' : 'Lost'}
      </button>
    );
  };

  return (
    <Card pad>
      <CardHead
        label="Session"
        meta={
          sessions.length
            ? `last ${Math.min(3, sessions.length)}: ${last3.join(', ')}`
            : 'nothing logged yet'
        }
      />
      <div style={{ marginTop: 10, fontSize: 14, fontWeight: 500 }}>
        Reps held at the same load?
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        {btn('held')}
        {btn('lost')}
      </div>
      {flagged && (
        <div style={{ marginTop: 14, background: C.band, borderRadius: 14, padding: '13px 14px' }}>
          <div style={{ fontSize: 12, fontWeight: 600 }}>Three sessions of lost reps</div>
          <div
            style={{
              marginTop: 5, fontSize: 12.5, lineHeight: 1.5,
              color: C.muted, textWrap: 'pretty',
            }}
          >
            Add 150 kcal of carbs. Lost reps are a fuel readout, not a reason to train harder.
          </div>
        </div>
      )}
    </Card>
  );
}

/**
 * Free-text entries for a day. On a flex day this is the whole log; on a
 * template day it is the "Other" slot — whatever was eaten off plan.
 */
function ManualCard({
  dateKey,
  entries,
  label,
  empty,
}: {
  dateKey: string;
  entries: ManualEntry[];
  label: string;
  /** Shown in place of the list when nothing has been added. */
  empty: string;
}) {
  const { ui, setUi, patchDay } = useApp();
  const i = ui.mIn;
  const kcal = entries.reduce((a, e) => a + e.m[0], 0);

  const field = (key: keyof typeof i, placeholder: string, label: string) => (
    <input
      className="inp"
      value={i[key]}
      onChange={(e) => setUi({ mIn: { ...i, [key]: e.target.value } })}
      inputMode="numeric"
      placeholder={placeholder}
      aria-label={label}
      style={{
        flex: 1, minWidth: 0, height: 46, background: C.inputBg,
        border: `1px solid ${C.border}`, borderRadius: 13, padding: '0 8px',
        fontFamily: FONT.mono, fontSize: 13, textAlign: 'center',
        fontVariantNumeric: 'tabular-nums', color: C.ink,
      }}
    />
  );

  const add = () => {
    if (!i.n && !i.k) return;
    const entry: ManualEntry = {
      id: `${dateKey}-${Date.now()}`,
      name: i.n || 'Entry',
      m: [+i.k || 0, +i.p || 0, +i.f || 0, +i.c || 0],
    };
    patchDay(dateKey, (cur) => ({ ...cur, manual: [...cur.manual, entry] }));
    setUi({ mIn: { n: '', k: '', p: '', f: '', c: '' } });
  };

  return (
    <Card style={{ overflow: 'hidden' }}>
      <CardHead
        label={label}
        meta={entries.length ? `${entries.length} logged · ${n(kcal)} kcal` : 'none'}
        metaMono={entries.length > 0}
        style={{ padding: '16px 18px 12px' }}
      />

      {!entries.length && (
        <div
          style={{
            borderTop: `1px solid ${C.line}`, padding: '12px 18px',
            fontSize: 12.5, color: C.faint,
          }}
        >
          {empty}
        </div>
      )}

      {entries.map((e) => (
        <div
          key={e.id}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            borderTop: `1px solid ${C.line}`, padding: '9px 10px 9px 18px',
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: 13.5, overflow: 'hidden',
                textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}
            >
              {e.name}
            </div>
            <Mono size={11} color={C.faint} style={{ display: 'block', marginTop: 3 }}>
              {`${e.m[1]}P · ${e.m[2]}F · ${e.m[3]}C`}
            </Mono>
          </div>
          <Mono size={12.5} color={C.muted}>{n(e.m[0])}</Mono>
          <button
            type="button"
            onClick={() =>
              patchDay(dateKey, (cur) => ({
                ...cur,
                manual: cur.manual.filter((x) => x.id !== e.id),
              }))
            }
            aria-label={`Delete ${e.name}`}
            className="fr-in3 hov-del"
            style={{
              width: 44, height: 44, background: 'transparent', border: 0,
              color: C.faint2, fontSize: 15, cursor: 'pointer', borderRadius: 12,
            }}
          >
            ×
          </button>
        </div>
      ))}

      <div
        style={{
          borderTop: `1px solid ${C.line}`, padding: '14px 18px 18px',
          display: 'flex', flexDirection: 'column', gap: 8,
        }}
      >
        <input
          className="inp"
          value={i.n}
          onChange={(e) => setUi({ mIn: { ...i, n: e.target.value } })}
          placeholder="What you ate"
          aria-label="Entry name"
          style={{
            height: 46, background: C.inputBg, border: `1px solid ${C.border}`,
            borderRadius: 13, padding: '0 14px', fontSize: 13.5, color: C.ink,
          }}
        />
        <div style={{ display: 'flex', gap: 6 }}>
          {field('k', 'kcal', 'Kcal')}
          {field('p', 'P', 'Protein')}
          {field('f', 'F', 'Fat')}
          {field('c', 'C', 'Carbs')}
        </div>
        <button
          type="button"
          onClick={add}
          className="fr hov-dark"
          style={{
            height: 48, background: C.ink, color: C.cream, border: 0, borderRadius: 14,
            fontSize: 13.5, fontWeight: 600, cursor: 'pointer',
          }}
        >
          Add entry
        </button>
      </div>
    </Card>
  );
}

function StepsCard({ dateKey }: { dateKey: string }) {
  const { data, ui, setUi, patchDay } = useApp();
  const steps = dayOf(data, dateKey).steps;
  const target = data.settings.stepTarget;

  const save = () => {
    const raw = parseInt(ui.stepsIn.replace(/[^\d]/g, ''), 10);
    if (!Number.isNaN(raw)) patchDay(dateKey, (c) => ({ ...c, steps: raw }));
    setUi({ stepsIn: '' });
  };

  return (
    <Card pad>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <CardLabel>Steps</CardLabel>
        <Mono size={12} color={C.muted}>{`${n(steps)} / ${n(target)}`}</Mono>
      </div>
      <div
        style={{
          marginTop: 11, height: 8, background: C.track, borderRadius: 4,
          position: 'relative', overflow: 'hidden',
        }}
      >
        <div
          style={{
            position: 'absolute', left: 0, top: 0, bottom: 0, background: C.faint2,
            borderRadius: 4, width: `${(Math.min(1, steps / target) * 100).toFixed(1)}%`,
            transition: 'width .55s cubic-bezier(.2,.75,.2,1)',
          }}
        />
      </div>
      <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
        <input
          className="inp"
          value={ui.stepsIn}
          onChange={(e) => setUi({ stepsIn: e.target.value })}
          inputMode="numeric"
          placeholder={String(steps || target)}
          aria-label="Steps today"
          style={{
            flex: 1, height: 46, background: C.inputBg, border: `1px solid ${C.border}`,
            borderRadius: 13, padding: '0 14px', fontFamily: FONT.mono, fontSize: 14,
            fontVariantNumeric: 'tabular-nums', color: C.ink,
          }}
        />
        <button
          type="button"
          onClick={save}
          className="fr hov-tint"
          style={{
            height: 46, padding: '0 20px', background: C.tint, border: 0, borderRadius: 13,
            color: C.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer',
          }}
        >
          Set
        </button>
      </div>
    </Card>
  );
}

/* ---------- helpers ---------- */

/**
 * One row per macro. `shown` is what has been eaten, or the day's plan when it
 * has not happened yet. The filled width is scaled against whichever of
 * shown / target / planned is largest, so an overshoot stays on the bar.
 */
function macroBars(shown: Macro, plan: Macro, T: { kcal: number; protein: number; fat: number; carbs: number }) {
  const rows: Array<[string, number, number, number, boolean]> = [
    ['kcal', shown[0], T.kcal, plan[0], true],
    ['pro', shown[1], T.protein, plan[1], false],
    ['fat', shown[2], T.fat, plan[2], false],
    ['carb', shown[3], T.carbs, plan[3], false],
  ];
  return rows.map(([key, value, target, plannedV, isKcal]) => {
    const scale = Math.max(target, plannedV, value) || 1;
    return {
      k: key,
      pct: `${(Math.min(1, value / scale) * 100).toFixed(1)}%`,
      mark: `${((target / scale) * 100).toFixed(1)}%`,
      txt: isKcal
        ? `${n(value)} / ${n(target)}`
        : `${Math.round(value)} / ${target} g`,
    };
  });
}

/** `Today, ` / `Tomorrow, ` / `In 4 days, ` — nothing for a day already past. */
function relDay(today: string, key: string): string {
  const d = diffDays(today, key);
  if (d === 0) return 'Today, ';
  if (d === 1) return 'Tomorrow, ';
  return d > 1 ? `In ${d} days, ` : '';
}

/** The 44px tap target each meal's tick sits in. */
const tickBox = {
  flex: '0 0 auto',
  width: 44,
  height: 44,
  marginTop: -6,
  display: 'grid' as const,
  placeItems: 'center' as const,
  background: 'transparent',
  border: 0,
  borderRadius: 14,
};

/** The circle inside `tickBox`. Callers override the border and fill. */
const tickDot = {
  width: 24,
  height: 24,
  borderRadius: '50%',
  border: `1.5px solid ${C.ghost2}`,
  display: 'grid' as const,
  placeItems: 'center' as const,
  color: C.card,
  fontSize: 12,
  lineHeight: 1,
  transition: 'background .2s,border-color .2s',
};

const arrowStyle = (color: string) => ({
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

const bigNumber = {
  fontFamily: FONT.mono,
  fontSize: 46,
  lineHeight: 1,
  fontWeight: 500,
  letterSpacing: '-.05em',
  fontVariantNumeric: 'tabular-nums' as const,
  marginTop: 10,
};

const subNumber = {
  fontSize: 11,
  color: C.muted3,
  marginTop: 8,
  fontVariantNumeric: 'tabular-nums' as const,
};
