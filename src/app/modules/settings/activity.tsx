import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getActivityLogPage } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, SearchFilterRow, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function ActivityLogSettings() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getActivityLogPage(session, 1, debounced, 40);
      setRows(res.rows);
      setTotal(res.total);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load activity log.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, debounced]);

  useEffect(() => { load(); }, [load]);

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader title="Activity Log" subtitle={`${total} ${total === 1 ? 'event' : 'events'}  ·  Audit Trail`} backFallback="/me" badgeIcon="time-outline" />

      <View style={ms.pad}>
        <SearchFilterRow value={search} onChangeText={setSearch} placeholder="Search action, user or summary…" />
      </View>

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
            keyExtractor={(r, i) => String(r.LogUID ?? r.AuditUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="time-outline" title="No activity logs found" />}
            renderItem={({ item }) => (
              <View style={st.card}>
                <View style={st.iconBox}><Ionicons name="pulse-outline" size={16} color={lux.slate} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T style={st.title} numberOfLines={2}>{String(item.Summary ?? item.Action ?? 'Activity')}</T>
                  <T style={st.meta} numberOfLines={1}>
                    {[item.UserName || item.PerformedBy, item.Module, String(item.CreatedOn ?? '').slice(0, 16)].filter(Boolean).join(' · ')}
                  </T>
                </View>
              </View>
            )}
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: lux.white, borderRadius: 15, padding: 12, borderWidth: 1, borderColor: lux.line, ...luxShadow },
  iconBox: { width: 34, height: 34, borderRadius: 10, backgroundColor: lux.slateTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.bold, fontSize: 13, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11, color: lux.inkMuted },
});
