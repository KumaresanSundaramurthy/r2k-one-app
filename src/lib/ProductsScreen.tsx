/**
 * Shared quiet-luxury Products screen (catalog + live inventory levels)
 * with common `DetailSheet` overlay matching Customers & Vendors.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, StyleSheet, View,
} from 'react-native';

import {
  ApiError, ProductDetailData, deleteProduct, getProductDetail, getStats, getStockPage, type StockRow,
} from '@/lib/api';
import { fmtIndian, fmtNum, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import {
  DetailGallery, DetailHeroCard, DetailInfoRow, DetailSection, DetailSheet,
  detailFooterStyles as df,
} from '@/lib/DetailSheet';
import {
  ModuleEmptyState, ModuleHeader, SearchFilterRow, StatsRibbon, StatsRibbonItem,
  moduleStyles as ms,
} from '@/lib/ModuleUI';
import { ProductFormSheet } from '@/lib/ProductFormSheet';
import { T } from '@/lib/T';

type StockStatus = 'All' | 'Positive' | 'LowStock' | 'OutOfStock';
const ROW_LIMIT = 25;

function stockTone(row: { AvailableQuantity?: number | string; LowStockAlertAt?: number | string }): { fg: string; bg: string; label: string } {
  const qty = Number(row.AvailableQuantity || 0);
  const low = Number(row.LowStockAlertAt || 0);
  if (qty <= 0) return { fg: lux.red, bg: lux.redTint, label: 'Out of stock' };
  if (low > 0 && qty <= low) return { fg: lux.amber, bg: lux.amberTint, label: 'Low stock' };
  return { fg: lux.emeraldDeep, bg: lux.sageTint, label: 'In stock' };
}

export default function ProductsScreen({ showBack = true }: { showBack?: boolean }) {
  const { session } = useAuth();
  const [rows, setRows] = useState<StockRow[]>([]);
  const [status, setStatus] = useState<StockStatus>('All');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [stats, setStats] = useState<Record<string, number>>({});
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  /* Common DetailSheet state */
  const [selectedRow, setSelectedRow] = useState<StockRow | null>(null);
  const [detail, setDetail] = useState<ProductDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  /* Add / Edit form state */
  const [formOpen, setFormOpen] = useState(false);
  const [editUID, setEditUID] = useState<number | undefined>(undefined);
  const [editData, setEditData] = useState<ProductDetailData | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (pageNo: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setMore(true);
    try {
      const filter: Record<string, unknown> = {};
      if (status !== 'All') filter.StockStatus = status;
      if (debounced) filter.Search = debounced;
      const [res, stRes] = await Promise.all([
        getStockPage(session, pageNo, filter, ROW_LIMIT),
        pageNo === 1 ? getStats(session).catch(() => null) : Promise.resolve(null),
      ]);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? res.rows : [...prev, ...res.rows]));
      setPage(res.pageNo);
      setTotal(res.total);
      if (stRes) setStats(stRes);
      setStatsLoaded(true);
    } catch (e: any) {
      if (id !== reqId.current) return;
      setError(e instanceof ApiError ? e.message : 'Failed to load products.');
      if (replace) setRows([]);
    } finally {
      if (id === reqId.current) { setLoading(false); setMore(false); setRefreshing(false); }
    }
  }, [session, status, debounced]);

  useEffect(() => { load(1, true); }, [load]);
  useFocusEffect(useCallback(() => { if (session) load(1, true); }, [session, load]));

  const openDetail = useCallback(async (row: StockRow) => {
    setSelectedRow(row);
    setDetail(null);
    setDetailError('');
    if (!session) return;
    setDetailLoading(true);
    try {
      const res = await getProductDetail(session, Number(row.ProductUID));
      setDetail(res);
    } catch (e: any) {
      setDetailError(e?.message ?? 'Failed to load product details.');
    } finally {
      setDetailLoading(false);
    }
  }, [session]);

  const totalProducts = Number(stats.totalProducts ?? stats.totalItems ?? total) || total;
  const lowCount = Number(stats.lowStockCount ?? stats.lowStock ?? 0);
  const outCount = Number(stats.outOfStockCount ?? stats.outOfStock ?? 0);
  const inCount = Math.max(0, Number(stats.inStockCount ?? (totalProducts - lowCount - outCount)));

  const ribbonItems: StatsRibbonItem<StockStatus>[] = [
    { key: 'All', label: 'All', dot: '#B69350', value: String(totalProducts), sub: 'Items' },
    { key: 'Positive', label: 'In Stock', dot: lux.emerald, value: String(inCount), sub: 'Healthy' },
    { key: 'LowStock', label: 'Low', dot: '#D97706', value: String(lowCount), sub: 'Reorder' },
    { key: 'OutOfStock', label: 'Out', dot: lux.red, value: String(outCount), sub: 'Empty' },
  ];

  const renderItem = ({ item }: { item: StockRow }) => {
    const tone = stockTone(item);
    const qty = Number(item.AvailableQuantity || 0);
    const sell = Number(item.SellingPrice || 0);
    const buy = Number(item.PurchasePrice || 0);
    const meta = [item.CategoryName, item.PartNumber].filter(Boolean).join(' · ') || 'General item';

    return (
      <Pressable
        onPress={() => openDetail(item)}
        style={({ pressed }) => [st.card, pressed && { opacity: 0.88, transform: [{ scale: 0.992 }] }]}
        accessibilityRole="button"
        accessibilityLabel={item.ItemName}
      >
        <View style={[st.iconTile, { backgroundColor: tone.bg }]}>
          <Ionicons name="pricetag-outline" size={18} color={tone.fg} />
        </View>
        <View style={st.body}>
          <View style={st.line}>
            <T style={st.name} numberOfLines={1}>{item.ItemName}</T>
            <T style={[st.qty, { color: tone.fg }]} numberOfLines={1}>
              {fmtNum(qty)}{item.UnitName ? ` ${item.UnitName}` : ''}
            </T>
          </View>
          <View style={st.line}>
            <T style={st.meta} numberOfLines={1}>{meta}</T>
            <View style={[st.pill, { backgroundColor: tone.bg }]}>
              <T style={[st.pillTxt, { color: tone.fg }]}>{tone.label}</T>
            </View>
          </View>
          {(sell > 0 || buy > 0) && (
            <View style={[st.line, st.line3]}>
              <T style={st.priceTxt} numberOfLines={1}>
                {sell > 0 ? `Sell ₹${fmtIndian(sell)}` : ''}
                {sell > 0 && buy > 0 ? '  ·  ' : ''}
                {buy > 0 ? `Buy ₹${fmtIndian(buy)}` : ''}
              </T>
              <Ionicons name="chevron-forward" size={13} color={lux.inkFaint} />
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  /* Detail overlay computed fields */
  const d = detail?.Data ?? {};
  const pName = String(d.ItemName ?? selectedRow?.ItemName ?? 'Product').trim();
  const pQty = Number(d.AvailableQuantity ?? selectedRow?.AvailableQuantity ?? 0);
  const pLow = Number(d.LowStockAlertAt ?? selectedRow?.LowStockAlertAt ?? 0);
  const pTone = stockTone({ AvailableQuantity: pQty, LowStockAlertAt: pLow });
  const pUnit = String(d.UnitName ?? d.PrimaryUnitName ?? selectedRow?.UnitName ?? '').trim();
  const variants = detail?.Variants ?? [];
  const firstImg = detail?.Attachments?.find((a) => /^https?:\/\//i.test(String(a.Url ?? a.FileUrl ?? '')))?.Url ?? null;

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Products"
        subtitle={`${loading && rows.length === 0 ? 'Loading…' : `${total} ${total === 1 ? 'item' : 'items'}`}  ·  Catalog & Stock`}
        showBack={showBack}
        actionLabel="New"
        actionIcon="add"
        onAction={() => { setEditUID(undefined); setEditData(null); setFormOpen(true); }}
        actionAccessibilityLabel="New product"
      />

      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search product, SKU or part no."
          accessibilityLabel="Search products"
        />
        <StatsRibbon
          items={ribbonItems}
          activeKey={status}
          loaded={statsLoaded}
          onSelect={setStatus}
          segments={[
            { value: inCount, color: '#2E8B63' },
            { value: lowCount, color: '#E59B2C' },
            { value: outCount, color: '#E11D48' },
          ]}
        />
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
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
            keyExtractor={(r) => String(r.ProductUID)}
            renderItem={renderItem}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(1, true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            onEndReached={() => { if (!loading && !more && rows.length < total) load(page + 1, false); }}
            onEndReachedThreshold={0.35}
            ListFooterComponent={
              more
                ? <View style={ms.footerLoader}><ActivityIndicator size="small" color={lux.emerald} /></View>
                : rows.length > 0 && rows.length >= total
                  ? <T style={ms.footerEnd}>{total} {total === 1 ? 'product' : 'products'} shown</T>
                  : undefined
            }
            ListEmptyComponent={
              <ModuleEmptyState
                icon="pricetag-outline"
                title="No products found"
                actionLabel={debounced || status !== 'All' ? 'Clear filters' : undefined}
                onAction={debounced || status !== 'All' ? () => { setSearch(''); setDebounced(''); setStatus('All'); } : undefined}
              />
            }
          />
        )}
      </View>

      {/* Common DetailSheet Overlay — Product Information */}
      <DetailSheet
        visible={!!selectedRow}
        title={pName}
        subtitle={[String(d.CategoryName ?? selectedRow?.CategoryName ?? '').trim(), String(d.SKU ?? d.PartNumber ?? selectedRow?.PartNumber ?? '').trim()].filter(Boolean).join(' · ') || 'Product Details'}
        badgeText={String(d.ProductType ?? selectedRow?.ProductType ?? '').trim() || undefined}
        icon="pricetag-outline"
        imageUrl={firstImg ? String(firstImg) : null}
        loading={detailLoading}
        error={detailError}
        onRetry={selectedRow ? () => openDetail(selectedRow) : undefined}
        onClose={() => setSelectedRow(null)}
        footer={
          selectedRow ? (
            <>
              <Pressable
                onPress={() => {
                  const uid = Number(selectedRow.ProductUID);
                  Alert.alert('Delete Product', `Delete "${pName}"? Items used in combos or transactions cannot be deleted.`, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        if (!session) return;
                        try {
                          await deleteProduct(session, uid);
                          setSelectedRow(null);
                          load(1, true);
                        } catch (e: any) {
                          Alert.alert('Cannot delete', e instanceof ApiError ? e.message : 'Delete failed.');
                        }
                      },
                    },
                  ]);
                }}
                style={st.delBtn}
                accessibilityLabel="Delete product"
              >
                <Ionicons name="trash-outline" size={18} color={lux.red} />
              </Pressable>
              <Pressable
                onPress={() => {
                  const uid = selectedRow.ProductUID;
                  const nm = selectedRow.ItemName;
                  setSelectedRow(null);
                  router.push(`/product/${uid}?name=${encodeURIComponent(nm)}`);
                }}
                style={df.btnSecondary}
              >
                <Ionicons name="swap-vertical-outline" size={16} color={lux.emeraldDeep} />
                <T style={df.btnSecondaryTxt}>Stock</T>
              </Pressable>
              <Pressable
                onPress={() => {
                  const uid = Number(selectedRow.ProductUID);
                  const dSnapshot = detail;
                  setSelectedRow(null);
                  setTimeout(() => {
                    setEditUID(uid);
                    setEditData(dSnapshot);
                    setFormOpen(true);
                  }, 180);
                }}
                style={df.btnPrimary}
              >
                <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                <T style={df.btnPrimaryTxt}>Edit</T>
              </Pressable>
            </>
          ) : undefined
        }
      >
        <DetailHeroCard
          label="AVAILABLE STOCK"
          value={`${fmtNum(pQty)}${pUnit ? ` ${pUnit}` : ''}`}
          valueColor={pTone.fg}
          statusText={pTone.label}
          statusBg={pTone.bg}
          statusFg={pTone.fg}
          kpis={[
            { label: 'Selling', value: Number(d.SellingPrice ?? selectedRow?.SellingPrice ?? 0) > 0 ? `₹${fmtIndian(Number(d.SellingPrice ?? selectedRow?.SellingPrice))}` : '—' },
            { label: 'Purchase', value: Number(d.PurchasePrice ?? selectedRow?.PurchasePrice ?? 0) > 0 ? `₹${fmtIndian(Number(d.PurchasePrice ?? selectedRow?.PurchasePrice))}` : '—' },
            { label: 'MRP', value: Number(d.MRP ?? 0) > 0 ? `₹${fmtIndian(Number(d.MRP))}` : '—' },
          ]}
        />

        <DetailSection title="PRODUCT DETAILS">
          <DetailInfoRow icon="grid-outline" label="Category" value={d.CategoryName ?? d.CatgName ?? selectedRow?.CategoryName} />
          <DetailInfoRow icon="ribbon-outline" label="Brand" value={d.BrandName} divided />
          <DetailInfoRow icon="barcode-outline" label="SKU / Part No." value={d.SKU || d.PartNumber || selectedRow?.PartNumber} divided />
          <DetailInfoRow icon="document-text-outline" label="HSN / SAC" value={d.HSNSACCode ?? d.HSNCode} divided />
          <DetailInfoRow icon="cube-outline" label="Unit" value={pUnit} divided />
          <DetailInfoRow icon="shield-checkmark-outline" label="GST Rate" value={Number(d.TaxPercentage ?? 0) > 0 ? `${d.TaxPercentage}%` : 'Exempt / 0%'} divided />
          <DetailInfoRow icon="alert-circle-outline" label="Low Stock Alert" value={pLow > 0 ? `${fmtNum(pLow)} ${pUnit}` : ''} divided />
          <DetailInfoRow icon="pricetag-outline" label="Discount" value={Number(d.Discount ?? 0) > 0 ? `${d.Discount}` : ''} divided />
          <DetailInfoRow label="Description" value={d.Description} divided />
        </DetailSection>

        {variants.length > 0 && (
          <DetailSection title="VARIANTS" rightBadge={`${variants.length}`}>
            {variants.map((v, i) => {
              const vQty = Number(v.AvailableQuantity ?? v.Quantity ?? 0);
              const vLabel = [v.VariantName, v.BrandName, v.SizeName, v.ColourName].filter(Boolean).join(' · ') || `Variant ${i + 1}`;
              return (
                <View key={String(v.VariantUID ?? i)} style={[st.varRow, i > 0 && st.varDiv]}>
                  <T style={st.varName} numberOfLines={1}>{vLabel}</T>
                  <T style={[st.varQty, { color: vQty <= 0 ? lux.red : lux.emeraldDeep }]}>{fmtNum(vQty)}</T>
                </View>
              );
            })}
          </DetailSection>
        )}

        {!!detail?.Attachments?.length && <DetailGallery attachments={detail.Attachments} />}
      </DetailSheet>

      {!!session && (
        <ProductFormSheet
          visible={formOpen}
          session={session}
          editUID={editUID}
          editData={editData}
          onClose={() => setFormOpen(false)}
          onSaved={() => load(1, true)}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: lux.white, borderRadius: 17, paddingVertical: 11, paddingHorizontal: 13,
    flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconTile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  body: { flex: 1, minWidth: 0, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 13.5, fontFamily: font.bold, color: lux.ink },
  qty: { fontFamily: font.serif, fontSize: 19, lineHeight: 22, flexShrink: 0 },
  meta: { flex: 1, fontSize: 11.5, fontFamily: font.med, color: lux.inkMuted },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontSize: 9.5, fontFamily: font.bold },
  line3: { marginTop: 2, paddingTop: 5, borderTopWidth: 1, borderTopColor: '#F0F3F0' },
  priceTxt: { flex: 1, fontSize: 10.5, fontFamily: font.semi, color: lux.inkSoft },
  varRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 4 },
  varDiv: { borderTopWidth: 1, borderTopColor: '#F0F3F0', paddingTop: 8, marginTop: 4 },
  varName: { flex: 1, fontFamily: font.semi, fontSize: 13, color: lux.ink },
  varQty: { fontFamily: font.bold, fontSize: 13.5 },
  delBtn: { width: 46, height: 46, borderRadius: 13, backgroundColor: lux.redTint, borderWidth: 1, borderColor: '#F4CBD5', alignItems: 'center', justifyContent: 'center' },
});
