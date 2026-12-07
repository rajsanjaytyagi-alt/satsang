// Design tokens. Every screen and component pulls colour, spacing, radius
// and type from here so the app reads as one system. Colours come in a
// light and a dark palette; components read the active one through
// useTheme() / createStyles() in lib/theme.tsx.

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

/** Mukta carries headings and figures; body text stays on the platform's
 * own sans. Mukta also has Devanagari, so Hindi and Sanskrit match later.
 * One family per weight, because Android won't synthesise weights. */
export const fonts = {
  medium: 'Mukta_500Medium',
  semibold: 'Mukta_600SemiBold',
  bold: 'Mukta_700Bold',
  heavy: 'Mukta_700Bold',
} as const;

/** The app's four areas (the tabs). Each has one muted colour, used for its
 * header tile, tab pill and highlights, and for nothing else. */
export type Line = 'today' | 'journal' | 'community' | 'events';

/** Each area's icon (Ionicons), used in headers and tabs. */
export const LINE_ICON: Record<Line, { active: string; inactive: string }> = {
  today: { active: 'sunny', inactive: 'sunny-outline' },
  journal: { active: 'book', inactive: 'book-outline' },
  community: { active: 'people', inactive: 'people-outline' },
  events: { active: 'calendar', inactive: 'calendar-outline' },
};

type LinePaint = { color: string; soft: string; onColor: string };

const light = {
  // Surfaces: a soft cool grey ground, white cards, gentle borders
  background: '#F3F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#EDF0F3',
  border: '#E1E6EA',
  borderStrong: '#C8D0D6',
  /** Behind the phone-width frame on wide web screens. */
  backdrop: '#E4E9ED',

  /** Screen headers sit on the ground (no bar). */
  sign: '#F3F5F7',
  signText: '#18222A',
  signMuted: '#5A6670',
  signLine: '#E1E6EA',

  // Text: a soft blue-charcoal rather than black
  text: '#18222A',
  textMuted: '#5A6670',
  /** Icons, chevrons and dividers only (3:1); use textMuted for text. */
  textSubtle: '#88939C',
  textOnPrimary: '#FFFFFF',
  brandMark: '#FFFFFF',

  // Brand: deep peacock blue, with brass gold as the accent
  primary: '#1D5C6E',
  primaryPressed: '#164A59',
  primarySoft: '#E2EEF1',
  accent: '#8A6418',
  accentSoft: '#F6EEDC',

  // States, in soft tints
  success: '#29714E',
  successSoft: '#E3F1E9',
  /** Attention: a soft amber panel with dark amber text. */
  alert: '#FBEFD8',
  onAlert: '#6E4A0A',
  warning: '#8F5E0C',
  warningSoft: '#FBEFD8',
  danger: '#BD3B33',
  dangerSoft: '#FBE8E6',
  info: '#3E6EA6',
  infoSoft: '#E6EEF8',

  overlay: 'rgba(24, 34, 42, 0.4)',
  shadow: '#18222A',
};

export type Palette = { [K in keyof typeof light]: string };

const dark: Palette = {
  background: '#111518',
  surface: '#1A1F24',
  surfaceMuted: '#242A30',
  border: '#2C333A',
  borderStrong: '#424B54',
  backdrop: '#0A0D0F',

  sign: '#111518',
  signText: '#EDF1F4',
  signMuted: '#A1ACB5',
  signLine: '#2C333A',

  text: '#EDF1F4',
  textMuted: '#A1ACB5',
  textSubtle: '#74808A',
  textOnPrimary: '#0C2128',
  brandMark: '#FFFFFF',

  primary: '#86C5D6',
  primaryPressed: '#6FB2C4',
  primarySoft: '#15292F',
  accent: '#E2C07A',
  accentSoft: '#2E2716',

  success: '#6CCB98',
  successSoft: '#17301F',
  alert: '#3A2E17',
  onAlert: '#F2C979',
  warning: '#EDB65A',
  warningSoft: '#3A2E17',
  danger: '#F2837A',
  dangerSoft: '#3B1D1B',
  info: '#86AEE6',
  infoSoft: '#1A2A3D',

  overlay: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
};

