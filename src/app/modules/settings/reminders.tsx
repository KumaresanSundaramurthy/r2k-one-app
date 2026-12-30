import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { getReminderRules } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function RemindersSettings() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    try {
      setRows(await getReminderRules(session));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader title="Reminders" subtitle="Payment & follow-up rules" backFallback="/me" badgeIcon="notifications-outline" />

      <View style={{ flex: 1, marginTop: 12 }}>
        {loading ? (
          <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r, i) => String(r.ReminderRuleUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="notifications-outline" title="No reminder rules active" subtitle="Create automated email/payment rules in the web ERP" />}
            renderItem={({ item }) => {
              const on = Number(item.IsEnabled ?? 1) === 1;
              const offset = Number(item.DayOffset ?? 0);
              return (
                <View style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: on ? lux.sageTint : '#F1F3F2' }]}>
                    <Ionicons name="notifications-outline" size={18} color={on ? lux.emerald : lux.inkMuted} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={st.name}>{String(item.RuleName ?? 'Reminder Rule')}</T>
                    <T style={st.meta}>{offset === 0 ? 'On due date' : offset > 0 ? `${offset} days after due` : `${Math.abs(offset)} days before due`}</T>
                  </View>
                  <View style={[st.pill, { backgroundColor: on ? lux.sageTint : '#F1F3F2' }]}>
                    <T style={[st.pillTxt, { color: on ? lux.emeraldDeep : lux.inkMuted }]}>{on ? 'Enabled' : 'Paused'}</T>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: lux.white, borderRadius: 16, padding: 13, borderWidth: 1, borderColor: lux.line, ...luxShadow },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillTxt: { fontFamily: font.bold, fontSize: 10 },
});
