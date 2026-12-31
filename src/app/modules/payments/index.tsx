/**
 * Payments module screen — unified money in / out ledger built on `@/lib/ModuleUI`.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View,
} from 'react-native';

import { PaymentRow, TransFilter, getPaymentPage, getPaymentStats } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DatePreset, PRESET_GROUPS, PRESET_MAP, fmtDate, presetDates } from '@/lib/datePresets';
import { OptionSheet, SheetOption, avatarTone, compactInr, initialsOf } from '@/lib/invoiceKit';
import {
  ActiveFilterBar, ActiveFilterPill, FilterPill, FilterSectionLabel, FilterSheet,
  ModuleEmptyState, ModuleHeader, SearchFilterRow, StatsRibbon, StatsRibbonItem,
  moduleStyles as ms,
} from '@/lib/ModuleUI';
import { BrandLoader } from '@/lib/BrandLoader';
import { DetailHeroCard, DetailInfoRow, DetailSection, DetailSheet } from '@/lib/DetailSheet';
import { T } from '@/lib/T';

type PayTab = 'All' | 'In' | 'Out' | 'Cash' | 'Bank';
const DATE_OPTIONS: SheetOption[] = PRESET_GROUPS
  .filter((g) => g.items.some((p) => p.key !== 'custom'))
  .flatMap((g) => g.items.filter((p) => p.key !== 'custom').map((p) => ({ key: p.key, label: p.label, sub: g.section })));

const QUICK_DATES: DatePreset[] = ['this_month', 'previous_month', 'last_30_days', 'current_fy', 'this_year'];
const DEFAULT_PRESET: DatePreset = 'current_fy';
const ROW_LIMIT = 25;

export default function Payments() {
  const { session } = useAuth();
  const dateFmt: string = session?.GenSettings?.ListDateFormat ?? 'd M Y';

  const [tab, setTab] = useState<'All' | 'In' | 'Out'>('All');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [preset, setPreset] = useState<DatePreset>(DEFAULT_PRESET);

  const [filterOpen, setFilterOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [draftTab, setDraftTab] = useState<'All' | 'In' | 'Out'>('All');
  const [draftPreset, setDraftPreset] = useState<DatePreset>(DEFAULT_PRESET);

  const [rows, setRows] = useState<PaymentRow[]>([]);
  const [stats, setStats] = useState({ CashIn: 0, CashOut: 0, BankIn: 0, BankOut: 0 });
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [pageNo, setPageNo] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<PaymentRow | null>(null);
  const reqId = useRef(0);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const fetchPage = useCallback(async (pg: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setLoadingMore(true);
    try {
      const { DateFrom, DateTo } = presetDates(preset);
      const filter: TransFilter = {
        ...(debounced ? { Name: debounced } : {}),
        ...(tab === 'In' ? { Direction: 'In' } : tab === 'Out' ? { Direction: 'Out' } : {}),
        ...(DateFrom ? { DateFrom } : {}),
        ...(DateTo ? { DateTo } : {}),
      };
      const [pageRes, statRes] = await Promise.all([
        getPaymentPage(session, pg, filter, ROW_LIMIT),
        replace ? getPaymentStats(session, filter).catch(() => null) : Promise.resolve(null),
      ]);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? pageRes.rows : [...prev, ...pageRes.rows]));
      setTotal(pageRes.total);
      setPageNo(pageRes.pageNo);
      if (statRes) setStats(statRes);
      setStatsLoaded(true);
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) setError(e?.message ?? 'Failed to load payments.');
    } finally {
      if (id === reqId.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [session, debounced, preset, tab]);

  useEffect(() => { fetchPage(1, true); }, [fetchPage]);

  const totalIn = stats.CashIn + stats.BankIn;
  const totalOut = stats.CashOut + stats.BankOut;
  const cashNet = stats.CashIn - stats.CashOut;
  const bankNet = stats.BankIn - stats.BankOut;

  const isCustomDate = preset !== DEFAULT_PRESET;
  const activeFilterCount = (tab !== 'All' ? 1 : 0) + (isCustomDate ? 1 : 0);
  const rangeLabel = PRESET_MAP[preset]?.label ?? 'Current FY';

  const clearFilters = () => {
    setSearch(''); setDebounced(''); setTab('All'); setPreset(DEFAULT_PRESET);
  };

  const activePills: ActiveFilterPill[] = [
    ...(tab !== 'All' ? [{ key: 'tab', label: tab === 'In' ? 'Received (In)' : 'Paid (Out)', onRemove: () => setTab('All') }] : []),
    ...(isCustomDate ? [{ key: 'date', label: rangeLabel, onRemove: () => setPreset(DEFAULT_PRESET) }] : []),
  ];

  const ribbonItems: StatsRibbonItem<PayTab>[] = [
    { key: 'All', label: 'All', dot: '#B69350', value: String(total), sub: compactInr(totalIn + totalOut) },
    { key: 'In', label: 'In', dot: lux.emerald, value: compactInr(totalIn), sub: 'Received' },
    { key: 'Out', label: 'Out', dot: lux.red, value: compactInr(totalOut), sub: 'Paid' },
    { key: 'Cash', label: 'Cash', dot: '#94A3B8', value: compactInr(cashNet), sub: 'Net' },
    { key: 'Bank', label: 'Bank', dot: lux.slate, value: compactInr(bankNet), sub: 'Net' },
  ];

  const renderItem = ({ item }: { item: PaymentRow }) => {
    const isOut = String(item.Direction ?? '').toLowerCase() === 'out' || String(item.PartyType ?? '').toUpperCase() === 'S' || String(item.PartyType ?? '').toUpperCase() === 'V';
    const cancelled = Number(item.IsCancelled ?? 0) === 1;
    const party = String(item.PartyName ?? '').trim() || (isOut ? 'Vendor' : 'Customer');
    const payNum = String(item.PaymentUniqueNumber ?? '').trim() || `PAY-${item.PaymentUID}`;
    const linked = String(item.TransNumber ?? '').trim();
    const dateDisp = fmtDate(String(item.PaymentDate ?? ''), dateFmt);
    const mode = String(item.PaymentTypeName ?? '').trim();
    const bank = String(item.BankName ?? '').trim();
    const av = avatarTone(party, cancelled);
    const amt = Number(item.Amount) || 0;

    return (
      <Pressable
        onPress={() => setSelected(item)}
        style={({ pressed }) => [st.card, pressed && { opacity: 0.88, transform: [{ scale: 0.992 }] }]}
        accessibilityRole="button"
        accessibilityLabel={`${party} ${payNum}`}
      >
        <View style={[st.avatar, { backgroundColor: av.bg }]}>
          <T style={[st.avatarTxt, { color: av.fg }]}>{initialsOf(party)}</T>
        </View>
        <View style={st.cardBody}>
          <View style={st.cardLine}>
            <T style={st.cardName} numberOfLines={1}>{party}</T>
            <T style={[st.amtTxt, { color: cancelled ? lux.inkMuted : (isOut ? lux.red : lux.emerald) }]} numberOfLines={1}>
              {isOut ? '−' : '+'}₹{fmtIndian(amt)}
            </T>
          </View>
          <View style={st.cardLine}>
            <View style={st.cardMetaRow}>
              <T style={st.cardNum} numberOfLines={1}>{payNum}</T>
              {!!dateDisp && <View style={st.subDot} />}
              {!!dateDisp && <T style={st.cardDate}>{dateDisp}</T>}
            </View>
            <View style={[st.statusPill, { backgroundColor: cancelled ? '#F1F3F2' : (isOut ? lux.redTint : lux.sageTint) }]}>
              <T style={[st.statusTxt, { color: cancelled ? lux.inkMuted : (isOut ? lux.red : lux.emeraldDeep) }]}>
                {cancelled ? 'Cancelled' : (isOut ? 'Paid Out' : 'Received')}
              </T>
            </View>
          </View>
          <View style={[st.cardLine, st.cardLine3]}>
            <View style={st.line3LeftWrap}>
              <Ionicons name="card-outline" size={11.5} color={lux.emerald} />
              <T style={st.line3Txt} numberOfLines={1}>
                {[mode || 'Payment', bank].filter(Boolean).join(' · ')}
              </T>
            </View>
            {!!linked && <T style={st.linkedTxt} numberOfLines={1}>{linked}</T>}
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <View style={ms.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Payments"
        subtitle={`${loading && rows.length === 0 ? 'Loading…' : `${total} ${total === 1 ? 'payment' : 'payments'}`}  ·  ${rangeLabel}`}
        badgeIcon="card-outline"
      />

      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search party, receipt or ref…"
          activeCount={activeFilterCount}
          onOpenFilter={() => { setDraftTab(tab); setDraftPreset(preset); setFilterOpen(true); }}
          accessibilityLabel="Search payments"
        />
        <ActiveFilterBar pills={activePills} onClearAll={clearFilters} />
        <StatsRibbon
          items={ribbonItems}
          activeKey={tab}
          loaded={statsLoaded}
          onSelect={(k) => {
            if ((k === 'All' || k === 'In' || k === 'Out') && k !== tab) {
              setRows([]);
              setTotal(0);
              setLoading(true);
              setTab(k);
            }
          }}
          segments={[
            { value: totalIn, color: '#2E8B63' },
            { value: totalOut, color: '#E11D48' },
          ]}
        />
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
        {loading && rows.length === 0 ? (
          <View style={ms.center}><BrandLoader size={22} /></View>
        ) : error && rows.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => fetchPage(1, true)} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r) => String(r.PaymentUID)}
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
                  ? <T style={ms.footerEnd}>{total} {total === 1 ? 'payment' : 'payments'} shown</T>
                  : undefined
            }
            ListEmptyComponent={
              <ModuleEmptyState
                icon="card-outline"
                title="No payments found"
                actionLabel={debounced || activeFilterCount > 0 ? 'Clear filters' : undefined}
                onAction={debounced || activeFilterCount > 0 ? clearFilters : undefined}
              />
            }
          />
        )}
      </View>

      <FilterSheet
        visible={filterOpen}
        title="Filter Payments"
        subtitle="Refine by direction or date period"
        onClose={() => setFilterOpen(false)}
        onReset={() => { setDraftTab('All'); setDraftPreset(DEFAULT_PRESET); }}
        onApply={() => { setTab(draftTab); setPreset(draftPreset); setFilterOpen(false); }}
      >
        <FilterSectionLabel title="DIRECTION" />
        <View style={ms.chipGrid}>
          {(['All', 'In', 'Out'] as const).map((k) => (
            <FilterPill
              key={k}
              label={k === 'All' ? 'All' : k === 'In' ? 'Received (In)' : 'Paid (Out)'}
              active={draftTab === k}
              onPress={() => setDraftTab(k)}
            />
          ))}
        </View>
        <FilterSectionLabel
          title="DATE RANGE"
          actionLabel="All ranges ›"
          onAction={() => { setFilterOpen(false); setTimeout(() => setDateOpen(true), 120); }}
        />
        <View style={ms.chipGrid}>
          {QUICK_DATES.map((pk) => (
            <FilterPill key={pk} label={PRESET_MAP[pk].label} active={draftPreset === pk} onPress={() => setDraftPreset(pk)} />
          ))}
        </View>
      </FilterSheet>

      <OptionSheet
        visible={dateOpen}
        title="Date range"
        subtitle="Select payment period"
        options={DATE_OPTIONS}
        selectedKey={draftPreset}
        onSelect={(key) => { setDraftPreset(key as DatePreset); setDateOpen(false); setTimeout(() => setFilterOpen(true), 120); }}
        onClose={() => { setDateOpen(false); setTimeout(() => setFilterOpen(true), 120); }}
      />

      <DetailSheet
        visible={!!selected}
        title={String(selected?.PaymentUniqueNumber ?? `PAY-${selected?.PaymentUID ?? ''}`)}
        subtitle={String(selected?.PartyName ?? '').trim() || 'Payment Details'}
        icon="card-outline"
        onClose={() => setSelected(null)}
      >
        {selected && (() => {
          const isOut = String(selected.Direction ?? '').toLowerCase() === 'out' || String(selected.PartyType ?? '').toUpperCase() === 'S' || String(selected.PartyType ?? '').toUpperCase() === 'V';
          const cancelled = Number(selected.IsCancelled ?? 0) === 1;
          return (
            <>
              <DetailHeroCard
                label={isOut ? 'AMOUNT PAID OUT' : 'AMOUNT RECEIVED'}
                value={`${isOut ? '−' : '+'}₹${fmtIndian(Number(selected.Amount) || 0)}`}
                valueColor={cancelled ? lux.inkMuted : (isOut ? lux.red : lux.emeraldDeep)}
                statusText={cancelled ? 'Cancelled' : (isOut ? 'Paid Out' : 'Received')}
                statusBg={cancelled ? '#F1F3F2' : (isOut ? lux.redTint : lux.sageTint)}
                statusFg={cancelled ? lux.inkMuted : (isOut ? lux.red : lux.emeraldDeep)}
              />
              <DetailSection title="PAYMENT DETAILS">
                <DetailInfoRow icon="person-outline" label="Party" value={selected.PartyName} />
                <DetailInfoRow icon="card-outline" label="Payment Mode" value={selected.PaymentTypeName} divided />
                <DetailInfoRow icon="business-outline" label="Bank / Account" value={selected.BankName} divided />
                <DetailInfoRow icon="document-text-outline" label="Linked Doc" value={selected.TransNumber} divided />
                <DetailInfoRow icon="calendar-outline" label="Date" value={fmtDate(String(selected.PaymentDate ?? ''), dateFmt)} divided />
                <DetailInfoRow icon="barcode-outline" label="Reference" value={(selected as any).ReferenceNo} divided />
                <DetailInfoRow icon="chatbubble-outline" label="Notes" value={(selected as any).Notes} divided />
              </DetailSection>
            </>
          );
        })()}
      </DetailSheet>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: lux.white, borderRadius: 17, paddingVertical: 11, paddingHorizontal: 13,
    flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  avatar: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  avatarTxt: { fontSize: 12.5, fontFamily: font.bold },
  cardBody: { flex: 1, minWidth: 0, gap: 3 },
  cardLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardName: { flexShrink: 1, fontSize: 13.5, fontFamily: font.bold, color: lux.ink },
  amtTxt: { fontFamily: font.serif, fontSize: 19, lineHeight: 22, flexShrink: 0 },
  cardMetaRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardNum: { fontSize: 11, fontFamily: font.semi, color: '#586B61', flexShrink: 0 },
  subDot: { width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: '#A9B6AF' },
  cardDate: { fontSize: 11, fontFamily: font.med, color: lux.inkMuted, flexShrink: 0 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 999, flexShrink: 0 },
  statusTxt: { fontSize: 10, fontFamily: font.bold },
  cardLine3: { marginTop: 2, paddingTop: 5, borderTopWidth: 1, borderTopColor: '#F0F3F0' },
  line3LeftWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  line3Txt: { flexShrink: 1, fontSize: 10.5, fontFamily: font.semi, color: lux.emerald },
  linkedTxt: { fontSize: 10.5, fontFamily: font.med, color: lux.inkMuted, flexShrink: 0 },
});
