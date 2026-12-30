/**
 * Journal Entries screen — built on `@/lib/ModuleUI` & `@/lib/appTheme`.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getJournalListPage } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { fmtDate } from '@/lib/datePresets';
import { ModuleEmptyState, ModuleHeader, SearchFilterRow, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function JournalsScreen() {
  const { session } = useAuth();
  const dateFmt = session?.GenSettings?.ListDateFormat ?? 'd M Y';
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
      const res = await getJournalListPage(session, pg, debounced, 30);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? res.rows : [...prev, ...res.rows]));
      setTotal(res.total);
      setPageNo(res.pageNo);
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) setError(e?.message ?? 'Failed to load journals.');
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
        title="Journals"
        subtitle={`${total} ${total === 1 ? 'entry' : 'entries'}  ·  General Journal`}
        badgeIcon="swap-horizontal-outline"
      />

      <View style={ms.pad}>
        <SearchFilterRow value={search} onChangeText={setSearch} placeholder="Search journal no. or narration…" />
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
            keyExtractor={(r, i) => String(r.JournalUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(1, true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            onEndReached={() => { if (!more && !loading && rows.length < total) load(pageNo + 1, false); }}
            onEndReachedThreshold={0.35}
            ListEmptyComponent={<ModuleEmptyState icon="swap-horizontal-outline" title="No journal entries found" />}
            renderItem={({ item }) => {
              const no = String(item.JournalNumber ?? item.JournalNo ?? `JRN-${item.JournalUID}`);
              const refType = String(item.ReferenceType ?? 'Journal');
              const dateDisp = fmtDate(String(item.JournalDate ?? ''), dateFmt);
              const amt = Number(item.TotalDebit ?? item.TotalAmount ?? item.Amount ?? 0);
              return (
                <View style={st.card}>
                  <View style={st.iconBox}>
                    <Ionicons name="swap-horizontal-outline" size={16} color={lux.slate} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={st.name} numberOfLines={1}>{String(item.Narration || no)}</T>
                    <T style={st.meta} numberOfLines={1}>{[no, refType, dateDisp].filter(Boolean).join(' · ')}</T>
                  </View>
                  <T style={st.amt}>₹{fmtIndian(amt)}</T>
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
  iconBox: { width: 36, height: 36, borderRadius: 11, backgroundColor: lux.slateTint, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  amt: { fontFamily: font.serif, fontSize: 17.5, color: lux.ink },
});
