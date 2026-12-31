/**
 * Global User Display Preferences Provider (Theme Mode + 5-Level Text Size).
 *
 * Persists immediately to local `SecureStore` (instant frame-1 render) AND
 * syncs to the existing DB table `Users.UserPreferencesTbl` via:
 * - `GET api/userpreferences/getAll`
 * - `POST api/userpreferences/save` (`app_theme_mode`, `app_text_scale`)
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import { getUserPreferences, saveUserPreference } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { getItem, setItem } from '@/lib/storage';

export type ThemeMode = 'light' | 'dark' | 'system';
export type TextLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const TEXT_SCALE_LEVELS: Array<{ level: TextLevel; short: string; label: string; scale: number }> = [
  { level: 1, short: 'XS', label: 'Extra Small', scale: 0.85 },
  { level: 2, short: 'S', label: 'Small', scale: 0.92 },
  { level: 3, short: 'M', label: 'Default', scale: 1.0 },
  { level: 4, short: 'L', label: 'Large', scale: 1.1 },
  { level: 5, short: 'XL', label: 'Extra Large', scale: 1.2 },
  { level: 6, short: '2XL', label: 'Huge', scale: 1.3 },
  { level: 7, short: '3XL', label: 'Max', scale: 1.4 },
];

const KEY_MODE = 'app_theme_mode';
const KEY_SCALE = 'app_text_scale';
const STORE_MODE = 'r2k.pref.themeMode';
const STORE_SCALE = 'r2k.pref.textLevel';

export type AppPalette = {
  canvas: string;
  surface: string;
  surfaceSoft: string;
  ink: string;
  inkSoft: string;
  inkMuted: string;
  line: string;
  cardBorder: string;
  statusBar: 'dark' | 'light';
};

const LIGHT_PALETTE: AppPalette = {
  canvas: '#F6F4EE',
  surface: '#FFFFFF',
  surfaceSoft: '#F0EDE5',
  ink: '#0F1713',
  inkSoft: '#415249',
  inkMuted: '#6A7B72',
  line: '#E6E1D6',
  cardBorder: '#EAE5DA',
  statusBar: 'dark',
};

const DARK_PALETTE: AppPalette = {
  canvas: '#0D1512',
  surface: '#16221D',
  surfaceSoft: '#1D2C26',
  ink: '#F3F6F4',
  inkSoft: '#C5D2CA',
  inkMuted: '#8CA096',
  line: '#23352D',
  cardBorder: '#24372F',
  statusBar: 'light',
};

type PrefsCtx = {
  themeMode: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  isDark: boolean;
  colors: AppPalette;
  textLevel: TextLevel;
  textScale: number;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
  setTextLevel: (level: TextLevel) => Promise<void>;
};

const Ctx = createContext<PrefsCtx>({
  themeMode: 'light',
  resolvedTheme: 'light',
  isDark: false,
  colors: LIGHT_PALETTE,
  textLevel: 3,
  textScale: 1,
  setThemeMode: async () => {},
  setTextLevel: async () => {},
});

function parseMode(v: string | null | undefined): ThemeMode | null {
  const s = String(v ?? '').toLowerCase().trim();
  if (s === 'light' || s === 'dark' || s === 'system') return s;
  return null;
}

function parseLevel(v: string | null | undefined): TextLevel | null {
  const n = Number(v);
  if (n >= 1 && n <= 7 && Number.isInteger(n)) return n as TextLevel;
  return null;
}

export function PreferencesProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const sysScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemeMode>('light');
  const [textLevel, setTextLevelState] = useState<TextLevel>(3);

  /* 1. Fast local hydrate on boot */
  useEffect(() => {
    let alive = true;
    Promise.all([
      getItem(STORE_MODE).catch(() => null),
      getItem(STORE_SCALE).catch(() => null),
    ]).then(([m, s]) => {
      if (!alive) return;
      const pm = parseMode(m);
      const pl = parseLevel(s);
      if (pm) setThemeModeState(pm);
      if (pl) setTextLevelState(pl);
    });
    return () => { alive = false; };
  }, []);

  /* 2. Sync from Users.UserPreferencesTbl whenever session becomes ready */
  useEffect(() => {
    if (!session) return;
    let alive = true;
    getUserPreferences(session)
      .then((prefs) => {
        if (!alive) return;
        const pm = parseMode(prefs[KEY_MODE]);
        const pl = parseLevel(prefs[KEY_SCALE]);
        if (pm) {
          setThemeModeState(pm);
          setItem(STORE_MODE, pm).catch(() => {});
        }
        if (pl) {
          setTextLevelState(pl);
          setItem(STORE_SCALE, String(pl)).catch(() => {});
        }
      })
      .catch(() => { /* keep local preference offline */ });
    return () => { alive = false; };
  }, [session]);

  const setThemeMode = useCallback(async (mode: ThemeMode) => {
    setThemeModeState(mode);
    await setItem(STORE_MODE, mode).catch(() => {});
    if (session) await saveUserPreference(session, KEY_MODE, mode);
  }, [session]);

  const setTextLevel = useCallback(async (level: TextLevel) => {
    setTextLevelState(level);
    await setItem(STORE_SCALE, String(level)).catch(() => {});
    if (session) await saveUserPreference(session, KEY_SCALE, String(level));
  }, [session]);

  const resolvedTheme: 'light' | 'dark' =
    themeMode === 'system' ? (sysScheme === 'dark' ? 'dark' : 'light') : themeMode;
  const isDark = resolvedTheme === 'dark';
  const colors = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  const textScale = TEXT_SCALE_LEVELS.find((x) => x.level === textLevel)?.scale ?? 1;

  const value = useMemo<PrefsCtx>(() => ({
    themeMode,
    resolvedTheme,
    isDark,
    colors,
    textLevel,
    textScale,
    setThemeMode,
    setTextLevel,
  }), [themeMode, resolvedTheme, isDark, colors, textLevel, textScale, setThemeMode, setTextLevel]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePreferences() {
  return useContext(Ctx);
}
