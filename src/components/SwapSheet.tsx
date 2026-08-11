import { useApp } from '../state/store';
import { C, FONT } from '../theme';
import { groupOf } from '../domain/foods';
import { sg } from '../domain/format';
import { resolveComp, scaleAmt, templateFor, weetUnits } from '../domain/selectors';
import { isSwapComp } from '../domain/types';

/**
 * Bottom sheet for exchanging one component for another in its group.
 * Deltas are shown against the portion currently in the plan, and members
 * with a daily cap are disabled once the rest of the day already uses it up.
 */
export function SwapSheet() {
  const { data, ui, setUi, patchDay } = useApp();
  const target = ui.swap;
  if (!target) return null;

  const meal = templateFor(data, target.date).meals.find((m) => m.id === target.mealId);
  const comp = meal?.comps.find((c) => c.id === target.compId);
  if (!comp || !isSwapComp(comp)) return null;

  const cur = resolveComp(data, comp, target.date);
  const grp = groupOf(data.settings, comp.g);
  const u = comp.u ?? 1;
  const usedWeet = weetUnits(data, target.date, comp.id);

  const close = () => setUi({ swap: null });

  let capHit = false;
  const options = grp.members.map((mem) => {
    const m = mem.m.map((x) => Math.round(x * u));
    const isCur = mem.id === cur.memId;
    const over = mem.cap != null && usedWeet + u > mem.cap + 1e-9;
    if (over) capHit = true;
    return { mem, m, isCur, over };
  });

  const note = capHit
    ? `Weetabix Protein is capped at 2 servings a day and the rest of today already uses ${Math.round(usedWeet * 10) / 10}. Free one up elsewhere first.`
    : comp.g === 'latte'
      ? 'Applies to today only. Change the default in Setup.'
      : 'Applies to today only. Deltas are against the current portion.';

  return (
    <div
      style={{
        position: 'absolute', inset: 0, zIndex: 30, display: 'flex',
        flexDirection: 'column', justifyContent: 'flex-end',
      }}
    >
      <button
        type="button"
        onClick={close}
        aria-label="Close swaps"
        style={{
          position: 'absolute', inset: 0, background: 'rgba(26,25,23,.42)',
          border: 0, cursor: 'pointer', animation: 'cutFade .16s ease-out',
        }}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={grp.name}
        style={{
          position: 'relative', background: C.card, borderRadius: '24px 24px 0 0',
          padding: '8px 16px 20px', maxHeight: '84%', overflowY: 'auto',
          animation: 'cutRise .24s cubic-bezier(.2,.8,.2,1)',
        }}
      >
        <div
          style={{
            width: 38, height: 4, borderRadius: 2,
            background: C.borderStrong, margin: '0 auto 14px',
          }}
        />

        <div
          style={{
            display: 'flex', justifyContent: 'space-between',
            alignItems: 'flex-start', gap: 12,
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 500, color: C.muted3 }}>{grp.name}</div>
            <div
              style={{
                fontFamily: FONT.display, fontSize: 21, fontWeight: 600,
                marginTop: 6, letterSpacing: '-.02em',
              }}
            >
              {`${cur.name}, ${cur.amt}`}
            </div>
            <div
              style={{
                fontFamily: FONT.mono, fontSize: 11, color: C.muted3,
                marginTop: 5, fontVariantNumeric: 'tabular-nums',
              }}
            >
              {`${cur.m[0]} kcal · ${cur.m[1]}P · ${cur.m[2]}F · ${cur.m[3]}C`}
            </div>
          </div>
          <button
            type="button"
            onClick={close}
            aria-label="Close"
            className="fr"
            style={{
              width: 44, height: 44, margin: '-6px -8px 0 0', background: C.hair,
              border: 0, borderRadius: 14, color: C.muted, fontSize: 15, cursor: 'pointer',
            }}
          >
            ×
          </button>
        </div>

        <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {options.map(({ mem, m, isCur, over }) => (
            <button
              key={mem.id}
              type="button"
              disabled={over}
              onClick={() => {
                if (over) return;
                patchDay(target.date, (c) => ({
                  ...c,
                  swaps: { ...c.swaps, [comp.id]: mem.id },
                }));
                setUi({ swap: null });
              }}
              aria-label={isCur ? `${mem.name}, current` : `Swap to ${mem.name}`}
              className="fr hov-border"
              style={{
                display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 60,
                padding: '11px 14px', background: isCur ? C.hair : C.card,
                border: `1px solid ${isCur ? C.ghost2 : C.border}`, borderRadius: 15,
                textAlign: 'left', cursor: over ? 'not-allowed' : 'pointer',
                opacity: over ? 0.45 : 1,
              }}
            >
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontSize: 13.5, fontWeight: 500 }}>
                  {mem.name}
                </span>
                <span
                  style={{
                    display: 'block', fontFamily: FONT.mono, fontSize: 11, color: C.muted3,
                    marginTop: 4, fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {scaleAmt(mem.per, u) + (mem.cap != null ? ` · max ${mem.cap}/day` : '')}
                </span>
              </span>
              <span
                style={{
                  textAlign: 'right', flex: '0 0 auto', fontFamily: FONT.mono,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                <span
                  style={{ display: 'block', fontSize: 12.5, color: isCur ? C.muted3 : C.ink }}
                >
                  {isCur ? 'current' : over ? 'at cap' : `${sg(m[0] - cur.m[0], 0)} kcal`}
                </span>
                <span
                  style={{ display: 'block', fontSize: 10.5, color: C.faint2, marginTop: 4 }}
                >
                  {isCur
                    ? ''
                    : `P ${sg(m[1] - cur.m[1], 0)} · F ${sg(m[2] - cur.m[2], 0)} · C ${sg(m[3] - cur.m[3], 0)}`}
                </span>
              </span>
            </button>
          ))}
        </div>

        <div
          style={{
            marginTop: 14, fontSize: 12, lineHeight: 1.5,
            color: C.muted3, textWrap: 'pretty',
          }}
        >
          {note}
        </div>
      </div>
    </div>
  );
}
