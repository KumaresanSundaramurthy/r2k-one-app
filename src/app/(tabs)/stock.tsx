import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View,
} from 'react-native';
import { T } from '@/lib/T';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getStats, getStockPage, type StockRow } from '@/lib/api';
import { app, fmtNum, txt } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { Reveal, Tap } from '@/lib/ui';

type StatusFilter = 'All' | 'LowStock' | 'OutOfStock' | 'Positive';
const CHIPS: { key: StatusFilter; label: string }[] = [
  { key: 'All', label: 'All' },
  { key: 'LowStock', label: 'Low' },
  { key: 'OutOfStock', label: 'Out' },
  { key: 'Positive', label: 'In stock' },
];

const tone = (row: StockRow) => {
  const qty = Number(row.AvailableQuantity || 0);
  const low = Number(row.LowStockAlertAt || 0);
  if (qty <= 0) return { fg: app.red, bg: app.redTint, label: 'Out of stock' };
  if (low > 0 && qty <= low) return { fg: app.amber, bg: app.amberTint, label: 'Low stock' };
  return { fg: app.green, bg: app.greenTint, label: 'In stock' };
};

export default function Stock() {
  const { session } = useAuth();
  const [rows, setRows] = useState<StockRow[]>([]);
  const [status, setStatus] = useState<StatusFilter>('All');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [stats, setStats] = useState<Record<string, number>>({});
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  const filter = useCallback(() => {
    const f: Record<string, unknown> = {};
    if (status !== 'All') f.StockStatus = status;
    if (debounced.trim()) f.Search = debounced.trim();
    return f;
  }, [status, debounced]);

  const load = useCallback(async (pageNo: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    replace ? setLoading(true) : setMore(true);
    setError('');
    try {
      const [res, st] = await Promise.all([
        getStockPage(session, pageNo, filter()),
        pageNo === 1 ? getStats(session) : Promise.resolve(null),
      ]);
      if (id !== reqId.current) return;
      setRows(prev => (replace ? res.rows : [...prev, ...res.rows]));
      setPage(res.pageNo);
      setTotal(res.total);
      if (st) setStats(st);
    } catch (e) {
      if (id !== reqId.current) return;
      setError(e instanceof ApiError ? e.message : 'Failed to load stock.');
      if (replace) setRows([]);
    } finally {
      if (id === reqId.current) { setLoading(false); setMore(false); }
    }
  }, [session, filter]);

  useEffect(() => { load(1, true); }, [load]);
  useFocusEffect(useCallback(() => { if (session) load(1, true); }, [session, load]));

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const renderItem = ({ item, index }: { item: StockRow; index: number }) => {
    const t = tone(item);
    const qty = Number(item.AvailableQuantity || 0);
    return (
      <Tap style={st.row} onPress={() => router.push(`/product/${item.ProductUID}?name=${encodeURIComponent(item.ItemName)}`)} label={item.ItemName}>
        <View style={st.rowMain}>
          <T style={st.itemName} numberOfLines={1}>{item.ItemName}</T>
          <T style={st.itemMeta} numberOfLines={1}>
            {[item.CategoryName, item.PartNumber].filter(Boolean).join(' · ') || '—'}
          </T>
        </View>
        <View style={st.rowRight}>
          <T style={[st.qty, { color: t.fg }]}>{fmtNum(qty)}</T>
          <View style={[st.tone, { backgroundColor: t.bg }]}>
            <T style={[st.toneTxt, { color: t.fg }]}>{t.label}</T>
          </View>
        </View>
      </Tap>
    );
  };

  return (
    <View style={st.screen}>
      <SafeAreaView edges={['top']} style={st.top}>
        <View style={st.head}>
          <T style={st.title}>Stock</T>
          <View style={st.countPill}>
            <T style={st.countTxt}>{total.toLocaleString('en-IN')}</T>
          </View>
        </View>

        <View style={st.search}>
          <Ionicons name="search-outline" size={18} color={app.ink4} />
          <TextInput
            style={st.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search item or part no."
            placeholderTextColor={app.ink4}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {!!search && (
            <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="Clear search">
              <Ionicons name="close-circle" size={17} color={app.ink4} />
            </Pressable>
          )}
        </View>

        <View style={st.chips}>
          {CHIPS.map(c => (
            <Pressable key={c.key} onPress={() => setStatus(c.key)} style={[st.chip, status === c.key && st.chipOn]}>
              <T style={[st.chipTxt, status === c.key && st.chipTxtOn]}>{c.label}</T>
            </Pressable>
          ))}
        </View>

        <View style={st.statBar}>
          <Stat label="Items" value={stats.totalCount ?? total} />
          <Stat label="Low" value={stats.lowStockCount} color={app.amber} />
          <Stat label="Out" value={stats.outOfStockCount} color={app.red} />
        </View>
      </SafeAreaView>

      {loading && rows.length === 0 ? (
        <View style={st.center}><ActivityIndicator size="large" color={app.coral} /></View>
      ) : error && rows.length === 0 ? (
        <View style={st.center}>
          <T style={st.errTxt}>{error}</T>
          <Pressable onPress={() => load(1, true)} style={st.retry}><T style={st.retryTxt}>Retry</T></Pressable>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={r => String(r.ProductUID)}
          renderItem={renderItem}
          contentContainerStyle={st.listBody}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={loading && rows.length > 0} onRefresh={() => load(1, true)} tintColor={app.coral} colors={[app.coral]} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => { if (!loading && !more && rows.length < total) load(page + 1, false); }}
          ListEmptyComponent={<T style={st.empty}>No items match this view.</T>}
          ListFooterComponent={more ? <ActivityIndicator style={{ margin: app.sp4 }} color={app.coral} /> : undefined}
        />
      )}
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value?: number; color?: string }) {
  return (
    <View style={st.stat}>
      <T style={[st.statVal, { color: color ?? app.ink }]}>{value == null ? '—' : fmtNum(value)}</T>
      <T style={st.statLbl}>{label}</T>
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: app.canvas },
  top: { paddingHorizontal: app.sp4, paddingTop: app.sp3, gap: app.sp3 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...txt.displaySm },
  countPill: { backgroundColor: app.surface, borderWidth: 1, borderColor: app.hair, borderRadius: app.pill, paddingHorizontal: app.sp3, paddingVertical: 4 },
  countTxt: { fontSize: 12.5, color: app.ink2, fontFamily: app.bold },

  search: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp2,
    height: 48, borderRadius: 15, paddingHorizontal: app.sp3,
    backgroundColor: app.surface, borderWidth: 1, borderColor: app.hair, ...app.card,
  },
  searchInput: { flex: 1, fontSize: 14.5, color: app.ink, fontFamily: app.med },

  chips: { flexDirection: 'row', gap: 7 },
  chip: { paddingHorizontal: app.sp3, paddingVertical: 7, borderRadius: app.pill, backgroundColor: app.surface, borderWidth: 1, borderColor: app.hair },
  chipOn: { backgroundColor: app.ink, borderColor: app.ink },
  chipTxt: { fontSize: 12.5, color: app.ink3, fontFamily: app.bold },
  chipTxtOn: { color: '#fff' },

  statBar: {
    flexDirection: 'row', backgroundColor: app.surfaceSunken, borderRadius: 16,
    borderWidth: 1, borderColor: app.hair, paddingVertical: app.sp3, marginBottom: app.sp2,
  },
  stat: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 21, fontFamily: app.serif },
  statLbl: { fontSize: 11, color: app.ink3, fontFamily: app.semi, marginTop: 2 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: app.sp8 },
  errTxt: { color: app.red, fontSize: 13.5, textAlign: 'center', marginBottom: app.sp3, fontFamily: app.med },
  retry: { paddingHorizontal: app.sp5, paddingVertical: app.sp2, backgroundColor: app.coral, borderRadius: 12 },
  retryTxt: { color: '#fff', fontFamily: app.bold },

  listBody: { padding: app.sp4, paddingBottom: 130 },
  row: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: app.surface, borderRadius: app.rLg, borderWidth: 1, borderColor: app.hair,
    padding: app.sp4, marginBottom: app.sp2, ...app.card,
  },
  rowMain: { flex: 1, paddingRight: app.sp2, minWidth: 0 },
  itemName: { fontSize: 14.5, color: app.ink, fontFamily: app.bold },
  itemMeta: { fontSize: 12, color: app.ink4, fontFamily: app.med, marginTop: 3 },
  rowRight: { alignItems: 'flex-end', gap: 5 },
  qty: { fontSize: 22, fontFamily: app.serif },
  tone: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 },
  toneTxt: { fontSize: 10, fontFamily: app.bold },
  empty: { textAlign: 'center', color: app.ink4, marginTop: app.sp8, fontFamily: app.med },
});
