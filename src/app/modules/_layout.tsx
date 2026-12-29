import { Stack } from 'expo-router';
import { app } from '@/lib/appTheme';

/* Shared stack navigator for all module screens.
   Each screen controls its own header title via options. */
export default function ModulesLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: app.canvas },
        headerTintColor: app.ink,
        headerShadowVisible: false,
        /* Each screen injects its own headerLeft (back btn) and headerTitle (icon+text) */
        contentStyle: { backgroundColor: app.canvas },
      }}
    />
  );
}
