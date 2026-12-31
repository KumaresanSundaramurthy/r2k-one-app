import {
  DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { useEffect } from 'react';
import { StyleSheet,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar, setStatusBarStyle } from 'expo-status-bar';

import { AuthProvider, useAuth } from '@/lib/auth';
import { BrandLoader } from '@/lib/BrandLoader';
import { PreferencesProvider, usePreferences } from '@/lib/preferences';
import { ToastProvider } from '@/lib/Toast';
import { View } from '@/lib/ThemeUI';

SplashScreen.preventAutoHideAsync();

function Gate() {
  const { ready, session } = useAuth();
  const { isDark, colors: prefColors } = usePreferences();
  const pathname = usePathname();

  /* App fonts load ONCE at the root — every entry path (login or straight to
     the app via a saved session) gets the R2K typefaces. */
  const [fontsLoaded] = useFonts({
    InstrumentSerif_400Regular,
    DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold,
  });

  /* Release the native splash once auth bootstrap and fonts are both done. */
  useEffect(() => {
    if (ready && fontsLoaded) SplashScreen.hideAsync().catch(() => {});
  }, [ready, fontsLoaded]);

  /* Login is the only door into the app: any screen hit without a session is
     sent back to login; a signed-in user never sits on the login screen. */
  useEffect(() => {
    if (!ready) return;
    if (!session && pathname !== '/login') router.replace('/login');
    if (session && pathname === '/login') router.replace('/(tabs)');
  }, [ready, session, pathname]);

  /* Single source of truth for the global StatusBar style across every tab & stack route. */
  const isHome = pathname === '/' || pathname === '/index' || pathname === '/(tabs)' || pathname === '/(tabs)/index';
  const statusStyle: 'dark' | 'light' = (!ready || !fontsLoaded || !session)
    ? 'light'
    : (isHome || pathname.startsWith('/product/'))
      ? prefColors.statusBar
      : 'light';

  useEffect(() => {
    setStatusBarStyle(statusStyle, true);
  }, [statusStyle]);

  if (!ready || !fontsLoaded) {
    return (
      <View style={styles.splash}>
        <StatusBar style="light" />
        <BrandLoader message="Starting R2K ERP…" size={58} dark />
      </View>
    );
  }

  return (
    <ThemeProvider value={isDark ? DarkTheme : DefaultTheme}>
      <StatusBar style={statusStyle} animated />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: prefColors.canvas } }}>
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="product/[uid]" options={{ headerShown: true, title: 'Item', headerBackTitle: 'Stock' }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ToastProvider>
        <AuthProvider>
          <PreferencesProvider>
            <Gate />
          </PreferencesProvider>
        </AuthProvider>
      </ToastProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0E2019' },
});
