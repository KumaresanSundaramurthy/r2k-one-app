import { Platform } from 'react-native';

/**
 * R2K mobile design identity — the app's OWN language.
 * Warm-paper editorial premium: near-black ink, coral brand fire, serif display
 * numerals (Instrument Serif), DM Sans UI, deep soft radii, layered warm shadows.
 * Distinct from the CI3 web theme while sharing the same brand soul.
 */
export const app = {
  /* canvas & surfaces */
  canvas: '#FAF8F5',
  surface: '#FFFFFF',
  surfaceSunken: '#F4F0E9',

  /* ink ramp */
  ink: '#141419',
  ink2: '#3D3D46',
  ink3: '#75757F',
  ink4: '#A8A5A0',

  /* brand */
  coral: '#E8503A',
  coralDeep: '#C9402D',
  coralTint: '#FDEDE9',
  coralGlow: 'rgba(232,80,58,0.28)',

  /* data accents (one hue per KPI family — never color-only meaning) */
  violet: '#6D5BD0',
  violetTint: '#EEEBFA',
  teal: '#0F9B8E',
  tealTint: '#E4F5F2',
  amber: '#E9A13B',
  amberTint: '#FDF3E3',
  green: '#1E9E5A',
  greenTint: '#E7F6EE',
  red: '#D5384F',
  redTint: '#FCEBED',

  /* lines */
  hair: '#EEE8DF',
  line: '#E5DFD5',

  /* type */
  serif: 'InstrumentSerif_400Regular',
  sans: 'DMSans_400Regular',
  med: 'DMSans_500Medium',
  semi: 'DMSans_600SemiBold',
  bold: 'DMSans_700Bold',
  xbold: 'DMSans_700Bold',

  /* geometry */
  rXl: 24,
  rLg: 20,
  rMd: 14,
  rSm: 10,
  pill: 999,

  /* rhythm (4/8 scale) */
  sp1: 4, sp2: 8, sp3: 12, sp4: 16, sp5: 20, sp6: 24, sp8: 32, sp10: 40,

  /* elevation — warm, diffuse, never harsh */
  card: Platform.select({
    default: { shadowColor: '#2A1F1A', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
    android: { elevation: 4, zIndex: 0 },
  }) as object,
  float: Platform.select({
    default: { shadowColor: '#2A1F1A', shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 12 }, elevation: 10 },
    android: { elevation: 12, zIndex: 0 },
  }) as object,
};

/** Money / count formatting in Indian locale, compact for tiny screens. */
export function fmtMoney(n: number): string {
  const v = Number(n || 0);
  if (Math.abs(v) >= 1e7) return `${(v / 1e7).toFixed(2)} Cr`;
  if (Math.abs(v) >= 1e5) return `${(v / 1e5).toFixed(2)} L`;
  return v.toLocaleString('en-IN', { maximumFractionDigits: 0 });
}

export function fmtNum(n: number): string {
  return Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
}

export function greeting(d = new Date()): string {
  const h = d.getHours();
  if (h < 5) return 'Good night';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}
