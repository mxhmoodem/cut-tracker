import { useState } from 'react';
import { useApp } from '../state/store';
import { useAuth } from '../auth/AuthProvider';
import { C, CARD_SHADOW, FONT } from '../theme';
import { DOW } from '../domain/plan';
import { editedCount, foodSections, groupOf } from '../domain/foods';
import { fdate } from '../domain/dates';
import { toKg, wt, wu } from '../domain/units';
import { isRemoteConfigured } from '../sync/supabase';
import { Card, CardHead, CardLabel, DateRow, FieldRow, Mono, Toggle } from '../components/ui';
import type { FoodRow, FoodSection } from '../domain/foods';
import type { Settings, TemplateId } from '../domain/types';

export function Setup() {
  const { data, patchSettings, loadDemo, clearAll, today } = useApp();
  const set = data.settings;
  const T = set.targets;

  const setTarget = (key: keyof Settings['targets']) => (v: string) => {
    const num = parseInt(v.replace(/[^\d]/g, ''), 10);
    patchSettings({ targets: { ...set.targets, [key]: Number.isNaN(num) ? 0 : num } });
  };

  /** Plan fields accept decimals and may need converting back into base units. */
  const setPlan = (key: keyof Settings, toBase?: (n: number) => number) => (v: string) => {
    const num = parseFloat(v.replace(/[^\d.]/g, ''));
    const val = Number.isNaN(num) ? 0 : toBase ? toBase(num) : num;
    patchSettings({ [key]: val } as Partial<Settings>);
  };

  const setRotation = (i: number, id: TemplateId) => {
    const rotation = [...set.rotation];
    rotation[i] = id;
    patchSettings({ rotation });
  };

  return (
    <section style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '0 16px 20px' }}>
      <div
        style={{
          paddingTop: 18, fontFamily: FONT.display, fontSize: 24,
          fontWeight: 600, letterSpacing: '-.02em',
        }}
      >
        Setup
      </div>

      {/* --- daily targets --- */}
      <Card style={{ overflow: 'hidden' }}>
        <CardLabel style={{ padding: '15px 18px 12px' }}>Daily targets</CardLabel>
        <FieldRow label="Energy" value={String(T.kcal)} onChange={setTarget('kcal')} unit="kcal" />
        <FieldRow label="Protein" value={String(T.protein)} onChange={setTarget('protein')} unit="g" />
        <FieldRow label="Fat" value={String(T.fat)} onChange={setTarget('fat')} unit="g" />
        <FieldRow label="Carbohydrate" value={String(T.carbs)} onChange={setTarget('carbs')} unit="g" />
        <div style={{ height: 8 }} />
      </Card>

      {/* --- weekday rotation --- */}
      <Card style={{ overflow: 'hidden' }}>
        <CardLabel style={{ padding: '15px 18px 12px' }}>Rotation</CardLabel>
        {DOW.map((dayName, i) => (
          <div
            key={dayName}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, padding: '6px 18px',
              borderTop: `1px solid ${C.line}`,
            }}
          >
            <div style={{ width: 44, fontSize: 12.5, color: C.muted }}>{dayName}</div>
            <div style={{ flex: 1, display: 'flex', gap: 6 }}>
              {(['A', 'B', 'C'] as const).map((id) => {
                const on = set.rotation[i] === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRotation(i, id)}
                    aria-label={`${dayName} day ${id}`}
                    aria-pressed={on}
                    className="fr"
                    style={{
                      flex: 1, height: 42,
                      border: `1px solid ${on ? C.ink : C.border}`,
                      background: on ? C.ink : C.card,
                      color: on ? C.cream : C.faint,
                      borderRadius: 12, fontFamily: FONT.display, fontSize: 14,
                      fontWeight: 700, cursor: 'pointer',
                    }}
                  >
                    {id}
                  </button>
                );
              })}
            </div>
            <div style={{ width: 28, fontSize: 10.5, color: C.faint2, textAlign: 'right' }}>
              {i === 6 ? 'flex' : ''}
            </div>
          </div>
        ))}
        <div style={{ height: 8 }} />
      </Card>

      <FoodsCard />

      {/* --- latte default + units --- */}
      <div style={{ background: C.card, borderRadius: 18, padding: '15px 18px 18px', boxShadow: CARD_SHADOW }}>
        <CardLabel>Latte default</CardLabel>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 12 }}>
          {groupOf(set, 'latte').members.map((m) => {
            const on = set.latteDefault === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => patchSettings({ latteDefault: m.id })}
                aria-pressed={on}
                className="fr"
                style={{
                  height: 56, border: `1px solid ${on ? C.ink : C.border}`,
                  background: on ? C.hair : C.card, borderRadius: 14, padding: '0 14px',
                  display: 'flex', flexDirection: 'column', alignItems: 'flex-start',
                  justifyContent: 'center', gap: 4, cursor: 'pointer',
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 500, color: on ? C.ink : C.muted }}>
                  {m.name}
                </span>
                <span
                  style={{
                    fontFamily: FONT.mono, fontSize: 10.5, color: C.faint,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {`${m.m[0]} kcal · ${m.m[1]}P for two`}
                </span>
              </button>
            );
          })}
        </div>

        <CardLabel style={{ marginTop: 18 }}>Units</CardLabel>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 12 }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <Toggle on={set.units === 'kg'} onClick={() => patchSettings({ units: 'kg' })} style={{ flex: 1 }}>
              Kilograms
            </Toggle>
            <Toggle on={set.units === 'lb'} onClick={() => patchSettings({ units: 'lb' })} style={{ flex: 1 }}>
              Pounds
            </Toggle>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Toggle on={set.len === 'cm'} onClick={() => patchSettings({ len: 'cm' })} style={{ flex: 1 }}>
              Centimetres
            </Toggle>
            <Toggle on={set.len === 'in'} onClick={() => patchSettings({ len: 'in' })} style={{ flex: 1 }}>
              Inches
            </Toggle>
          </div>
        </div>
      </div>

      {/* --- plan --- */}
      <Card style={{ overflow: 'hidden' }}>
        <CardLabel style={{ padding: '15px 18px 12px' }}>Plan</CardLabel>
        <DateRow
          label="Start date"
          value={set.startDate}
          onChange={(v) => patchSettings({ startDate: v })}
          max={today}
        />
        <FieldRow
          label="Start weight"
          value={wt(data, set.startWeight).toFixed(1)}
          onChange={setPlan('startWeight', (v) => toKg(data, v))}
          unit={wu(data)}
          inputMode="decimal"
        />
        <FieldRow
          label="Start body fat" value={String(set.startBF)}
          onChange={setPlan('startBF')} unit="%" inputMode="decimal"
        />
        <FieldRow
          label="Goal body fat" value={String(set.goalBF)}
          onChange={setPlan('goalBF')} unit="%" inputMode="decimal"
        />
        <FieldRow
          label="Step target" value={String(set.stepTarget)}
          onChange={setPlan('stepTarget')} unit="" inputMode="decimal"
        />
        <div style={{ height: 8 }} />
      </Card>

      <AccountCard />
      <DataCard
        onDemo={loadDemo}
        onClear={clearAll}
        hasData={Object.keys(data.days).length > 0 || data.weighIns.length > 0}
        startDate={set.startDate}
      />
    </section>
  );
}

