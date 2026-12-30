/**
 * Purchase Price Lists screen — built on `@/lib/ModuleUI` & `@/lib/appTheme`.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View,
} from 'react-native';

import { PriceListRow, getPriceListPage } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { fmtDate } from '@/lib/datePresets';
import {
  ModuleEmptyState, ModuleHeader, SearchFilterRow, moduleStyles as ms,
} from '@/lib/ModuleUI';
import { T } from '@/lib/T';

const ROW_LIMIT = 25;

export default function PriceListsScreen() {
  const { session } = useAuth();
  const dateFmt = session?.GenSettings?.ListDateFormat ?? 'd M Y';
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rows, setRows] = useState<PriceListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  const fetchPage = useCallback(async (pg: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setLoadingMore(true);
    try {
      const res = await getPriceListPage(session, pg, debounced, ROW_LIMIT);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? res.rows : [...prev, ...res.rows]));
      setTotal(res.total);
      setPageNo(res.pageNo);
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) setError(e?.message ?? 'Failed to load price list.');
    } finally {
      if (id === reqId.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [session, debounced]);

  useEffect(() => { fetchPage(1, true); }, [fetchPage]);

  const renderItem = ({ item }: { item: PriceListRow }) => {
    const itemName = String(item.ItemName ?? '').trim() || `Product #${item.ProductUID}`;
    const vendor = String(item.VendorName ?? '').trim() || 'Supplier';
    const sku = String(item.SKU ?? '').trim();
    const hsn = String(item.HSNCode ?? '').trim();
    const bill = String(item.LastUniqueNumber ?? '').trim();
    const dateDisp = fmtDate(String(item.LastPurchaseDate ?? ''), dateFmt);
    const price = Number(item.PurchasePrice ?? 0);
    const taxPct = Number(item.TaxPct ?? 0);
    const incl = Number(item.IsPurchasePriceIncl ?? 0) === 1;

    return (
      <View style={st.card}>
        <View style={st.iconTile}>
          <Ionicons name="pricetags-outline" size={18} color={lux.emeraldDeep} />
        </View>
        <View style={st.body}>
          <View style={st.line}>
            <T style={st.name} numberOfLines={1}>{itemName}</T>
            <T style={st.price} numberOfLines={1}>₹{fmtIndian(price)}</T>
          </View>
          <View style={st.line}>
            <T style={st.meta} numberOfLines={1}>{vendor}</T>
            <View style={st.pill}>
              <T style={st.pillTxt}>{taxPct > 0 ? `${incl ? 'Incl' : 'Excl'} ${taxPct}%` : 'No GST'}</T>
            </View>
          </View>
          <View style={[st.line, st.line3]}>
            <T style={st.footTxt} numberOfLines={1}>
              {[sku && `SKU: ${sku}`, hsn && `HSN: ${hsn}`].filter(Boolean).join(' · ') || 'Latest purchase rate'}
            </T>
            <T style={st.footTxt} numberOfLines={1}>
              {[bill, dateDisp].filter(Boolean).join(' · ')}
            </T>
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Price Lists"
        subtitle={`${loading && rows.length === 0 ? 'Loading…' : `${total} ${total === 1 ? 'rate' : 'rates'}`}  ·  Latest vendor prices`}
        badgeIcon="pricetags-outline"
      />

      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search product, SKU, vendor, HSN…"
          accessibilityLabel="Search price lists"
        />
      </View>

      <View style={{ flex: 1, marginTop: 12 }}>
        {loading && rows.length === 0 ? (
          <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
        ) : error && rows.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => fetchPage(1, true)} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r) => String(r.PriceListUID)}
            renderItem={renderItem}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPage(1, true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            onEndReached={() => { if (!loadingMore && !loading && rows.length < total) fetchPage(pageNo + 1, false); }}
            onEndReachedThreshold={0.35}
            ListFooterComponent={
              loadingMore
                ? <View style={ms.footerLoader}><ActivityIndicator size="small" color={lux.emerald} /></View>
                : rows.length > 0 && rows.length >= total
                  ? <T style={ms.footerEnd}>{total} {total === 1 ? 'entry' : 'entries'} shown</T>
                  : undefined
            }
            ListEmptyComponent={
              <ModuleEmptyState
                icon="pricetags-outline"
                title="No price list entries"
                actionLabel={debounced ? 'Clear search' : undefined}
                onAction={debounced ? () => { setSearch(''); setDebounced(''); } : undefined}
              />
            }
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: lux.white, borderRadius: 17, paddingVertical: 11, paddingHorizontal: 13,
    flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconTile: { width: 40, height: 40, borderRadius: 13, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  body: { flex: 1, minWidth: 0, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 13.5, fontFamily: font.bold, color: lux.ink },
  price: { fontFamily: font.serif, fontSize: 19, lineHeight: 22, color: lux.emeraldDeep, flexShrink: 0 },
  meta: { flex: 1, fontSize: 11.5, fontFamily: font.semi, color: lux.inkSoft },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: lux.amberTint },
  pillTxt: { fontSize: 9.5, fontFamily: font.bold, color: lux.amber },
  line3: { marginTop: 2, paddingTop: 5, borderTopWidth: 1, borderTopColor: '#F0F3F0' },
  footTxt: { fontSize: 10.5, fontFamily: font.med, color: lux.inkMuted, flexShrink: 1 },
});
