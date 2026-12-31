import React, { createContext, useContext } from 'react';
import { Text as RNText, StyleSheet, TextProps, TextStyle } from 'react-native';

import { app } from './appTheme';
import { usePreferences } from './preferences';
import { mapColor } from './ThemeUI';

const ScaledTextCtx = createContext(false);

/**
 * T — the app's ONLY Text component.
 * Base face is DM Sans Regular, so any Text anywhere automatically uses the
 * app font; per-variant styles override the face by setting fontFamily alone
 * (NEVER fontWeight + custom fontFamily — that breaks on Android).
 *
 * Single source of truth for BOTH:
 * - Global 7-level Text Size (`app_text_scale`: 1..7)
 * - Global Theme Mode text color mapping (`light | system | dark`)
 */
export function T({ style, children, ...rest }: TextProps) {
  const { textScale, isDark, colors } = usePreferences();
  const isNested = useContext(ScaledTextCtx);

  const flat = style ? (StyleSheet.flatten(style) as TextStyle | undefined) : undefined;
  const overrides: { -readonly [K in keyof TextStyle]: TextStyle[K] } = {};

  /* 1. Text size scaling (explicit fontSize always scales; unstyled root T scales default 14) */
  if (textScale !== 1) {
    if (flat?.fontSize && Number.isFinite(flat.fontSize)) {
      overrides.fontSize = Math.round(flat.fontSize * textScale * 10) / 10;
      if (flat.lineHeight && Number.isFinite(flat.lineHeight)) {
        overrides.lineHeight = Math.round(flat.lineHeight * textScale * 10) / 10;
      }
    } else if (!isNested) {
      overrides.fontSize = Math.round(14 * textScale * 10) / 10;
    }
  }

  /* 2. Dark/Light text color mapping (light text on dark headers/buttons stays bright white) */
  if (isDark) {
    if (flat?.color) {
      const mapped = mapColor('fg', flat.color, true);
      if (mapped !== flat.color) overrides.color = mapped;
    } else if (!isNested) {
      overrides.color = colors.ink;
    }
  }

  const hasOverrides = Object.keys(overrides).length > 0;
  const finalStyle: TextProps['style'] = hasOverrides ? [base.txt, style, overrides] : [base.txt, style];

  return (
    <ScaledTextCtx.Provider value={true}>
      <RNText {...rest} style={finalStyle}>{children}</RNText>
    </ScaledTextCtx.Provider>
  );
}

const base = StyleSheet.create({
  txt: { fontFamily: app.reg, includeFontPadding: false },
});