/**
 * Your figures for the plan's foods.
 *
 * The plan ships generic macros; the tub in your fridge says something else, and
 * next month it is a different brand again. Sections open one at a time — there
 * are about forty foods in the plan and a flat list of them buries everything
 * below it.
 */
function FoodsCard() {
  const { data } = useApp();
  const set = data.settings;
  const sections = foodSections(set);
  const mine = editedCount(set);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <Card style={{ overflow: 'hidden' }}>
      <div style={{ padding: '15px 18px 12px' }}>
        <CardHead label="Foods" meta={mine ? `${mine} of your own` : 'as the plan ships'} />
        <div
          style={{
            marginTop: 8, fontSize: 12.5, lineHeight: 1.5,
            color: C.muted, textWrap: 'pretty',
          }}
        >
          Brands differ. Put your packet’s numbers on a food and everything that
          uses it follows — the day’s plan, the swap sheet and every total.
        </div>
      </div>

      {sections.map((section) => (
        <FoodGroup
          key={section.id}
          section={section}
          open={open === section.id}
          onToggle={() => setOpen(open === section.id ? null : section.id)}
        />
      ))}
      <div style={{ height: 8 }} />
    </Card>
  );
}

function FoodGroup({
  section,
  open,
  onToggle,
}: {
  section: FoodSection;
  open: boolean;
  onToggle: () => void;
}) {
  const { setUi } = useApp();
  const mine = section.rows.filter((r) => r.edited || r.custom).length;

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="fr-in hov-row"
        style={{
          display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 48,
          padding: '10px 18px', background: 'transparent', border: 0,
          borderTop: `1px solid ${C.line}`, textAlign: 'left', cursor: 'pointer',
        }}
      >
        <span style={{ flex: 1, fontSize: 13.5, color: C.ink }}>{section.name}</span>
        <Mono size={11} color={C.faint2}>
          {mine ? `${mine}/${section.rows.length}` : String(section.rows.length)}
        </Mono>
        <span
          aria-hidden
          style={{
            width: 16, textAlign: 'center', color: C.faint, fontSize: 12,
            transform: open ? 'rotate(90deg)' : 'none', transition: 'transform .18s',
          }}
        >
          ›
        </span>
      </button>

      {open && (
        <>
          {section.rows.map((row) => (
            <FoodRowButton key={row.key} row={row} onOpen={() => setUi({ food: { key: row.key } })} />
          ))}
          {section.g && (
            <button
              type="button"
              onClick={() => setUi({ food: { key: null, g: section.g } })}
              className="fr-in hov-row"
              style={{
                display: 'block', width: '100%', minHeight: 44, padding: '12px 18px',
                background: C.paper, border: 0, borderTop: `1px solid ${C.line}`,
                textAlign: 'left', fontSize: 12.5, color: C.muted, cursor: 'pointer',
              }}
            >
              + Add a food to this group
            </button>
          )}
        </>
      )}
    </div>
  );
}

