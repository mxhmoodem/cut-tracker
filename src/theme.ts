/** Design tokens lifted verbatim from `Cut Tracker.dc.html`. */

export const C = {
  /** Near-black. Primary text, filled buttons, the trend needle. */
  ink: '#1A1917',
  inkHover: '#000000',
  /** Text that sits on `ink`. */
  cream: '#FBF9F6',

  /** App canvas. */
  paper: '#F7F4EF',
  /** Page behind the 430px app column. */
  shell: '#E7E2DA',
  card: '#FFFFFF',

  text2: '#4A463F',
  text3: '#5C5850',
  muted: '#6E6A63',
  muted2: '#8F8A81',
  muted3: '#918C83',
  faint: '#A8A29A',
  faint2: '#B5AFA6',
  ghost: '#C9C3B9',
  ghost2: '#D6D0C6',

  /** Hairlines between rows inside a card. */
  line: '#F3EEE7',
  /** Track behind progress bars. */
  track: '#F0EBE3',
  hair: '#F5F1EB',
  border: '#EDE7DE',
  borderAlt: '#E9E3DA',
  borderStrong: '#E4DED4',
  borderHover: '#CFC8BE',

  inputBg: '#FAF8F4',
  tint: '#F1ECE4',
  tintHover: '#E7E1D7',
  /** Chart water/glycogen band, callout panels. */
  band: '#F4EFE7',
  chip: '#EDE7DD',
} as const;

export const FONT = {
  display: "'Bricolage Grotesque',sans-serif",
  mono: "'IBM Plex Mono',monospace",
  sans: "'IBM Plex Sans',system-ui,sans-serif",
} as const;

/** Every card in the design carries this exact pair of shadows. */
export const CARD_SHADOW =
  '0 1px 2px rgba(26,25,23,.05),0 14px 30px -22px rgba(26,25,23,.4)';

/** Tunables exposed as design-canvas props. */
export const DEFAULTS = {
  signalColor: '#FF7A2F',
  rawDotWeight: 0.55,
  initialScreen: 'today',
} as const;
