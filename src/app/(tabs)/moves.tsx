import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { T } from '@/lib/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError, getTimelinePage } from '@/lib/api';
import { app, fmtNum, txt } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';

type Move = {
  LedgerUID?: number;
  ItemName?: string;
  MovementType?: string;
  Quantity?: number;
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

  const renderItem = ({ item, index }: { item: Move; index: number }) => {
    const isIn = String(item.MovementType || '').toUpperCase() === 'IN';
    const fg = isIn ? app.green : app.red;
    const bg = isIn ? app.greenTint : app.redTint;
    return (
      <View style={st.row}>
        <View style={[st.badge, { backgroundColor: bg }]}>
          <Ionicons name={isIn ? 'arrow-down' : 'arrow-up'} size={16} color={fg} />
        </View>
        <View style={st.main}>
          <T style={st.name} numberOfLines={1}>{item.ItemName || '—'}</T>
          <T style={st.meta} numberOfLines={1}>
            {String(item.EffectiveDate || '').slice(0, 10)}
            {item.TransNumber ? ` · ${item.TransNumber}` : ''}
            {item.CreatedByName ? ` · ${item.CreatedByName}` : ''}
          </T>
        </View>
        <T style={[st.qty, { color: fg }]}>{isIn ? '+' : '−'}{fmtNum(Number(item.Quantity || 0))}</T>
      </View>
    );
  };

  return (
    <View style={st.screen}>
      <SafeAreaView edges={['top']}>
        <View style={st.head}>
          <T style={st.title}>Movements</T>
          <T style={st.subtitle}>Every stock in &amp; out, newest first</T>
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
          keyExtractor={(r, i) => String(r.LedgerUID ?? i)}
          renderItem={renderItem}
          contentContainerStyle={st.listBody}
          refreshControl={<RefreshControl refreshing={loading && rows.length > 0} onRefresh={() => load(1, true)} tintColor={app.coral} colors={[app.coral]} />}
          onEndReachedThreshold={0.4}
          onEndReached={() => { if (!loading && !more && rows.length < total) load(page + 1, false); }}
          ListEmptyComponent={<T style={st.empty}>No stock movements yet.</T>}
          ListFooterComponent={more ? <ActivityIndicator style={{ margin: app.sp4 }} color={app.coral} /> : undefined}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: app.canvas },
  head: { paddingHorizontal: app.sp4, paddingTop: app.sp3, paddingBottom: app.sp2 },
  title: { ...txt.displaySm },
  subtitle: { fontSize: 12.5, color: app.ink3, fontFamily: app.med, marginTop: 2 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: app.sp8 },
  errTxt: { color: app.red, marginBottom: app.sp3, textAlign: 'center', fontFamily: app.med },
  retry: { paddingHorizontal: app.sp5, paddingVertical: app.sp2, backgroundColor: app.coral, borderRadius: 12 },
  retryTxt: { color: '#fff', fontFamily: app.bold },

  listBody: { padding: app.sp4, paddingTop: app.sp2, paddingBottom: 130 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp3,
    backgroundColor: app.surface, borderRadius: app.rLg, borderWidth: 1, borderColor: app.hair,
    padding: app.sp4, marginBottom: app.sp2, ...app.card,
  },
  badge: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, minWidth: 0 },
  name: { fontSize: 14.5, color: app.ink, fontFamily: app.bold },
  meta: { fontSize: 12, color: app.ink4, fontFamily: app.med, marginTop: 3 },
  qty: { fontSize: 20, fontFamily: app.serif },
  empty: { textAlign: 'center', color: app.ink4, marginTop: app.sp8, fontFamily: app.med },
});
