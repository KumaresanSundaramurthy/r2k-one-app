import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { useFocusEffect } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getStats, getStockPage, type StockRow } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, gap, radius } from '@/lib/theme';

type StatusFilter = 'All' | 'LowStock' | 'OutOfStock' | 'Positive';
const TABS: { key: StatusFilter; label: string }[] = [
  { key: 'All', label: 'All' },
  { key: 'LowStock', label: 'Low' },
  { key: 'OutOfStock', label: 'Out' },
  { key: 'Positive', label: 'In stock' },
];

const fmtQty = (n: number) => {
  const v = Number(n || 0);
  return Number.isInteger(v) ? v.toLocaleString('en-IN') : v.toLocaleString('en-IN', { maximumFractionDigits: 3 });
};

const stockTone = (row: StockRow) => {
  const qty = Number(row.AvailableQuantity || 0);
  const low = Number(row.LowStockAlertAt || 0);
  if (qty <= 0) return { color: colors.bad, bg: colors.badBg, label: 'Out of stock' };
  if (low > 0 && qty <= low) return { color: colors.warn, bg: colors.warnBg, label: `Low · alert ≤ ${fmtQty(low)}` };
  return { color: colors.ok, bg: colors.okBg, label: 'In stock' };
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
      if (id !== reqId.current) return; // stale response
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

  /* Reset + reload whenever the filter/search changes. */
  useEffect(() => { load(1, true); }, [load]);

  /* Refresh silently when returning to the tab (e.g. after an adjustment). */
  useFocusEffect(useCallback(() => { if (session) load(1, true); }, [session, load]));

  /* Debounce the search box. */
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), 350);
    return () => clearTimeout(t);
  }, [search]);

  const renderItem = ({ item }: { item: StockRow }) => {
    const tone = stockTone(item);
    return (
      <Pressable style={s.row} onPress={() => router.push(`/product/${item.ProductUID}?name=${encodeURIComponent(item.ItemName)}`)}>
        <View style={s.rowMain}>
          <Text style={s.name} numberOfLines={1}>{item.ItemName}</Text>
          {!!item.CategoryName && <Text style={s.meta}>{item.CategoryName}{item.PartNumber ? ` · ${item.PartNumber}` : ''}</Text>}
        </View>
        <View style={s.rowRight}>
          <Text style={[s.qty, { color: tone.color }]}>{fmtQty(Number(item.AvailableQuantity || 0))}</Text>
          <View style={[s.badge, { backgroundColor: tone.bg }]}>
            <Text style={[s.badgeTxt, { color: tone.color }]}>{tone.label}</Text>
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={s.screen}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: colors.bg }}>
        <View style={s.header}>
          <TextInput
            style={s.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search item, part no."
            placeholderTextColor={colors.faint}
            autoCapitalize="none"
            returnKeyType="search"
          />
          <View style={s.tabs}>
            {TABS.map(t => (
              <Pressable key={t.key} onPress={() => setStatus(t.key)} style={[s.tab, status === t.key && s.tabOn]}>
                <Text style={[s.tabTxt, status === t.key && s.tabTxtOn]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
        <View style={s.statBar}>
          <Stat label="Items" value={(stats.totalCount ?? total) as number} color={colors.text} />
          <Stat label="Low stock" value={stats.lowStockCount as number} color={colors.warn} />
          <Stat label="Out of stock" value={stats.outOfStockCount as number} color={colors.bad} />
        </View>
        </View>
      </SafeAreaView>

      {loading ? (
        <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : error ? (
        <View style={s.center}>
          <Text style={s.errTxt}>{error}</Text>
          <Pressable onPress={() => load(1, true)} style={s.retry}><Text style={s.retryTxt}>Retry</Text></Pressable>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={r => String(r.ProductUID)}
          renderItem={renderItem}
          contentContainerStyle={{ padding: gap.m, paddingBottom: 120 }}
          refreshControl={<RefreshControl refreshing={loading && rows.length > 0} onRefresh={() => load(1, true)} tintColor={colors.primary} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => { if (!loading && !more && rows.length < total) load(page + 1, false); }}
          ListEmptyComponent={<Text style={s.empty}>No items match this view.</Text>}
          ListFooterComponent={more ? <ActivityIndicator style={{ margin: gap.m }} color={colors.primary} /> : undefined}
        />
      )}
    </View>
  );
}

function Stat({ label, value, color }: { label: string; value?: number; color: string }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statVal, { color }]}>{value == null ? '—' : fmtQty(value)}</Text>
      <Text style={s.statLbl}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: gap.m, paddingTop: gap.s, paddingBottom: gap.xs, gap: gap.s },
  search: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, paddingHorizontal: gap.m, paddingVertical: 10, fontSize: 15, color: colors.text },
  tabs: { flexDirection: 'row', gap: 6 },
  tab: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  tabOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabTxt: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  tabTxtOn: { color: '#fff' },
  statBar: { flexDirection: 'row', backgroundColor: colors.creamBar, borderRadius: radius.card, paddingVertical: gap.s, borderWidth: 1, borderColor: colors.border },
  stat: { flex: 1, alignItems: 'center' },
  statVal: { fontSize: 18, fontWeight: '800' },
  statLbl: { fontSize: 11, color: colors.muted, marginTop: 2 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: gap.xl },
  errTxt: { color: colors.bad, fontSize: 14, textAlign: 'center', marginBottom: gap.m },
  retry: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: colors.primary, borderRadius: radius.input },
  retryTxt: { color: '#fff', fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.card, padding: gap.m, marginBottom: gap.s, borderWidth: 1, borderColor: colors.border },
  rowMain: { flex: 1, paddingRight: gap.s },
  name: { fontSize: 15, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  qty: { fontSize: 18, fontWeight: '800' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeTxt: { fontSize: 10, fontWeight: '700' },
  empty: { textAlign: 'center', color: colors.muted, marginTop: gap.xl },
});
