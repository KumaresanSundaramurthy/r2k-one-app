import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router, usePathname } from 'expo-router';
import { useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { font } from '@/lib/appTheme';
import { T } from '@/lib/T';

type FooterTab = {
  key: string;
  label: string;
  icon: string;
  iconOff: string;
  href: string;
  match: (path: string) => boolean;
};

const LEFT_TABS: FooterTab[] = [
  {
    key: 'index',
    label: 'Home',
    icon: 'home',
    iconOff: 'home-outline',
    href: '/',
    match: (p) => p === '/' || p === '/index' || p === '/(tabs)' || p === '/(tabs)/index',
  },
  {
    key: 'invoices',
    label: 'Invoices',
    icon: 'receipt',
    iconOff: 'receipt-outline',
    href: '/modules/invoices',
    match: (p) => p.startsWith('/modules/invoices'),
  },
];

const RIGHT_TABS: FooterTab[] = [
  {
    key: 'products',
    label: 'Products',
    icon: 'pricetag',
    iconOff: 'pricetag-outline',
    href: '/modules/products',
    match: (p) => p.startsWith('/modules/products') || p.startsWith('/product') || p.startsWith('/stock'),
  },
  {
    key: 'me',
    label: 'Account',
    icon: 'person',
    iconOff: 'person-outline',
    href: '/me',
    match: (p) => p.startsWith('/me'),
  },
];

/* Option A — Jewel/Silk Rainbow flowing smoothly left → right */
const RAINBOW_COLORS = ['#0F5132', '#0D7A6F', '#1D4ED8', '#6D28D9', '#BE185D', '#B45309'] as const;
const RAINBOW_LOCATIONS = [0, 0.2, 0.42, 0.64, 0.84, 1] as const;

/* Hide footer on full-screen create/edit forms so the keyboard & Save CTA stay clear. */
function isHiddenRoute(pathname: string): boolean {
  return pathname.endsWith('/new') || pathname.includes('/edit');
}

export default function RainbowFooter({ activeTabName }: { activeTabName?: string }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname() || '/';

  if (isHiddenRoute(pathname)) return null;

  const hubFocused = activeTabName
    ? activeTabName === 'hub'
    : pathname.startsWith('/hub')
      || (pathname.startsWith('/modules/')
        && !pathname.startsWith('/modules/invoices')
        && !pathname.startsWith('/modules/products'));

  const isFocused = (t: FooterTab) => (activeTabName ? activeTabName === t.key : t.match(pathname));
  const bottomPad = Math.max(insets.bottom, 10);

  const onTabPress = (tab: FooterTab) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (tab.key === 'invoices' || tab.key === 'products') {
      router.push(tab.href as any);
      return;
    }
    router.navigate(tab.href as any);
  };

  const onCenterPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.navigate('/hub' as any);
  };

  return (
    <View pointerEvents="box-none" style={st.outer}>
      <View style={[st.barShell, { paddingBottom: bottomPad }]}>
        <LinearGradient
          colors={[...RAINBOW_COLORS]}
          locations={[...RAINBOW_LOCATIONS]}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={['rgba(255,255,255,0.18)', 'rgba(255,255,255,0.03)', 'rgba(0,0,0,0.22)']}
          locations={[0, 0.35, 1]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={st.topHighlight} pointerEvents="none" />

        <View style={st.row}>
          {LEFT_TABS.map((t) => (
            <NavItem key={t.key} tab={t} focused={isFocused(t)} onPress={() => onTabPress(t)} />
          ))}

          <Pressable
            onPress={onCenterPress}
            style={st.centerSlot}
            accessibilityRole="tab"
            accessibilityLabel="Menus"
            accessibilityState={{ selected: hubFocused }}
          >
            <T style={[st.centerLabel, hubFocused && st.labelActive]}>Menus</T>
          </Pressable>

          {RIGHT_TABS.map((t) => (
            <NavItem key={t.key} tab={t} focused={isFocused(t)} onPress={() => onTabPress(t)} />
          ))}
        </View>
      </View>

      <CenterMedallion focused={hubFocused} onPress={onCenterPress} />
    </View>
  );
}

function NavItem({ tab, focused, onPress }: { tab: FooterTab; focused: boolean; onPress: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pop = (to: number) =>
    Animated.spring(scale, { toValue: to, friction: 6, tension: 130, useNativeDriver: true }).start();

  return (
    <Pressable
      onPressIn={() => pop(0.92)}
      onPressOut={() => pop(1)}
      onPress={onPress}
      style={st.itemTouch}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={tab.label}
    >
      <Animated.View style={[st.itemInner, { transform: [{ scale }] }]}>
        <View style={[st.iconPill, focused && st.iconPillActive]}>
          <Ionicons
            name={(focused ? tab.icon : tab.iconOff) as never}
            size={20}
            color={focused ? '#FFFFFF' : 'rgba(255,255,255,0.78)'}
          />
        </View>
        <T style={[st.label, focused && st.labelActive]} numberOfLines={1}>
          {tab.label}
        </T>
        <View style={[st.activeDot, focused && st.activeDotOn]} />
      </Animated.View>
    </Pressable>
  );
}

function CenterMedallion({ focused, onPress }: { focused: boolean; onPress: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pop = (to: number) =>
    Animated.spring(scale, { toValue: to, friction: 6, tension: 120, useNativeDriver: true }).start();

  return (
    <View pointerEvents="box-none" style={st.medallionWrap}>
      <Pressable
        onPressIn={() => pop(0.92)}
        onPressOut={() => pop(1)}
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityLabel="Menus"
        accessibilityState={{ selected: focused }}
      >
        <Animated.View style={[st.medallionHalo, { transform: [{ scale }] }]}>
          <LinearGradient
            colors={focused ? ['#15603A', '#0F5132', '#0B3E26'] : ['#163226', '#0E2019', '#091510']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[st.medallion, focused && st.medallionActive]}
          >
            <Ionicons name="apps" size={23} color="#FFFFFF" />
          </LinearGradient>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const barShadow = Platform.select({
  default: {
    shadowColor: '#0E2019',
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: -6 },
    elevation: 16,
  },
  android: { elevation: 16 },
}) as object;

const medallionShadow = Platform.select({
  default: {
    shadowColor: '#0E2019',
    shadowOpacity: 0.34,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 18,
  },
  android: { elevation: 18 },
}) as object;

const st = StyleSheet.create({
  outer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 50,
  },
  barShell: {
    width: '100%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    paddingTop: 10,
    ...barShadow,
  },
  topHighlight: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.30)',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    height: 58,
  },

  itemTouch: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 },
  itemInner: { alignItems: 'center', justifyContent: 'center', gap: 3 },
  iconPill: {
    width: 44,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  label: {
    fontFamily: font.med,
    fontSize: 10.5,
    color: 'rgba(255, 255, 255, 0.78)',
    letterSpacing: 0.15,
  },
  labelActive: {
    fontFamily: font.bold,
    color: '#FFFFFF',
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'transparent',
    marginTop: 1,
  },
  activeDotOn: {
    backgroundColor: '#C8A96B',
  },

  centerSlot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 7,
    height: 58,
  },
  centerLabel: {
    fontFamily: font.semi,
    fontSize: 10.5,
    color: 'rgba(255, 255, 255, 0.90)',
    letterSpacing: 0.2,
  },

  medallionWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -22,
    alignItems: 'center',
  },
  medallionHalo: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: '#F6F4EE',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
    ...medallionShadow,
  },
  medallion: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: '#C8A96B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  medallionActive: {
    borderColor: '#FDE68A',
    borderWidth: 2,
  },
});
