import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Tabs, router } from 'expo-router';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { app } from '@/lib/appTheme';

const TABS = [
  { name: 'index', label: 'Home', icon: 'home', iconOff: 'home-outline' },
  { name: 'stock', label: 'Stock', icon: 'cube', iconOff: 'cube-outline' },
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
      <Tabs.Screen name="moves" options={{ title: 'Movements' }} />
      <Tabs.Screen name="me" options={{ title: 'Account' }} />
    </Tabs>
  );
}

/* Floating pill dock — Telegram/Instagram energy: filled coral pill on the active tab,
   spring scale on tap, label appears only for the active one. */
function FloatBar({ state }: any) {
  const activeName = state.routes[state.index]?.name;
  return (
    <View pointerEvents="box-none" style={fb.wrap}>
      <View style={fb.dock}>
        {TABS.map((t) => (
          <Item key={t.name} tab={t} focused={activeName === t.name} onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.navigate(t.name === 'index' ? '/' : `/${t.name}` as any);
          }} />
        ))}
      </View>
    </View>
  );
}

function Item({ tab, focused, onPress }: { tab: typeof TABS[number]; focused: boolean; onPress: () => void }) {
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
        {focused && <Text style={fb.label}>{tab.label}</Text>}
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
  label: { color: '#fff', fontSize: 13, fontWeight: '800', fontFamily: app.bold },
});
