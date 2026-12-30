import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getBankList } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function BanksSettings() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      setRows(await getBankList(session));
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load bank & cash accounts.');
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
      <ModuleHeader title="Bank & Cash" subtitle={`${rows.length} ${rows.length === 1 ? 'account' : 'accounts'}  ·  UPI & Balances`} backFallback="/me" badgeIcon="card-outline" />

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
            keyExtractor={(r, i) => String(r.BankAccountUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="card-outline" title="No bank or cash accounts" />}
            renderItem={({ item }) => {
              const isCash = Number(item.IsCash ?? 0) === 1;
              const isDef = Number(item.IsDefault ?? 0) === 1;
              const bal = Number(item.CurrentBalance ?? item.OpeningBalance ?? 0);
              return (
                <View style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: isCash ? lux.amberTint : lux.sageTint }]}>
                    <Ionicons name={isCash ? 'cash-outline' : 'business-outline'} size={18} color={isCash ? lux.amber : lux.emerald} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={st.topLine}>
                      <T style={st.name} numberOfLines={1}>{String(item.AccountName || item.BankName || 'Account')}</T>
                      {isDef && <View style={st.defPill}><T style={st.defTxt}>Default</T></View>}
                    </View>
                    <T style={st.meta} numberOfLines={1}>
                      {[item.BankName, item.AccountNumber, item.UPIId].filter(Boolean).join(' · ') || (isCash ? 'Cash in hand' : 'Bank account')}
                    </T>
                  </View>
                  <T style={st.bal}>₹{fmtIndian(bal)}</T>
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
  defPill: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 999, backgroundColor: lux.sageTint },
  defTxt: { fontFamily: font.bold, fontSize: 9.5, color: lux.emeraldDeep },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  bal: { fontFamily: font.serif, fontSize: 18, color: lux.ink, flexShrink: 0 },
});
