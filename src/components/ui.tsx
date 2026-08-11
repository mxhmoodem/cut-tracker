import type { CSSProperties, ReactNode } from 'react';
import { C, CARD_SHADOW, FONT } from '../theme';

/** The white rounded panel every section sits in. */
export function Card({
  children,
  style,
  pad,
}: {
  children: ReactNode;
  style?: CSSProperties;
  /** Shorthand for the common `16px 18px 18px` inner padding. */
  pad?: boolean;
}) {
  return (
    <div
      style={{
        background: C.card,
        borderRadius: 18,
        boxShadow: CARD_SHADOW,
        ...(pad ? { padding: '16px 18px 18px' } : null),
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** The small uppercase-ish caption that titles each card. */
export function CardLabel({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ fontSize: 11, fontWeight: 500, color: C.muted3, ...style }}>{children}</div>
  );
}

/** Right-aligned meta text that pairs with a CardLabel. */
export function CardMeta({
  children,
  mono,
  style,
}: {
  children: ReactNode;
  mono?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        fontSize: 11,
        color: C.faint2,
        ...(mono ? { fontFamily: FONT.mono, fontVariantNumeric: 'tabular-nums' } : null),
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** A CardLabel and CardMeta on one baseline-aligned row. */
export function CardHead({
  label,
  meta,
  metaMono,
  style,
}: {
  label: ReactNode;
  meta?: ReactNode;
  metaMono?: boolean;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'baseline',
        gap: 10,
        ...style,
      }}
    >
      <CardLabel>{label}</CardLabel>
      {meta != null && <CardMeta mono={metaMono}>{meta}</CardMeta>}
    </div>
  );
}

/** A soft callout used for coaching notes. */
export function Note({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div
      style={{
        background: C.tint,
        borderRadius: 14,
        padding: '13px 16px',
        fontSize: 12.5,
        lineHeight: 1.5,
        color: C.text3,
        textWrap: 'pretty',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Numeric readout in the mono face, used for every figure in the app. */
export function Mono({
  children,
  size,
  weight,
  color,
  style,
}: {
  children: ReactNode;
  size?: number;
  weight?: number;
  color?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      style={{
        fontFamily: FONT.mono,
        fontVariantNumeric: 'tabular-nums',
        ...(size != null ? { fontSize: size } : null),
        ...(weight != null ? { fontWeight: weight } : null),
        ...(color != null ? { color } : null),
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/** Selectable pill button — the on/off treatment used across Setup and Weigh-in. */
export function Toggle({
  on,
  onClick,
  children,
  style,
  ariaLabel,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  style?: CSSProperties;
  ariaLabel?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={on}
      className="fr"
      style={{
        height: 46,
        border: `1px solid ${on ? C.ink : C.border}`,
        background: on ? C.ink : C.card,
        color: on ? C.cream : C.muted,
        borderRadius: 13,
        fontSize: 13,
        fontWeight: 500,
        cursor: 'pointer',
        ...style,
      }}
    >
      {children}
    </button>
  );
}

/** A labelled date field row, for the plan's start date. */
export function DateRow({
  label,
  value,
  onChange,
  max,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  max?: string;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '7px 18px',
        borderTop: `1px solid ${C.line}`,
      }}
    >
      <div style={{ flex: 1, fontSize: 13.5 }}>{label}</div>
      <input
        className="inp"
        type="date"
        value={value}
        max={max}
        onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
        aria-label={label}
        style={{
          height: 44,
          background: C.inputBg,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          padding: '0 12px',
          fontFamily: FONT.mono,
          fontSize: 13,
          fontVariantNumeric: 'tabular-nums',
          color: C.ink,
        }}
      />
    </div>
  );
}

/** A labelled text field row, for the parts of a food that are not numbers. */
export function TextRow({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '7px 18px',
        borderTop: `1px solid ${C.line}`,
      }}
    >
      <div style={{ flex: '0 0 auto', fontSize: 13.5 }}>{label}</div>
      <input
        className="inp"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        style={{
          flex: 1,
          minWidth: 0,
          height: 44,
          background: C.inputBg,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          textAlign: 'right',
          padding: '0 12px',
          fontSize: 13.5,
          color: C.ink,
        }}
      />
    </div>
  );
}

/** A labelled numeric field row, as used by Setup's target and plan lists. */
export function FieldRow({
  label,
  value,
  onChange,
  unit,
  inputMode = 'numeric',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  unit: string;
  inputMode?: 'numeric' | 'decimal';
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '7px 18px',
        borderTop: `1px solid ${C.line}`,
      }}
    >
      <div style={{ flex: 1, fontSize: 13.5 }}>{label}</div>
      <input
        className="inp"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        inputMode={inputMode}
        aria-label={label}
        style={{
          width: 88,
          height: 44,
          background: C.inputBg,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          textAlign: 'right',
          padding: '0 12px',
          fontFamily: FONT.mono,
          fontSize: 14,
          fontVariantNumeric: 'tabular-nums',
          color: C.ink,
        }}
      />
      <div style={{ width: 36, fontSize: 11.5, color: C.faint2 }}>{unit}</div>
    </div>
  );
}
