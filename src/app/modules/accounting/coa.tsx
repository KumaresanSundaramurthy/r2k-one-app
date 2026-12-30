/**
 * Chart of Accounts screen — built on `@/lib/ModuleUI` & `@/lib/appTheme`.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getChartOfAccountsPage } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, SearchFilterRow, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

function typeColor(typ: string): { bg: string; fg: string } {
  const s = typ.toLowerCase();
  if (s.includes('asset') || s.includes('bank') || s.includes('cash')) return { bg: lux.sageTint, fg: lux.emeraldDeep };
  if (s.includes('income')) return { bg: lux.tealTint, fg: lux.teal };
  if (s.includes('expense')) return { bg: lux.redTint, fg: lux.red };
  if (s.includes('liab')) return { bg: lux.amberTint, fg: lux.amber };
  return { bg: lux.slateTint, fg: lux.slate };
}

export default function ChartOfAccountsScreen() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (pg: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setMore(true);
    try {
      const res = await getChartOfAccountsPage(session, pg, debounced, 40);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? res.rows : [...prev, ...res.rows]));
      setTotal(res.total);
      setPageNo(res.pageNo);
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) setError(e?.message ?? 'Failed to load chart of accounts.');
    } finally {
      if (id === reqId.current) { setLoading(false); setMore(false); setRefreshing(false); }
    }
  }, [session, debounced]);

  useEffect(() => { load(1, true); }, [load]);

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Chart of Accts"
        subtitle={`${total} ${total === 1 ? 'ledger' : 'ledgers'}  ·  Accounting`}
        badgeIcon="list-outline"
      />

      <View style={ms.pad}>
        <SearchFilterRow value={search} onChangeText={setSearch} placeholder="Search ledger name or code…" />
      </View>

      <View style={{ flex: 1, marginTop: 12 }}>
        {loading && rows.length === 0 ? (
          <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
        ) : error && rows.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load(1, true)} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r, i) => String(r.LedgerUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(1, true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            onEndReached={() => { if (!more && !loading && rows.length < total) load(pageNo + 1, false); }}
            onEndReachedThreshold={0.35}
            ListEmptyComponent={<ModuleEmptyState icon="list-outline" title="No ledgers found" />}
            renderItem={({ item }) => {
              const typ = String(item.LedgerType ?? 'Account');
              const tc = typeColor(typ);
              const bal = Number(item.CurrentBalance ?? item.OpeningBalance ?? 0);
              return (
                <View style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: tc.bg }]}>
                    <Ionicons name="book-outline" size={16} color={tc.fg} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={st.name} numberOfLines={1}>{String(item.LedgerName ?? 'Ledger')}</T>
                    <T style={st.meta} numberOfLines={1}>{[item.LedgerCode, typ].filter(Boolean).join(' · ')}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 2 }}>
                    <T style={st.amt}>₹{fmtIndian(Math.abs(bal))}</T>
                    <T style={st.side}>{String(item.CurrentBalanceType ?? item.OpeningBalanceType ?? '')}</T>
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
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    backgroundColor: lux.white, borderRadius: 15, paddingVertical: 11, paddingHorizontal: 13,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconBox: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  amt: { fontFamily: font.serif, fontSize: 17.5, color: lux.ink },
  side: { fontFamily: font.bold, fontSize: 9.5, color: lux.inkFaint },
});
