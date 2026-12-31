import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, StyleSheet, ViewStyle,
} from 'react-native';
import { T } from '@/lib/T';
import * as Haptics from 'expo-haptics';

import { app } from './appTheme';
import { AnimatedView, Ionicons, Pressable, View } from '@/lib/ThemeUI';

/* ── Reveal — staggered rise-in for cards/lists (one mount = one choreography) ── */
export function Reveal({ children, delay = 0, distance = 18, style }: {
  children: React.ReactNode; delay?: number; distance?: number; style?: ViewStyle;
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 460, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [v, delay]);
  return (
    <Animated.View style={[style, {
      opacity: v,
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
    }]}>
      {children}
    </Animated.View>
  );
}

/* ── Tap — spring scale press feedback for every interactive surface ── */
export function Tap({ children, onPress, style, disabled, haptic = true, label }: {
  children: React.ReactNode; onPress?: () => void; style?: ViewStyle | ViewStyle[];
  disabled?: boolean; haptic?: boolean; label?: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const squeeze = (to: number) =>
    Animated.spring(scale, { toValue: to, friction: 7, tension: 90, useNativeDriver: true }).start();
  return (
    <Pressable
      onPress={() => { if (haptic) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); onPress?.(); }}
      onPressIn={() => squeeze(0.965)}
      onPressOut={() => squeeze(1)}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
    >
      <Animated.View style={[style, { transform: [{ scale }], opacity: disabled ? 0.55 : 1 }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/* ── Card ── */
export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return (
    <View style={[st.card, style]}>{children}</View>
  );
}

/* ── Section title with optional trailing action ── */
export function Section({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={st.sectionRow}>
      <T style={st.sectionTitle}>{title}</T>
      {!!action && (
        <Tap onPress={onAction} haptic={false} style={st.sectionActionWrap}>
          <T style={st.sectionAction}>{action}</T>
          <Ionicons name="chevron-forward" size={13} color={app.coral} />
        </Tap>
      )}
    </View>
  );
}

/* ── KPI tile ── */
export function KpiTile({ label, value, sub, accent, icon, index = 0 }: {
  label: string; value: string; sub?: string; accent: { bg: string; fg: string }; icon: string; index?: number;
}) {
  return (
    <Reveal delay={120 + index * 70} style={st.kpiWrap}>
      <View style={[st.kpi, { backgroundColor: accent.bg }]}>
        <View style={st.kpiIconWrap}>
          <Ionicons name={icon as never} size={17} color={accent.fg} />
        </View>
        <View style={st.kpiContent}>
          <T style={st.kpiValue} numberOfLines={1}>{value}</T>
          <View style={st.kpiMeta}>
            <T style={st.kpiLabel} numberOfLines={1}>{label}</T>
            {!!sub && (
              <View style={[st.kpiSubPill, { backgroundColor: accent.fg + '1F' }]}>
                <T style={[st.kpiSub, { color: accent.fg }]}>{sub}</T>
              </View>
            )}
          </View>
        </View>
      </View>
    </Reveal>
  );
}

/* ── Skeleton shimmer ── */
export function Skeleton({ w = '100%', h = 16, r = 8, style }: { w?: number | string; h?: number; r?: number; style?: ViewStyle }) {
  const v = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 0.85, duration: 620, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0.35, duration: 620, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <AnimatedView style={[{ width: w, height: h, borderRadius: r, backgroundColor: app.surfaceSunken, opacity: v }, style ?? {}]} />;
}

/* ── Status pill ── */
export function Pill({ text, tone }: { text: string; tone: { bg: string; fg: string } }) {
  return (
    <View style={[st.pill, { backgroundColor: tone.bg }]}>
      <T style={[st.pillTxt, { color: tone.fg }]}>{text}</T>
    </View>
  );
}

/* ── Primary action button ── */
export function PrimaryButton({ label, onPress, busy, disabled, icon = 'arrow-forward', style }: {
  label: string; onPress: () => void; busy?: boolean; disabled?: boolean; icon?: string; style?: ViewStyle;
}) {
  return (
    <Tap onPress={onPress} disabled={disabled || busy} haptic={false} style={[st.btn, style ?? {}]}>
      <View style={[st.btnInner, disabled && { opacity: 0.55 }]}>
        {busy
          ? <ActivityIndicator color="#fff" />
          : (
            <View style={st.btnRow}>
              <T style={st.btnTxt}>{label}</T>
              <Ionicons name={icon as never} size={18} color="#fff" />
            </View>
          )}
      </View>
    </Tap>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: app.surface,
    borderRadius: app.rLg,
    borderWidth: 1,
    borderColor: app.hair,
    ...app.card,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: app.sp6, marginBottom: app.sp2, paddingHorizontal: 2 },
  sectionTitle: { fontSize: 12, letterSpacing: 1.1, textTransform: 'uppercase', color: app.ink3, fontFamily: app.semi },
  sectionActionWrap: { flexDirection: 'row', alignItems: 'center', gap: 2, padding: 4 },
  sectionAction: { fontSize: 12.5, color: app.coral, fontFamily: app.semi },

  kpiWrap: { flexBasis: '47.5%', flexGrow: 1 },
  kpi: {
    borderRadius: app.rLg, borderWidth: 0,
    padding: app.sp3,
    flexDirection: 'row', alignItems: 'center', gap: app.sp3,
    overflow: 'hidden', ...app.card,
  },
  kpiIconWrap: {
    width: 38, height: 38, borderRadius: 12, flexShrink: 0,
    backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2,
  },
  kpiContent: { flex: 1, minWidth: 0 },
  kpiValue: { fontSize: 22, fontFamily: app.serif, color: app.ink, letterSpacing: -0.4 },
  kpiMeta: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, flexWrap: 'wrap' },
  kpiLabel: { fontSize: 11, color: app.ink3, fontFamily: app.semi },
  kpiSubPill: {
    borderRadius: app.pill, paddingHorizontal: 6, paddingVertical: 2,
  },
  kpiSub: { fontSize: 10.5, fontFamily: app.bold },

  pill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: app.pill },
  pillTxt: { fontSize: 10.5, fontFamily: app.bold, letterSpacing: 0.2 },

  btn: { borderRadius: 16 },
  btnInner: {
    height: 54, borderRadius: 16, backgroundColor: app.ink,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  btnTxt: { color: '#fff', fontSize: 15.5, fontFamily: app.bold, letterSpacing: 0.3 },
});
