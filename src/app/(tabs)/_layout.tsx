import { Tabs } from 'expo-router';

import { C } from '@/components/theme';
import { Icon } from '@/components/ui';
import { useShell } from '@/lib/layout';

export default function TabLayout() {
  // On desktop web the left rail replaces the tab bar.
  const shell = useShell();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.ink,
        tabBarInactiveTintColor: C.ink3,
        tabBarStyle: shell === 'none' ? { backgroundColor: C.card, borderTopColor: C.line } : { display: 'none' },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        sceneStyle: { backgroundColor: C.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Listings', tabBarIcon: ({ color }) => <Icon name="house.fill" color={String(color)} size={22} /> }} />
      <Tabs.Screen name="create" options={{ title: 'Create', tabBarIcon: ({ color }) => <Icon name="square.grid.2x2" color={String(color)} size={22} /> }} />
      <Tabs.Screen name="leads" options={{ title: 'Leads', tabBarIcon: ({ color }) => <Icon name="person.2.fill" color={String(color)} size={22} /> }} />
      <Tabs.Screen name="plan" options={{ title: 'Plan', tabBarIcon: ({ color }) => <Icon name="calendar" color={String(color)} size={22} /> }} />
      <Tabs.Screen name="settings" options={{ title: 'Settings', tabBarIcon: ({ color }) => <Icon name="gearshape.fill" color={String(color)} size={22} /> }} />
    </Tabs>
  );
}
