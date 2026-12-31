import { Stack } from 'expo-router';
import { StyleSheet } from 'react-native';

import { usePreferences } from '@/lib/preferences';
import RainbowFooter from '@/lib/RainbowFooter';
import { View } from '@/lib/ThemeUI';

/* Shared stack navigator for all module screens with persistent bottom quick menu. */
export default function ModulesLayout() {
  const { colors } = usePreferences();
  return (
    <View style={[st.wrap, { backgroundColor: colors.canvas }]}>
      <Stack
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: colors.canvas },
          headerTintColor: colors.ink,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.canvas },
        }}
      />
      <RainbowFooter />
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1 },
});
