/**
 * Packing Lists screen (`/modules/packing-lists`).
 * Uses `GET api/packinglists/getPageData` & `GET api/packinglists/getFormData`.
 */
import { Stack } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import {
  ApiError, getPackingListFormData, getPackingListsPageData,
} from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { BrandLoader } from '@/lib/BrandLoader';
import { fmtDate } from '@/lib/datePresets';
import { DetailInfoRow, DetailSection, DetailSheet } from '@/lib/DetailSheet';
import {
  ModuleEmptyState, ModuleHeader, SearchFilterRow, moduleStyles as ms,
} from '@/lib/ModuleUI';
import { T } from '@/lib/T';
import { FlatList, Ionicons, Pressable, View } from '@/lib/ThemeUI';

export default function PackingListsScreen() {
  const { session } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState<Record<string, any> | null>(null);
  const [detail, setDetail] = useState<{ PL?: Record<string, any> | null; PLItems?: Array<Record<string, any>>; SrcHeader?: Record<string, any> } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      setRows(await getPackingListsPageData(session));
    } catch (e: any) {
      setError(e instanceof ApiError ? e.message : 'Failed to load packing lists.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      [r.UniqueNumber, r.PartyName, r.VehicleNumber, r.LRNumber, r.TransporterName]
        .some((v) => String(v ?? '').toLowerCase().includes(q)),
    );
  }, [rows, search]);

  const openDetail = async (row: Record<string, any>) => {
    setSelected(row);
    setDetail(null);
    if (!session) return;
    setDetailLoading(true);
    try {
      setDetail(await getPackingListFormData(session, Number(row.TransUID)));
    } catch { /* keep summary */ }
    finally { setDetailLoading(false); }
  };

  return (
    <View style={ms.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader
        title="Packing Lists"
        subtitle={`${rows.length} dispatch ${rows.length === 1 ? 'list' : 'lists'}`}
        backFallback="/hub"
        badgeIcon="cube-outline"
      />
      <View style={ms.pad}>
        <SearchFilterRow value={search} onChangeText={setSearch} placeholder="Search doc #, party, vehicle or LR…" />
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
        {loading && rows.length === 0 ? (
          <View style={ms.center}><BrandLoader size={22} /></View>
        ) : error && rows.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(r, i) => String(r.PLUID ?? r.TransUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, filtered.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            renderItem={({ item }) => (
              <Pressable onPress={() => openDetail(item)} style={st.card}>
                <View style={st.iconBox}>
                  <Ionicons name="cube-outline" size={18} color={lux.teal} />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <T style={st.title} numberOfLines={1}>{String(item.PartyName ?? item.UniqueNumber ?? 'Packing List')}</T>
                  <T style={st.meta} numberOfLines={1}>
                    {[item.UniqueNumber, item.VehicleNumber, item.PLDate ? fmtDate(String(item.PLDate), 'd M Y') : ''].filter(Boolean).join(' · ')}
                  </T>
                </View>
                <Ionicons name="chevron-forward" size={16} color={lux.inkFaint} />
              </Pressable>
            )}
            ListEmptyComponent={
              <ModuleEmptyState icon="cube-outline" title="No packing lists found" subtitle="Dispatch lists created from invoices or challans appear here." />
            }
          />
        )}
      </View>

      <DetailSheet
        visible={!!selected}
        title={String(selected?.UniqueNumber ?? `PL-${selected?.PLUID ?? ''}`)}
        subtitle={String(selected?.PartyName ?? 'Dispatch Details')}
        icon="cube-outline"
        loading={detailLoading}
        onClose={() => setSelected(null)}
      >
        <DetailSection title="DISPATCH INFO">
          <DetailInfoRow icon="car-outline" label="Vehicle No." value={detail?.PL?.VehicleNumber ?? selected?.VehicleNumber} />
          <DetailInfoRow icon="document-text-outline" label="LR Number" value={detail?.PL?.LRNumber ?? selected?.LRNumber} divided />
          <DetailInfoRow icon="business-outline" label="Transporter" value={detail?.PL?.TransporterName ?? selected?.TransporterName} divided />
          <DetailInfoRow icon="calendar-outline" label="Date" value={(detail?.PL?.PLDate ?? selected?.PLDate) ? fmtDate(String(detail?.PL?.PLDate ?? selected?.PLDate), 'd M Y') : ''} divided />
          <DetailInfoRow icon="chatbubble-outline" label="Notes" value={detail?.PL?.Notes ?? selected?.Notes} divided />
        </DetailSection>
        {Array.isArray(detail?.PLItems) && detail.PLItems.length > 0 && (
          <DetailSection title="PACKED ITEMS" rightBadge={`${detail.PLItems.length}`}>
            {detail.PLItems.map((it, i) => (
              <DetailInfoRow
                key={String(it.PLItemUID ?? i)}
                label={String(it.ItemName ?? `Item #${it.ProductUID}`)}
                value={`${it.Quantity ?? 0} qty · ${it.NumberOfPackages ?? 0} ${it.PackageKind ?? 'pkg'}`}
                divided={i > 0}
              />
            ))}
          </DetailSection>
        )}
      </DetailSheet>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    backgroundColor: lux.white, borderRadius: 16, padding: 13,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, backgroundColor: lux.tealTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
});
