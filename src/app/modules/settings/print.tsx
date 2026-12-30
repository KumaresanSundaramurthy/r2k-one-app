import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getThermalConfigList } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function PrintSettings() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [transTypes, setTransTypes] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getThermalConfigList(session);
      setRows(res.rows);
      setTransTypes(res.transTypes);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load print configs.');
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
      <ModuleHeader title="Print & Thermal" subtitle={`${rows.length} ${rows.length === 1 ? 'config' : 'configs'}  ·  A4 & Receipts`} backFallback="/me" badgeIcon="print-outline" />

      <View style={{ flex: 1, marginTop: 12 }}>
        {loading ? (
          <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
        ) : error ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r, i) => String(r.ThermalConfigUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="print-outline" title="No thermal configs yet" subtitle="Configure 58mm / 80mm receipt themes on the web ERP" />}
            renderItem={({ item }) => (
              <View style={st.card}>
                <View style={st.iconBox}><Ionicons name="print-outline" size={18} color={lux.emerald} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T style={st.name}>{String(transTypes[String(item.ModuleUID)] ?? item.TransType ?? item.ConfigName ?? 'Thermal Config')}</T>
                  <T style={st.meta}>{[item.PaperSize || '80mm', item.HeaderTitle].filter(Boolean).join(' · ')}</T>
                </View>
                <View style={st.pill}><T style={st.pillTxt}>{String(item.PaperSize || 'Receipt')}</T></View>
              </View>
            )}
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: lux.white, borderRadius: 16, padding: 13, borderWidth: 1, borderColor: lux.line, ...luxShadow },
  iconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, backgroundColor: lux.canvas, borderWidth: 1, borderColor: lux.line },
  pillTxt: { fontFamily: font.bold, fontSize: 10, color: lux.inkSoft },
});
