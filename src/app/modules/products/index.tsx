import { Stack, router } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { T } from '@/lib/T';

import { app, fmtNum } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { getStockPage, type StockRow } from '@/lib/api';
import { Reveal, Tap } from '@/lib/ui';

/* Reuses the existing getStockPage API — products list is the same data */
export default function Products() {
  const { session } = useAuth();
  const [rows, setRows] = useState<StockRow[]>([]);
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    if (!session) return;
    const id = ++reqId.current;
    setLoading(true); setError('');
    try {
      const res = await getStockPage(session, 1, debounced.trim() ? { Search: debounced.trim() } : {}, 30);
      if (id !== reqId.current) return;
      setRows(res.rows);
    } catch {
      if (id !== reqId.current) return;
      setError('Failed to load products.');
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [session, debounced]);

  useEffect(() => { load(); }, [load]);

  const renderItem = ({ item, index }: { item: StockRow; index: number }) => (
    <Reveal delay={index * 20}>
      <Tap
        style={st.row}
        label={item.ItemName}
        onPress={() => router.push(`/product/${item.ProductUID}?name=${encodeURIComponent(item.ItemName)}`)}
      >
        <View style={[st.iconBox, { backgroundColor: app.amberTint }]}>
          <Ionicons name="pricetag-outline" size={18} color={app.amber} />
        </View>
        <View style={st.rowMain}>
          <T style={st.rowTitle} numberOfLines={1}>{item.ItemName}</T>
          <T style={st.rowMeta} numberOfLines={1}>
            {[item.CategoryName, item.PartNumber].filter(Boolean).join(' · ') || '—'}
          </T>
        </View>
        <View style={st.rowRight}>
          <T style={st.qty}>{fmtNum(Number(item.AvailableQuantity || 0))}</T>
          <T style={st.unit}>{item.UnitName || 'unit'}</T>
        </View>
      </Tap>
    </Reveal>
  );

  return (
    <View style={st.root}>
      <Stack.Screen options={{ title: 'Products' }} />
      <SafeAreaView edges={['bottom']} style={st.safe}>
        <View style={st.search}>
          <Ionicons name="search-outline" size={18} color={app.ink4} />
          <TextInput
            style={st.searchInput} value={search} onChangeText={setSearch}
            placeholder="Search product or part no."
            placeholderTextColor={app.ink4} autoCapitalize="none" returnKeyType="search"
          />
          {!!search && <Pressable onPress={() => setSearch('')} hitSlop={8}><Ionicons name="close-circle" size={17} color={app.ink4} /></Pressable>}
        </View>
        {loading ? (
          <View style={st.center}><ActivityIndicator size="large" color={app.amber} /></View>
        ) : error ? (
          <View style={st.center}>
            <T style={st.errTxt}>{error}</T>
            <Pressable onPress={load} style={[st.retry, { backgroundColor: app.amber }]}><T style={st.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows} keyExtractor={r => String(r.ProductUID)} renderItem={renderItem}
            contentContainerStyle={st.listBody}
            refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor={app.amber} colors={[app.amber]} />}
            ListEmptyComponent={
              <View style={st.empty}>
                <Ionicons name="pricetag-outline" size={40} color={app.ink4} />
                <T style={st.emptyTxt}>No products found</T>
                <T style={st.emptySub}>Try a different search term</T>
              </View>
            }
          />
        )}
      </SafeAreaView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: app.canvas },
  safe: { flex: 1 },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp2,
    height: 48, marginHorizontal: app.sp4, marginBottom: app.sp3,
    borderRadius: 15, paddingHorizontal: app.sp3,
    backgroundColor: app.surface, borderWidth: 1, borderColor: app.hair, ...app.card,
  },
  searchInput: { flex: 1, fontSize: 14.5, color: app.ink, fontFamily: app.med },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: app.sp8 },
  errTxt: { color: app.red, textAlign: 'center', marginBottom: app.sp3, fontFamily: app.med },
  retry: { paddingHorizontal: app.sp5, paddingVertical: app.sp2, borderRadius: 12 },
  retryTxt: { color: '#fff', fontFamily: app.bold },
  listBody: { paddingHorizontal: app.sp4, paddingBottom: 40, gap: app.sp2 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp3,
    backgroundColor: app.surface, borderRadius: app.rLg,
    borderWidth: 1, borderColor: app.hair, padding: app.sp4, ...app.card,
  },
  iconBox: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rowMain: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 14.5, fontFamily: app.bold, color: app.ink },
  rowMeta: { fontSize: 12, fontFamily: app.med, color: app.ink4, marginTop: 2 },
  rowRight: { alignItems: 'flex-end' },
  qty: { fontSize: 18, fontFamily: app.serif, color: app.ink },
  unit: { fontSize: 11, fontFamily: app.semi, color: app.ink4, marginTop: 1 },
  empty: { alignItems: 'center', paddingTop: 80, gap: app.sp2 },
  emptyTxt: { fontSize: 16, fontFamily: app.bold, color: app.ink2, marginTop: app.sp2 },
  emptySub: { fontSize: 13, fontFamily: app.med, color: app.ink4 },
});
