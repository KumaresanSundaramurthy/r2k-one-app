import React from 'react';
import { Text as RNText, StyleSheet, TextProps } from 'react-native';

import { app } from './appTheme';

/**
 * T — the app's ONLY Text component.
 * Base face is DM Sans Regular, so any Text anywhere automatically uses the
 * app font; per-variant styles override the face by setting fontFamily alone
 * (NEVER fontWeight + custom fontFamily — that breaks on Android).
 */
export function T({ style, children, ...rest }: TextProps) {
  return <RNText {...rest} style={[base.txt, style]}>{children}</RNText>;
}

const base = StyleSheet.create({
  txt: { fontFamily: app.reg, includeFontPadding: false },
});
