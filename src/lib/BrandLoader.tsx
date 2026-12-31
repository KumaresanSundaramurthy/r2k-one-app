/**
 * R2K ERP Branded Animated Loader & Processing Overlay.
 *
 * Single source of truth: uses the Rainbow Footprint-R logo mark with a silky
 * 60fps native-driver rotating champagne-gold & emerald halo ring + breathing pulse.
 * Zero heavy GIF/Lottie dependencies.
 */
import React, { useEffect, useRef } from 'react';
import {
  Animated, Easing, StyleSheet, View,
} from 'react-native';

import { font, lux } from '@/lib/appTheme';
import { T } from '@/lib/T';

const R2K_MARK = require('../../assets/images/r2k-logo/r2k-erp-mark.png');

export function BrandLoader({
  message,
  size = 54,
  dark = false,
}: {
  message?: string;
  size?: number;
  dark?: boolean;
}) {
  const spin = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const counterSpin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const spinLoop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 1400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const counterLoop = Animated.loop(
      Animated.timing(counterSpin, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 850,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );

    spinLoop.start();
    counterLoop.start();
    pulseLoop.start();
    return () => {
      spinLoop.stop();
      counterLoop.stop();
      pulseLoop.stop();
    };
  }, [spin, counterSpin, pulse]);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const rotateRev = counterSpin.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] });
  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1.05] });
  const glowOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.16, 0.36] });

  const isMini = size <= 32;
  const outer = isMini ? Math.round(size * 1.45) : size + 22;
  const mid = isMini ? Math.round(size * 1.22) : size + 12;
  const glowSize = isMini ? outer + 6 : outer + 10;
  const outerStroke = isMini ? 1.5 : 2.5;
  const innerStroke = isMini ? 1.2 : 2;

  return (
    <View style={st.wrap}>
      <View style={{ width: outer, height: outer, alignItems: 'center', justifyContent: 'center' }}>
        {/* Soft breathing emerald ambient glow */}
        <Animated.View
          style={[
            st.glow,
            {
              width: glowSize,
              height: glowSize,
              borderRadius: glowSize / 2,
              opacity: glowOpacity,
              transform: [{ scale }],
            },
          ]}
        />

        {/* Outer rotating gold arc ring */}
        <Animated.View
          style={[
            st.ringOuter,
            {
              width: outer,
              height: outer,
              borderRadius: outer / 2,
              borderWidth: outerStroke,
              transform: [{ rotate }],
            },
          ]}
        />

        {/* Inner counter-rotating emerald arc ring */}
        <Animated.View
          style={[
            st.ringInner,
            {
              width: mid,
              height: mid,
              borderRadius: mid / 2,
              borderWidth: innerStroke,
              transform: [{ rotate: rotateRev }],
            },
          ]}
        />

        {/* Center transparent Rainbow Footprint-R mark */}
        <Animated.Image
          source={R2K_MARK}
          resizeMode="contain"
          style={[
            st.mark,
            {
              width: size,
              height: size,
              transform: [{ scale }],
            },
          ]}
        />
      </View>

      {!!message && (
        <T style={[st.msg, dark && st.msgDark]}>{message}</T>
      )}
    </View>
  );
}

/**
 * Full-screen translucent processing overlay to block double-taps
 * during Login, Save, Update, Delete, and critical API actions.
 */
export function ProcessingOverlay({
  visible,
  message = 'Processing…',
}: {
  visible: boolean;
  message?: string;
}) {
  if (!visible) return null;
  return (
    <View style={[StyleSheet.absoluteFill, st.overlay]} pointerEvents="auto">
      <BrandLoader message={message} size={56} dark />
    </View>
  );
}

const st = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  glow: {
    position: 'absolute',
    backgroundColor: '#34D399',
  },
  ringOuter: {
    position: 'absolute',
    borderWidth: 2.5,
    borderColor: 'rgba(200, 169, 107, 0.16)',
    borderTopColor: lux.gold,
    borderRightColor: '#34D399',
  },
  ringInner: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: 'rgba(27, 107, 70, 0.12)',
    borderBottomColor: lux.emerald,
    borderLeftColor: 'rgba(200, 169, 107, 0.72)',
  },
  mark: {
    zIndex: 2,
  },
  msg: {
    fontFamily: font.semi,
    fontSize: 13,
    color: lux.inkSoft,
    letterSpacing: 0.2,
  },
  msgDark: {
    color: '#F6F4EE',
    textShadowColor: 'rgba(0, 0, 0, 0.45)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  overlay: {
    zIndex: 9999,
    elevation: 9999,
    backgroundColor: 'rgba(9, 21, 16, 0.66)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
});
