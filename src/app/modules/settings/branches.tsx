import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getBranchesPage } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function BranchesSettings() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getBranchesPage(session, 1, 50);
      setRows(res.rows);
      setTotal(res.total);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load branches.');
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
      <ModuleHeader title="Branches" subtitle={`${total} ${total === 1 ? 'location' : 'locations'}  ·  Organisation`} backFallback="/me" badgeIcon="git-branch-outline" />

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
            keyExtractor={(r, i) => String(r.BranchUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="git-branch-outline" title="No branches found" />}
            renderItem={({ item }) => {
              const isHQ = Number(item.IsHeadOffice ?? 0) === 1;
              const active = Number(item.IsActive ?? 1) === 1;
              return (
                <View style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: isHQ ? lux.goldSoft : lux.sageTint }]}>
                    <Ionicons name="business-outline" size={18} color={isHQ ? lux.goldDeep : lux.emerald} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={st.topLine}>
                      <T style={st.name} numberOfLines={1}>{String(item.BranchName ?? 'Branch')}</T>
                      {isHQ && <View style={st.hqPill}><T style={st.hqTxt}>HQ</T></View>}
                    </View>
                    <T style={st.meta} numberOfLines={1}>
                      {[item.BranchCode, item.CityText ?? item.City, item.StateText ?? item.State].filter(Boolean).join(' · ') || 'Location'}
                    </T>
                  </View>
                  <View style={[st.statusPill, { backgroundColor: active ? lux.sageTint : '#F1F3F2' }]}>
                    <T style={[st.statusTxt, { color: active ? lux.emeraldDeep : lux.inkMuted }]}>{active ? 'Active' : 'Inactive'}</T>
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
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: font.bold, fontSize: 14, color: lux.ink, flexShrink: 1 },
  hqPill: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 999, backgroundColor: lux.goldSoft, borderWidth: 1, borderColor: lux.goldLine },
  hqTxt: { fontFamily: font.bold, fontSize: 9.5, color: lux.goldDeep },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  statusTxt: { fontFamily: font.bold, fontSize: 10 },
});