const LINES: Record<'light' | 'dark', Record<Line, LinePaint>> = {
  // One muted family: brass, lotus rose, peacock, indigo. Each passes 4.5:1
  // on white and on its own soft tint.
  light: {
    today: { color: '#8A6418', soft: '#F6EEDC', onColor: '#FFFFFF' },
    journal: { color: '#9B4560', soft: '#F7E7EC', onColor: '#FFFFFF' },
    community: { color: '#1D5C6E', soft: '#E2EEF1', onColor: '#FFFFFF' },
    events: { color: '#4A58A3', soft: '#E8EAF6', onColor: '#FFFFFF' },
  },
  dark: {
    today: { color: '#E2C07A', soft: '#2E2716', onColor: '#1E1808' },
    journal: { color: '#E596AE', soft: '#331F27', onColor: '#1F1116' },
    community: { color: '#7EC4D6', soft: '#15292F', onColor: '#0C2128' },
    events: { color: '#9EA9EC', soft: '#22263D', onColor: '#14172B' },
  },
};

function makeType(colors: Palette) {
  return {
    display: { fontFamily: fonts.heavy, fontSize: 32, letterSpacing: -0.6, color: colors.text },
    title: { fontFamily: fonts.heavy, fontSize: 26, letterSpacing: -0.4, color: colors.text },
    heading: { fontFamily: fonts.bold, fontSize: 19, letterSpacing: -0.2, color: colors.text },
    subheading: { fontFamily: fonts.bold, fontSize: 16, color: colors.text },
    body: { fontSize: 15, fontWeight: '400', color: colors.text },
    bodyStrong: { fontSize: 15, fontWeight: '600', color: colors.text },
    small: { fontSize: 13, fontWeight: '400', color: colors.textMuted },
    caption: { fontSize: 12, fontWeight: '500', color: colors.textMuted },
    overline: {
      fontFamily: fonts.bold,
      fontSize: 12,
      letterSpacing: 0.9,
      textTransform: 'uppercase',
      color: colors.textMuted,
    },
    /** Times, counts and dates: Mukta with tabular figures so columns line up. */
    figure: { fontFamily: fonts.bold, fontVariant: ['tabular-nums'], color: colors.text },
  } as const;
}

function makeShadow(colors: Palette, scheme: Scheme) {
  // Shadows barely read on dark surfaces; borders carry separation there.
  const k = scheme === 'dark' ? 2.5 : 1;
  return {
    card: {
      shadowColor: colors.shadow,
      shadowOpacity: 0.05 * k,
      shadowRadius: 10,
      shadowOffset: { width: 0, height: 3 },
      elevation: 2,
    },
    raised: {
      shadowColor: colors.shadow,
      shadowOpacity: 0.14 * k,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
      elevation: 6,
    },
  } as const;
}

export type Tone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

function makeTones(colors: Palette): Record<Tone, { fg: string; bg: string }> {
  return {
    neutral: { fg: colors.textMuted, bg: colors.surfaceMuted },
    primary: { fg: colors.primary, bg: colors.primarySoft },
    accent: { fg: colors.accent, bg: colors.accentSoft },
    success: { fg: colors.success, bg: colors.successSoft },
    warning: { fg: colors.warning, bg: colors.warningSoft },
    danger: { fg: colors.danger, bg: colors.dangerSoft },
    info: { fg: colors.info, bg: colors.infoSoft },
  };
}

export type Scheme = 'light' | 'dark';

function buildTheme(scheme: Scheme, colors: Palette) {
  return {
    scheme,
    colors,
    type: makeType(colors),
    shadow: makeShadow(colors, scheme),
    toneColors: makeTones(colors),
    lines: LINES[scheme],
  };
}

export const themes = {
  light: buildTheme('light', light),
  dark: buildTheme('dark', dark),
};

export type Theme = (typeof themes)['light'];
