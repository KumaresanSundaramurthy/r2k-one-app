import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ApiError, getTimelinePage } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, gap, radius } from '@/lib/theme';

type Move = {
  LedgerUID?: number;
  ItemName?: string;
  MovementType?: string;
  Quantity?: number;
  Price?: number;
  TransNumber?: string;
  EffectiveDate?: string;
  CreatedByName?: string;
};

export default function Moves() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Move[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  const load = useCallback(async (pageNo: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    replace ? setLoading(true) : setMore(true);
    setError('');
    try {
      const res = await getTimelinePage(session, pageNo, {});
      if (id !== reqId.current) return;
      setRows(prev => (replace ? res.rows : [...prev, ...res.rows]));
      setPage(res.pageNo);
      setTotal(res.total);
    } catch (e) {
      if (id !== reqId.current) return;
      setError(e instanceof ApiError ? e.message : 'Failed to load movements.');
    } finally {
      if (id === reqId.current) { setLoading(false); setMore(false); }
    }
  }, [session]);

  useEffect(() => { load(1, true); }, [load]);

  const renderItem = ({ item }: { item: Move }) => {
    const isIn = String(item.MovementType || '').toUpperCase() === 'IN';
    return (
      <View style={s.row}>
        <View style={[s.pill, { backgroundColor: isIn ? colors.okBg : colors.badBg }]}>
          <Text style={[s.pillTxt, { color: isIn ? colors.ok : colors.bad }]}>{isIn ? '+IN' : '−OUT'}</Text>
        </View>
        <View style={s.main}>
          <Text style={s.name} numberOfLines={1}>{item.ItemName || '—'}</Text>
          <Text style={s.meta}>
            {item.EffectiveDate || ''}{item.TransNumber ? ` · ${item.TransNumber}` : ''}{item.CreatedByName ? ` · ${item.CreatedByName}` : ''}
          </Text>
        </View>
        <Text style={[s.qty, { color: isIn ? colors.ok : colors.bad }]}>
          {isIn ? '+' : '−'}{Number(item.Quantity || 0).toLocaleString('en-IN', { maximumFractionDigits: 3 })}
        </Text>
      </View>
    );
  };

  if (loading) return <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  if (error) {
    return (
      <View style={s.center}>
        <Text style={s.errTxt}>{error}</Text>
        <Pressable onPress={() => load(1, true)} style={s.retry}><Text style={s.retryTxt}>Retry</Text></Pressable>
      </View>
    );
  }

  return (
    <FlatList
      style={s.screen}
      contentContainerStyle={{ padding: gap.m, paddingTop: 62, paddingBottom: 120 }}
      data={rows}
      keyExtractor={(r, i) => String(r.LedgerUID ?? i)}
      renderItem={renderItem}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(1, true)} tintColor={colors.primary} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => { if (!loading && !more && rows.length < total) load(page + 1, false); }}
      ListEmptyComponent={<Text style={s.empty}>No stock movements yet.</Text>}
      ListFooterComponent={more ? <ActivityIndicator style={{ margin: gap.m }} color={colors.primary} /> : undefined}
    />
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: gap.xl, backgroundColor: colors.bg },
  errTxt: { color: colors.bad, marginBottom: gap.m, textAlign: 'center' },
  retry: { paddingHorizontal: 20, paddingVertical: 10, backgroundColor: colors.primary, borderRadius: radius.input },
  retryTxt: { color: '#fff', fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderRadius: radius.card, padding: gap.m, marginBottom: gap.s, borderWidth: 1, borderColor: colors.border },
  pill: { paddingHorizontal: 8, paddingVertical: 5, borderRadius: 6, marginRight: gap.m, minWidth: 46, alignItems: 'center' },
  pillTxt: { fontSize: 11, fontWeight: '800' },
  main: { flex: 1, paddingRight: gap.s },
  name: { fontSize: 14, fontWeight: '600', color: colors.ink },
  meta: { fontSize: 11, color: colors.muted, marginTop: 2 },
  qty: { fontSize: 16, fontWeight: '800' },
  empty: { textAlign: 'center', color: colors.muted, marginTop: gap.xl },
});
