import { Tabs } from 'expo-router';
import RainbowFooter from '@/lib/RainbowFooter';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={({ state }) => <RainbowFooter activeTabName={state.routes[state.index]?.name} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="hub" options={{ title: 'Menus' }} />
      <Tabs.Screen name="stock" options={{ title: 'Products', href: null }} />
      <Tabs.Screen name="moves" options={{ title: 'Movements', href: null }} />
      <Tabs.Screen name="me" options={{ title: 'Account' }} />
    </Tabs>
  );
}
