/**
 * Expenses module screen — uses getExpensePage (separate endpoint from transactions).
 */
import { Stack, router } from 'expo-router';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl,
  StyleSheet, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import { T } from '@/lib/T';

import { app, fmtMoney } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { Pill, Reveal } from '@/lib/ui';
import { getExpensePage, ExpenseRow, TransFilter } from '@/lib/api';
import { DatePreset, fmtDate, presetDates } from '@/lib/datePresets';
import DateFilterPicker from '@/lib/DateFilterPicker';

const STATUS_TONE: Record<string, { bg: string; fg: string }> = {
  Paid:      { bg: app.greenTint,     fg: app.green },
  Partial:   { bg: app.amberTint,     fg: app.amber },
  Pending:   { bg: app.redTint,       fg: app.red },
  Unpaid:    { bg: app.redTint,       fg: app.red },
  Cancelled: { bg: app.surfaceSunken, fg: app.ink3 },
};

const ACCENT      = app.red;
const ACCENT_TINT = app.redTint;
const ROW_LIMIT   = 25;

export default function Expenses() {
  const { session } = useAuth();
  const dateFmt: string = session?.GenSettings?.ListDateFormat ?? 'd M Y';

  const [rows, setRows]           = useState<ExpenseRow[]>([]);
  const [search, setSearch]       = useState('');
  const [preset, setPreset]       = useState<DatePreset>('this_month');
  const [loading, setLoading]     = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError]         = useState('');
  const [pageNo, setPageNo]       = useState(1);
  const [total, setTotal]         = useState(0);
  const reqId = useRef(0);

  const fetchPage = useCallback(async (pg: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setLoadingMore(true);
    try {
      const { DateFrom, DateTo } = presetDates(preset);
      const filter: TransFilter = {
        ...(search.trim() ? { Name: search.trim() } : {}),
        ...(DateFrom ? { DateFrom } : {}),
        ...(DateTo   ? { DateTo }   : {}),
      };
      const res = await getExpensePage(session, pg, filter, ROW_LIMIT);
      if (id !== reqId.current) return;
      setRows(prev => replace ? res.rows : [...prev, ...res.rows]);
      setTotal(res.total);
      setPageNo(res.pageNo);
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) setError(e?.message ?? 'Failed to load expenses.');
    } finally {
      if (id === reqId.current) {
        setLoading(false); setLoadingMore(false); setRefreshing(false);
      }
    }
  }, [session, search, preset]);

  useEffect(() => { fetchPage(1, true); }, [fetchPage]);

  const onRefresh    = useCallback(() => { setRefreshing(true); fetchPage(1, true); }, [fetchPage]);
  const onEndReached = useCallback(() => {
    if (loadingMore || loading || rows.length >= total) return;
    fetchPage(pageNo + 1, false);
  }, [loadingMore, loading, rows.length, total, pageNo, fetchPage]);

  const renderItem = ({ item, index }: { item: ExpenseRow; index: number }) => {
    /* Line 1: expense number */
    const docNum = (item.ExpenseNumber || '').trim() || `#${item.ExpenseUID}`;
    /* Line 2: category · date (no dash when category missing) */
    const label    = item.CategoryName || item.Notes || '';
    const dateDisp = fmtDate(item.ExpenseDate, dateFmt);
    const metaLine = [label, dateDisp].filter(Boolean).join(' · ');
    const statusLabel = item.DocStatus || 'Pending';
    const tone = STATUS_TONE[statusLabel] ?? STATUS_TONE.Pending;

    return (
      <Reveal delay={index * 20}>
        <View style={st.row}>
          <View style={[st.rowIcon, { backgroundColor: ACCENT_TINT }]}>
            <Ionicons name="trending-down-outline" size={18} color={ACCENT} />
          </View>
          <View style={st.rowMain}>
            <T style={st.rowTitle} numberOfLines={1}>{docNum}</T>
            {!!metaLine && <T style={st.rowMeta} numberOfLines={1}>{metaLine}</T>}
          </View>
          <View style={st.rowRight}>
            <T style={[st.rowAmt, { color: ACCENT }]}>−₹{fmtMoney(item.NetAmount)}</T>
            <Pill text={statusLabel} tone={tone} />
          </View>
        </View>
      </Reveal>
    );
  };

  return (
    <View style={st.root}>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={12} style={st.backBtn}>
              <Ionicons name="chevron-back" size={26} color={app.ink} />
            </Pressable>
          ),
          headerTitle: () => (
            <View style={st.headerTitle}>
              <View style={[st.headerIcon, { backgroundColor: ACCENT_TINT }]}>
                <Ionicons name="trending-down-outline" size={16} color={ACCENT} />
              </View>
              <T style={st.headerTitleTxt}>Expenses</T>
            </View>
          ),
        }}
      />

      <SafeAreaView edges={['bottom']} style={st.safe}>

        <View style={st.filterRow}>
          <View style={st.searchWrap}>
            <Ionicons name="search-outline" size={17} color={app.ink4} />
            <TextInput
              style={st.searchInput}
              value={search}
              onChangeText={setSearch}
              placeholder="Search category, notes or no."
              placeholderTextColor={app.ink4}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {!!search && (
              <Pressable onPress={() => setSearch('')} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={app.ink4} />
              </Pressable>
            )}
          </View>

          <DateFilterPicker
            preset={preset}
            onChange={setPreset}
            accent={ACCENT}
            accentTint={ACCENT_TINT}
            dateFmt={dateFmt}
          />
        </View>

        {!loading && total > 0 && (
          <T style={st.countLine}>{total} expense{total !== 1 ? 's' : ''}</T>
        )}

        {loading ? (
          <View style={st.center}><ActivityIndicator size="large" color={ACCENT} /></View>
        ) : error ? (
          <View style={st.center}>
            <T style={st.errTxt}>{error}</T>
            <Pressable onPress={() => fetchPage(1, true)} style={[st.retry, { backgroundColor: ACCENT }]}>
              <T style={st.retryTxt}>Retry</T>
            </Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={r => String(r.ExpenseUID)}
            renderItem={renderItem}
            contentContainerStyle={st.listBody}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ACCENT} colors={[ACCENT]} />
            }
            onEndReached={onEndReached}
            onEndReachedThreshold={0.3}
            ListFooterComponent={
              loadingMore
                ? <View style={st.footerLoader}><ActivityIndicator size="small" color={ACCENT} /></View>
                : rows.length >= total && rows.length > 0
                  ? <T style={st.footerEnd}>All caught up</T>
                  : undefined
            }
            ListEmptyComponent={
              <View style={st.empty}>
                <Ionicons name="trending-down-outline" size={40} color={app.ink4} />
                <T style={st.emptyTxt}>No expenses found</T>
                <T style={st.emptySub}>Try a different search or date range</T>
              </View>
            }
          />
        )}
      </SafeAreaView>

      <Pressable
        style={[st.fab, { backgroundColor: ACCENT, shadowColor: ACCENT }]}
        onPress={() => { /* TODO: navigate to create expense form */ }}
      >
        <Ionicons name="add" size={26} color="#fff" />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: app.canvas },
  safe: { flex: 1 },
  backBtn: { paddingHorizontal: 4 },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerIcon: { width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  headerTitleTxt: { fontSize: 16, fontFamily: app.bold, color: app.ink },
  filterRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginHorizontal: app.sp4, marginBottom: 6,
    zIndex: 100,
  },
  searchWrap: {
    flex: 3, flexDirection: 'row', alignItems: 'center', gap: 8,
    height: 44, borderRadius: 13, paddingHorizontal: 12,
    backgroundColor: app.surface, borderWidth: 1, borderColor: app.hair, ...app.card,
  },
  searchInput: { flex: 1, fontSize: 14, color: app.ink, fontFamily: app.med },
  countLine: { fontSize: 11.5, fontFamily: app.med, color: app.ink4, marginHorizontal: app.sp4, marginBottom: 6 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: app.sp8 },
  errTxt: { color: app.red, textAlign: 'center', marginBottom: app.sp3, fontFamily: app.med },
  retry: { paddingHorizontal: app.sp5, paddingVertical: app.sp2, borderRadius: 12 },
  retryTxt: { color: '#fff', fontFamily: app.bold },
  listBody: { paddingHorizontal: app.sp4, paddingBottom: 110, gap: app.sp2 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp3,
    backgroundColor: app.surface, borderRadius: app.rLg,
    borderWidth: 1, borderColor: app.hair, padding: app.sp4, ...app.card,
  },
  rowIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  rowMain: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 14, fontFamily: app.bold, color: app.ink },
  rowMeta: { fontSize: 12, fontFamily: app.med, color: app.ink3, marginTop: 2 },
  rowRight: { alignItems: 'flex-end', gap: 4 },
  rowAmt: { fontSize: 15, fontFamily: app.bold },
  footerLoader: { paddingVertical: 16, alignItems: 'center' },
  footerEnd: { textAlign: 'center', paddingVertical: 16, fontSize: 12, color: app.ink4, fontFamily: app.med },
  empty: { alignItems: 'center', paddingTop: 80, gap: app.sp2 },
  emptyTxt: { fontSize: 16, fontFamily: app.bold, color: app.ink2, marginTop: app.sp2 },
  emptySub: { fontSize: 13, fontFamily: app.med, color: app.ink4 },
  fab: {
    position: 'absolute', bottom: 100, right: 20,
    width: 54, height: 54, borderRadius: 27,
    alignItems: 'center', justifyContent: 'center',
    shadowOpacity: 0.4, shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 }, elevation: 8,
  },
});