function FoodRowButton({ row, onOpen }: { row: FoodRow; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Edit ${row.name}`}
      className="fr-in hov-row"
      style={{
        display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 54,
        padding: '9px 18px', background: 'transparent', border: 0,
        borderTop: `1px solid ${C.line}`, textAlign: 'left', cursor: 'pointer',
      }}
    >
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 13, color: C.text2 }}>{row.name}</span>
        <Mono size={11} color={C.faint} style={{ display: 'block', marginTop: 3 }}>
          {`${row.per} · ${row.m[0]} kcal · ${row.m[1]}P · ${row.m[2]}F · ${row.m[3]}C`}
        </Mono>
      </span>
      {(row.edited || row.custom) && (
        <span
          style={{
            flex: '0 0 auto', background: C.chip, borderRadius: 8,
            padding: '3px 7px', fontSize: 10, color: C.muted,
          }}
        >
          {row.custom ? 'added' : 'yours'}
        </span>
      )}
      {row.where && <Mono size={10.5} color={C.faint2}>{row.where}</Mono>}
    </button>
  );
}

/** Who you are signed in as, and how the log is being stored. */
function AccountCard() {
  const { sync, saveNow } = useApp();
  const { email, signOut } = useAuth();

  if (!isRemoteConfigured) {
    return (
      <Card pad>
        <CardLabel>Storage</CardLabel>
        <div
          style={{
            marginTop: 8, fontSize: 12.5, lineHeight: 1.5,
            color: C.muted, textWrap: 'pretty',
          }}
        >
          Running on this device only. Set <code>VITE_SUPABASE_URL</code> and{' '}
          <code>VITE_SUPABASE_ANON_KEY</code> to save your log to the database.
        </div>
      </Card>
    );
  }

  return (
    <Card pad>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <CardLabel>Account</CardLabel>
        <div style={{ fontSize: 11, color: C.faint2 }}>{syncLabel(sync)}</div>
      </div>
      <div style={{ marginTop: 9, fontSize: 13.5, wordBreak: 'break-all' }}>{email}</div>
      {sync.error && (
        <div
          style={{
            marginTop: 10, background: '#FBEAE4', color: '#8A3E23', borderRadius: 12,
            padding: '10px 12px', fontSize: 12, lineHeight: 1.45, textWrap: 'pretty',
          }}
        >
          {sync.error}
        </div>
      )}
      <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
        <button
          type="button"
          onClick={saveNow}
          className="fr hov-tint"
          style={{
            flex: 1, height: 46, background: C.tint, border: 0, borderRadius: 13,
            color: C.ink, fontSize: 13, fontWeight: 600, cursor: 'pointer',
          }}
        >
          {sync.pending
            ? `Save ${sync.pending} change${sync.pending === 1 ? '' : 's'}`
            : 'Check for changes'}
        </button>
        <button
          type="button"
          onClick={() => void signOut()}
          className="fr hov-reset"
          style={{
            flex: 1, height: 46, background: 'transparent',
            border: `1px solid ${C.borderStrong}`, borderRadius: 13,
            color: C.muted3, fontSize: 13, cursor: 'pointer',
          }}
        >
          Sign out
        </button>
      </div>
    </Card>
  );
}

/** Demo history and the destructive reset, kept behind a confirm. */
function DataCard({
  onDemo,
  onClear,
  hasData,
  startDate,
}: {
  onDemo: () => void;
  onClear: () => void;
  hasData: boolean;
  startDate: string;
}) {
  const [confirming, setConfirming] = useState<null | 'demo' | 'clear'>(null);

  const danger = {
    height: 46, background: 'transparent', border: `1px solid ${C.borderStrong}`,
    borderRadius: 13, color: C.muted3, fontSize: 12.5, cursor: 'pointer',
  };

  if (confirming) {
    const isDemo = confirming === 'demo';
    return (
      <Card pad>
        <CardLabel>{isDemo ? 'Load demo history?' : 'Clear everything?'}</CardLabel>
        <div
          style={{
            marginTop: 8, fontSize: 12.5, lineHeight: 1.5,
            color: C.muted, textWrap: 'pretty',
          }}
        >
          {isDemo
            ? 'This replaces your log with eleven days of sample data ending today, so the charts have something to show. Your real entries will be overwritten.'
            : `This deletes every logged day, weigh-in and measurement, and resets the start date to today. Your current log begins ${fdate(startDate)}.`}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
          <button
            type="button"
            onClick={() => { (isDemo ? onDemo : onClear)(); setConfirming(null); }}
            className="fr hov-dark"
            style={{
              flex: 1, height: 46, background: C.ink, color: C.cream, border: 0,
              borderRadius: 13, fontSize: 13, fontWeight: 600, cursor: 'pointer',
            }}
          >
            {isDemo ? 'Load demo data' : 'Delete everything'}
          </button>
          <button
            type="button"
            onClick={() => setConfirming(null)}
            className="fr hov-reset"
            style={{ ...danger, flex: 1, fontSize: 13 }}
          >
            Cancel
          </button>
        </div>
      </Card>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <button
        type="button"
        onClick={() => setConfirming('demo')}
        className="fr hov-reset"
        style={danger}
      >
        Load demo history
      </button>
      {hasData && (
        <button
          type="button"
          onClick={() => setConfirming('clear')}
          className="fr hov-reset"
          style={danger}
        >
          Clear all data
        </button>
      )}
    </div>
  );
}

function syncLabel(sync: ReturnType<typeof useApp>['sync']): string {
  switch (sync.phase) {
    case 'syncing': return 'saving…';
    case 'offline': return sync.pending ? `offline · ${sync.pending} unsaved` : 'offline';
    case 'error': return 'save failed';
    case 'local': return 'this device only';
    default: return sync.pending ? `${sync.pending} unsaved` : 'all saved';
  }
}
