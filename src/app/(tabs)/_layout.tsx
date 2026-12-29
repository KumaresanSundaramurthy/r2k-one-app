import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Tabs, router } from 'expo-router';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { T } from '@/lib/T';

import { app } from '@/lib/appTheme';

/* Left tabs (before hub) */
const LEFT_TABS = [
  { name: 'index', label: 'Home', icon: 'home', iconOff: 'home-outline' },
  { name: 'stock', label: 'Stock', icon: 'cube', iconOff: 'cube-outline' },
] as const;

/* Right tabs (after hub) */
const RIGHT_TABS = [
  { name: 'moves', label: 'Moves', icon: 'swap-vertical', iconOff: 'swap-vertical-outline' },
  { name: 'me', label: 'Account', icon: 'person', iconOff: 'person-outline' },
] as const;

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="stock" options={{ title: 'Stock', headerShown: false }} />
      <Tabs.Screen name="hub" options={{ title: 'Modules' }} />
      <Tabs.Screen name="moves" options={{ title: 'Movements' }} />
      <Tabs.Screen name="me" options={{ title: 'Account' }} />
    </Tabs>
  );
}

function FloatBar({ state }: any) {
  const activeName = state.routes[state.index]?.name;
  const hubFocused = activeName === 'hub';

  const navigate = (name: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.navigate(name === 'index' ? '/' : `/${name}` as any);
  };

  return (
    <View pointerEvents="box-none" style={fb.wrap}>
      <View style={fb.dock}>
        {LEFT_TABS.map((t) => (
          <Item key={t.name} tab={t} focused={activeName === t.name} onPress={() => navigate(t.name)} />
        ))}

        {/* Center hub button — coral circle, slightly lifted */}
        <Pressable
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); router.navigate('/hub' as any); }}
          accessibilityRole="tab"
          accessibilityLabel="Modules"
          accessibilityState={{ selected: hubFocused }}
        >
          <View style={[fb.hub, hubFocused && fb.hubOn]}>
            <Ionicons name="apps" size={22} color="#fff" />
          </View>
        </Pressable>

        {RIGHT_TABS.map((t) => (
          <Item key={t.name} tab={t} focused={activeName === t.name} onPress={() => navigate(t.name)} />
        ))}
      </View>
    </View>
  );
}

type AnyTab = typeof LEFT_TABS[number] | typeof RIGHT_TABS[number];

function Item({ tab, focused, onPress }: { tab: AnyTab; focused: boolean; onPress: () => void }) {
  const scale = new Animated.Value(1);
  const pop = (to: number) => Animated.spring(scale, { toValue: to, friction: 6, tension: 120, useNativeDriver: true }).start();
  return (
    <Pressable
      onPressIn={() => pop(0.9)}
      onPressOut={() => pop(1)}
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={tab.label}
    >
      <Animated.View style={[fb.item, focused && fb.itemOn, { transform: [{ scale }] }]}>
        <Ionicons name={(focused ? tab.icon : tab.iconOff) as never} size={21} color={focused ? '#fff' : app.ink3} />
        {focused && <T style={fb.label}>{tab.label}</T>}
      </Animated.View>
    </Pressable>
  );
}

const fb = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 14 },
  dock: {
    alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: app.surface, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 8,
    borderWidth: 1, borderColor: app.hair, ...app.float,
  },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 14, height: 44, borderRadius: 999,
  },
  itemOn: { backgroundColor: app.ink, paddingHorizontal: 16 },
  label: { color: '#fff', fontSize: 13, fontFamily: app.bold },

  /* Hub center button */
  hub: {
    width: 52, height: 52, borderRadius: 999,
    backgroundColor: app.coral,
    alignItems: 'center', justifyContent: 'center',
    marginHorizontal: 2,
    shadowColor: app.coral, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8,
  },
  hubOn: { backgroundColor: app.coralDeep },
});
