/* CI3 web auth palette (login.css tokens) — the app mirrors the web login exactly. */
export const ci3 = {
  paper: '#F9F7F4',
  surface: '#FFFFFF',
  ink: '#0D0D0D',
  inkSoft: '#4B4B4B',
  inkMuted: '#888888',
  coral: '#E8503A',
  coralHover: '#CF3D28',
  coralSoft: 'rgba(232,80,58,0.10)',
  line: '#E5E5E3',
  lineStrong: '#CCCCC8',
  okBg: '#EDF8F3',
  okInk: '#166B57',
  okBorder: '#CFE7DA',
  errBg: '#FEF2F2',
  errInk: '#B91C1C',
  errBorder: '#FECACA',
  serif: 'InstrumentSerif_400Regular',
  sans: 'DMSans_400Regular',
  sansMed: 'DMSans_500Medium',
  sansSemi: 'DMSans_600SemiBold',
  sansBold: 'DMSans_700Bold',
};

/** R2K brand tokens — consistent with the web app's cream/premium theme. */
export const colors = {
  bg: '#f4f6f9',
  card: '#ffffff',
  creamBar: '#faf7f2',
  ink: '#1a202c',
  text: '#2d3748',
  muted: '#6c757d',
  faint: '#94a3b8',
  primary: '#4f63d2',
  primaryDark: '#3d50c3',
  border: '#e9edf2',
  ok: '#16a34a',
  warn: '#d97706',
  bad: '#dc2626',
  okBg: '#f0fdf4',
  warnBg: '#fffbeb',
  badBg: '#fef2f2',
  primarySoft: '#eef1fd',
  field: '#f1f3f9',
  fieldBorder: '#e2e6f0',
  focusRing: 'rgba(79, 99, 210, 0.14)',
  heroDeep: '#312e81',
  onDark: 'rgba(255,255,255,0.72)',
  onDarkFaint: 'rgba(255,255,255,0.45)',
};

export const radius = { card: 12, chip: 8, input: 8, sheet: 28, pill: 999 };
export const gap = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 };

export const shadow = {
  sm: { shadowColor: '#0f172a', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  lg: { shadowColor: '#0f172a', shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 12 }, elevation: 12 },
  /* CI3 card: 0 8px 32px rgba(0,0,0,.08), 0 1px 4px rgba(0,0,0,.04) */
  card: { shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 32, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
};
