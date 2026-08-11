import { useState } from 'react';
import { useApp } from '../state/store';
import { C, FONT } from '../theme';
import { MEM } from '../domain/plan';
import {
  addFood, customFood, foodGroup, foodValue, planFood, removeFood, resetFood, saveFood, sameFood,
} from '../domain/foods';
import { FieldRow, TextRow } from './ui';
import type { FoodTarget, FoodValue, Macro, Settings } from '../domain/types';

/**
 * Editor for one food's own figures, opened from Setup → Foods.
 *
 * The draft is held here and committed on save rather than written per
 * keystroke: settings are a single synced row, and half-typed macros are not
 * worth sending anywhere.
 */
export function FoodSheet() {
  const { data, ui, setUi } = useApp();
  const target = ui.food;
  if (!target) return null;

  const close = () => setUi({ food: null });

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
        aria-label="Close food editor"
        style={{
          position: 'absolute', inset: 0, background: 'rgba(26,25,23,.42)',
          border: 0, cursor: 'pointer', animation: 'cutFade .16s ease-out',
        }}
      />
      {/* Keyed on the food, so opening another one starts from its own numbers. */}
      <Editor
        key={target.key ?? `new:${target.g}`}
        target={target}
        settings={data.settings}
        onClose={close}
      />
    </div>
  );
}

interface Draft {
  name: string;
  per: string;
  k: string;
  p: string;
  f: string;
  c: string;
}

const draftOf = (v: FoodValue): Draft => ({
  name: v.name,
  per: v.per,
  k: String(v.m[0]),
  p: String(v.m[1]),
  f: String(v.m[2]),
  c: String(v.m[3]),
});

const BLANK: Draft = { name: '', per: '100 g', k: '', p: '', f: '', c: '' };

const num = (v: string) => {
  const n = parseFloat(v.replace(/[^\d.]/g, ''));
  return Number.isNaN(n) ? 0 : Math.round(n);
};

const valueOf = (d: Draft): FoodValue => ({
  name: d.name.trim(),
  per: d.per.trim() || '1 serving',
  m: [num(d.k), num(d.p), num(d.f), num(d.c)] as Macro,
});

const line = (v: FoodValue) =>
  `${v.per} at ${v.m[0]} kcal · ${v.m[1]}P · ${v.m[2]}F · ${v.m[3]}C`;

function Editor({
  target,
  settings,
  onClose,
}: {
  target: FoodTarget;
  settings: Settings;
  onClose: () => void;
}) {
  const { patchSettings } = useApp();
  const key = target.key;

  const current = key ? foodValue(settings, key) : null;
  const base = key ? planFood(key) : null;
  const custom = key != null && customFood(settings, key) != null;

  const [draft, setDraft] = useState<Draft>(current ? draftOf(current) : BLANK);

  const group = key ? foodGroup(settings, key) : (target.g ?? null);
  const heading = group ? MEM[group].name : 'Plan item';

  const next = valueOf(draft);
  const canSave = next.name.length > 0 && (!current || !sameFood(current, next));

  const edit = (part: Partial<Draft>) => setDraft((d) => ({ ...d, ...part }));

  const save = () => {
    if (!canSave) return;
    patchSettings(
      key !== null
        ? saveFood(settings, key, next)
        : addFood(settings, target.g ?? 'carb', next),
    );
    onClose();
  };

  const revert = () => {
    if (key === null) return;
    patchSettings(custom ? removeFood(settings, key) : resetFood(settings, key));
    onClose();
  };

  const changed = base != null && current != null && !sameFood(base, current);
  const revertable = key !== null && (custom || changed);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={key ? `Edit ${current?.name ?? 'food'}` : 'Add a food'}
      style={{
        position: 'relative', background: C.card, borderRadius: '24px 24px 0 0',
        padding: '8px 0 20px', maxHeight: '90%', overflowY: 'auto',
        animation: 'cutRise .24s cubic-bezier(.2,.8,.2,1)',
      }}
    >
      <div
        style={{
          width: 38, height: 4, borderRadius: 2,
          background: C.borderStrong, margin: '0 auto 14px',
        }}
      />

      <div style={{ padding: '0 18px' }}>
        <div style={{ fontSize: 11, fontWeight: 500, color: C.muted3 }}>{heading}</div>
        <div
          style={{
            fontFamily: FONT.display, fontSize: 21, fontWeight: 600,
            marginTop: 6, letterSpacing: '-.02em',
          }}
        >
          {key ? current?.name : 'Add a food'}
        </div>
      </div>

      <div style={{ marginTop: 14 }}>
        <TextRow
          label="Name"
          value={draft.name}
          onChange={(v) => edit({ name: v })}
          placeholder="Brand and product"
        />
        <TextRow
          label="Serving"
          value={draft.per}
          onChange={(v) => edit({ per: v })}
          placeholder="100 g"
        />
        <FieldRow label="Energy" value={draft.k} onChange={(v) => edit({ k: v })} unit="kcal" />
        <FieldRow label="Protein" value={draft.p} onChange={(v) => edit({ p: v })} unit="g" />
        <FieldRow label="Fat" value={draft.f} onChange={(v) => edit({ f: v })} unit="g" />
        <FieldRow label="Carbohydrate" value={draft.c} onChange={(v) => edit({ c: v })} unit="g" />
      </div>

      <div style={{ padding: '14px 18px 0' }}>
        <div style={{ fontSize: 12, lineHeight: 1.5, color: C.muted3, textWrap: 'pretty' }}>
          {custom
            ? 'Yours. It shows up wherever this swap group is used, alongside the plan’s own.'
            : changed && base
              ? `Whatever the packet says, per serving. The plan itself assumes ${line(base)}.`
              : 'Whatever the packet says, per serving. Every meal using it follows.'}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
          <button
            type="button"
            onClick={save}
            disabled={!canSave}
            className={canSave ? 'fr hov-dark' : 'fr'}
            style={{
              flex: 1, height: 46, background: canSave ? C.ink : C.tint,
              color: canSave ? C.cream : C.faint, border: 0, borderRadius: 13,
              fontSize: 13, fontWeight: 600, cursor: canSave ? 'pointer' : 'not-allowed',
            }}
          >
            {key ? 'Save' : 'Add food'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="fr hov-reset"
            style={{
              flex: '0 0 auto', height: 46, padding: '0 18px', background: 'transparent',
              border: `1px solid ${C.borderStrong}`, borderRadius: 13,
              color: C.muted3, fontSize: 13, cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </div>

        {revertable && (
          <button
            type="button"
            onClick={revert}
            className="fr hov-reset"
            style={{
              width: '100%', height: 44, marginTop: 8, background: 'transparent',
              border: `1px solid ${C.border}`, borderRadius: 13,
              color: C.muted3, fontSize: 12.5, cursor: 'pointer',
            }}
          >
            {custom ? 'Remove this food' : 'Reset to the plan’s figures'}
          </button>
        )}
      </div>
    </div>
  );
}
