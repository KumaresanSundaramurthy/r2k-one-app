/**
 * Display & Text Size Settings screen (`/modules/settings/display`).
 *
 * Updates the user's preferences directly in `Users.UserPreferencesTbl`
 * (`app_theme_mode`, `app_text_scale`) and previews both Theme Mode
 * (`Light | System | Dark`) and 5-level Text Size live across the app.
 */
import * as Haptics from 'expo-haptics';
import { Stack } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';

import { ApiError } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { ModuleHeader } from '@/lib/ModuleUI';
import {
  TEXT_SCALE_LEVELS, TextLevel, ThemeMode, usePreferences,
} from '@/lib/preferences';
import { T } from '@/lib/T';
import { useToast } from '@/lib/Toast';
import { Ionicons, Pressable, ScrollView, View } from '@/lib/ThemeUI';

const THEME_MODES: Array<{ key: ThemeMode; label: string; sub: string; icon: string }> = [
  { key: 'light', label: 'Light', sub: 'Warm ivory paper', icon: 'sunny-outline' },
  { key: 'system', label: 'System', sub: 'Match phone mode', icon: 'phone-portrait-outline' },
  { key: 'dark', label: 'Dark', sub: 'Deep forest night', icon: 'moon-outline' },
];

export default function DisplaySettingsScreen() {
  const toast = useToast();
  const { themeMode, colors, isDark, textLevel, textScale, setThemeMode, setTextLevel } = usePreferences();
  const [busy, setBusy] = useState(false);

  const handleMode = async (mode: ThemeMode) => {
    if (mode === themeMode || busy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setBusy(true);
    try {
      await setThemeMode(mode);
      toast.success(`Theme set to ${mode.charAt(0).toUpperCase() + mode.slice(1)} mode.`);
    } catch (e: any) {
      toast.error(e instanceof ApiError ? e.message : 'Theme saved locally (sync failed).');
    } finally {
      setBusy(false);
    }
  };

  const handleLevel = async (level: TextLevel) => {
    if (level === textLevel || busy) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setBusy(true);
    try {
      await setTextLevel(level);
      const info = TEXT_SCALE_LEVELS.find((x) => x.level === level);
      toast.success(`Text size set to ${info?.label ?? `Level ${level}`}.`);
    } catch (e: any) {
      toast.error(e instanceof ApiError ? e.message : 'Text size saved locally (sync failed).');
    } finally {
      setBusy(false);
    }
  };

  const curLevelInfo = TEXT_SCALE_LEVELS.find((x) => x.level === textLevel) ?? TEXT_SCALE_LEVELS[2];

  return (
    <View style={[st.root, { backgroundColor: colors.canvas }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader
        title="Display & Theme"
        subtitle="Appearance mode & text size"
        backFallback="/me"
        badgeIcon="color-palette-outline"
      />

      <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>
        {/* 1. Theme Mode Selector */}
        <View style={[st.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={st.cardHead}>
            <View style={[st.iconBadge, { backgroundColor: isDark ? '#1D332B' : lux.sageTint }]}>
              <Ionicons name={isDark ? 'moon' : 'sunny'} size={17} color={lux.emerald} />
            </View>
            <View style={{ flex: 1 }}>
              <T style={[st.cardTitle, { color: colors.ink }]}>Theme Mode</T>
              <T style={[st.cardSub, { color: colors.inkMuted }]}>Saved to your account & applied from Dashboard</T>
            </View>
          </View>

          <View style={st.modeGrid}>
            {THEME_MODES.map((m) => {
              const on = themeMode === m.key;
              return (
                <Pressable
                  key={m.key}
                  onPress={() => handleMode(m.key)}
                  style={[
                    st.modeTile,
                    {
                      backgroundColor: on ? (isDark ? '#1A352A' : lux.sageTint) : colors.surfaceSoft,
                      borderColor: on ? lux.emerald : colors.line,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <Ionicons
                    name={m.icon as never}
                    size={20}
                    color={on ? (isDark ? '#6EE7B7' : lux.emeraldDeep) : colors.inkMuted}
                  />
                  <T style={[st.modeLabel, { color: on ? (isDark ? '#FFFFFF' : lux.emeraldDeep) : colors.ink }]}>
                    {m.label}
                  </T>
                  <T style={[st.modeSub, { color: colors.inkMuted }]} numberOfLines={1}>
                    {m.sub}
                  </T>
                  {on && (
                    <View style={st.modeCheck}>
                      <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 2. 5-Level Text Size Selector */}
        <View style={[st.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <View style={st.cardHead}>
            <View style={[st.iconBadge, { backgroundColor: isDark ? '#2C2A1A' : lux.amberTint }]}>
              <Ionicons name="text-outline" size={17} color={lux.amber} />
            </View>
            <View style={{ flex: 1 }}>
              <T style={[st.cardTitle, { color: colors.ink }]}>Text Size</T>
              <T style={[st.cardSub, { color: colors.inkMuted }]}>
                Level {textLevel} of {TEXT_SCALE_LEVELS.length} · {curLevelInfo.label} ({Math.round(textScale * 100)}%)
              </T>
            </View>
          </View>

          {/* 7 Step Buttons */}
          <View style={st.scaleRow}>
            {TEXT_SCALE_LEVELS.map((opt) => {
              const on = textLevel === opt.level;
              return (
                <Pressable
                  key={opt.level}
                  onPress={() => handleLevel(opt.level)}
                  style={[
                    st.scaleBtn,
                    {
                      backgroundColor: on ? lux.emerald : colors.surfaceSoft,
                      borderColor: on ? lux.emerald : colors.line,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                >
                  <T style={[st.scaleGlyph, { fontSize: 11 + opt.level * 1.3, color: on ? '#FFFFFF' : colors.ink }]}>
                    A
                  </T>
                  <T style={[st.scaleLbl, { color: on ? '#FFFFFF' : colors.inkMuted }]} numberOfLines={1}>
                    {opt.short}
                  </T>
                </Pressable>
              );
            })}
          </View>

          {/* Step track indicator */}
          <View style={st.trackRow}>
            <T style={[st.trackHint, { color: colors.inkMuted }]}>Smaller</T>
            <View style={[st.trackLine, { backgroundColor: colors.line }]}>
              <View style={[st.trackFill, { width: `${((textLevel - 1) / (TEXT_SCALE_LEVELS.length - 1)) * 100}%` }]} />
            </View>
            <T style={[st.trackHint, { color: colors.inkMuted }]}>Larger</T>
          </View>
        </View>

        {/* 3. Live Preview Card */}
        <View style={[st.card, { backgroundColor: colors.surface, borderColor: colors.cardBorder }]}>
          <T style={[st.previewEyebrow, { color: colors.inkMuted }]}>LIVE PREVIEW</T>
          <View style={[st.previewInner, { backgroundColor: colors.surfaceSoft, borderColor: colors.line }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T style={[st.previewName, { color: colors.ink }]}>Sri Murugan Traders</T>
              <T style={[st.previewAmt, { color: isDark ? '#6EE7B7' : lux.emeraldDeep }]}>₹12,450</T>
            </View>
            <T style={[st.previewMeta, { color: colors.inkMuted }]}>INV/26-27/184 · Paid via UPI · Today</T>
            <T style={[st.previewBody, { color: colors.inkSoft }]}>
              All headings, list rows, prices, and notes automatically adapt to your chosen theme and text level.
            </T>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1 },
  scroll: { padding: 16, gap: 14, paddingBottom: 110 },
  card: {
    borderRadius: 18, padding: 15, borderWidth: 1, gap: 14, ...luxShadow,
  },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  iconBadge: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontFamily: font.bold, fontSize: 15 },
  cardSub: { fontFamily: font.med, fontSize: 11.5, marginTop: 1 },

  modeGrid: { flexDirection: 'row', gap: 9 },
  modeTile: {
    flex: 1, borderRadius: 14, borderWidth: 1.5, paddingVertical: 14, paddingHorizontal: 8,
    alignItems: 'center', justifyContent: 'center', gap: 4, position: 'relative',
  },
  modeLabel: { fontFamily: font.bold, fontSize: 13 },
  modeSub: { fontFamily: font.med, fontSize: 9.5, textAlign: 'center' },
  modeCheck: {
    position: 'absolute', top: 6, right: 6, width: 17, height: 17, borderRadius: 9,
    backgroundColor: lux.emerald, alignItems: 'center', justifyContent: 'center',
  },

  scaleRow: { flexDirection: 'row', gap: 5 },
  scaleBtn: {
    flex: 1, height: 56, borderRadius: 11, borderWidth: 1.5,
    alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 1,
  },
  scaleGlyph: { fontFamily: font.bold },
  scaleLbl: { fontFamily: font.bold, fontSize: 9.5 },

  trackRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  trackHint: { fontFamily: font.med, fontSize: 11 },
  trackLine: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  trackFill: { height: '100%', backgroundColor: lux.emerald, borderRadius: 2 },

  previewEyebrow: { fontFamily: font.bold, fontSize: 10, letterSpacing: 0.9 },
  previewInner: { borderRadius: 14, borderWidth: 1, padding: 13, gap: 5 },
  previewName: { fontFamily: font.bold, fontSize: 14.5 },
  previewAmt: { fontFamily: font.serif, fontSize: 22 },
  previewMeta: { fontFamily: font.med, fontSize: 11.5 },
  previewBody: { fontFamily: font.reg, fontSize: 12.5, lineHeight: 18, marginTop: 4 },
});
