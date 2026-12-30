import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { app } from '@/lib/appTheme';
import RainbowFooter from '@/lib/RainbowFooter';

/* Shared stack navigator for all module screens with persistent bottom quick menu. */
export default function ModulesLayout() {
  return (
    <View style={st.wrap}>
      <Stack
        screenOptions={{
          headerShown: true,
          headerStyle: { backgroundColor: app.canvas },
          headerTintColor: app.ink,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: app.canvas },
        }}
      />
      <RainbowFooter />
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: app.canvas },
});
