import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getPrefixConfigList } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function PrefixesSettings() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [modules, setModules] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getPrefixConfigList(session);
      setRows(res.rows);
      setModules(res.modules);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load prefix settings.');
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
      <ModuleHeader title="Invoice & Prefix" subtitle={`${rows.length} ${rows.length === 1 ? 'prefix' : 'prefixes'}  ·  Numbering`} backFallback="/me" badgeIcon="receipt-outline" />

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
            keyExtractor={(r, i) => String(r.PrefixUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="receipt-outline" title="No prefixes configured" />}
            renderItem={({ item }) => {
              const modName = String(modules[String(item.ModuleUID)] ?? item.ModuleName ?? `Module ${item.ModuleUID ?? ''}`);
              const isDef = Number(item.IsDefault ?? 0) === 1;
              return (
                <View style={st.card}>
                  <View style={st.iconBox}><Ionicons name="pricetag-outline" size={17} color={lux.emerald} /></View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={st.topLine}>
                      <T style={st.name}>{String(item.Name ?? 'Prefix')}</T>
                      {isDef && <View style={st.defPill}><T style={st.defTxt}>Default</T></View>}
                    </View>
                    <T style={st.meta}>{modName}  ·  Sep: “{String(item.Separator ?? '/')}”  ·  Pad: {String(item.NumberPadding ?? 3)}</T>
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
  iconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center' },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  defPill: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 999, backgroundColor: lux.sageTint },
  defTxt: { fontFamily: font.bold, fontSize: 9.5, color: lux.emeraldDeep },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
});
