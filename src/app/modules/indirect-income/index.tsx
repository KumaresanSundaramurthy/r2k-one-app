/**
 * Other Income (Indirect Income) module screen — built on `@/lib/ModuleUI`.
 */
import { Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, RefreshControl, StyleSheet,
} from 'react-native';

import { IndirectIncomeRow, InvoiceSummaryStat, TransFilter, getIndirectIncomePage } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DatePreset, PRESET_GROUPS, PRESET_MAP, fmtDate, presetDates } from '@/lib/datePresets';
import { OptionSheet, SheetOption } from '@/lib/invoiceKit';
import {
  ActiveFilterBar, ActiveFilterPill, FilterPill, FilterSectionLabel, FilterSheet,
  ModuleEmptyState, ModuleHeader, SearchFilterRow, StatsRibbon, countAmtRibbonItem,
  moduleStyles as ms, statusPillTone,
} from '@/lib/ModuleUI';
import { BrandLoader } from '@/lib/BrandLoader';
import { DetailHeroCard, DetailInfoRow, DetailSection, DetailSheet } from '@/lib/DetailSheet';
import { T } from '@/lib/T';
import { FlatList, Ionicons, Pressable, View } from '@/lib/ThemeUI';

type StatusTab = 'All' | 'Pending' | 'Paid' | 'Drafts' | 'Cancelled';
const TAB_TO_STATUS: Record<StatusTab, string | undefined> = {
  All: undefined, Pending: 'Pending', Paid: 'Received', Drafts: 'Draft', Cancelled: 'Cancelled',
};
const DATE_OPTIONS: SheetOption[] = PRESET_GROUPS
  .filter((g) => g.items.some((p) => p.key !== 'custom'))
  .flatMap((g) => g.items.filter((p) => p.key !== 'custom').map((p) => ({ key: p.key, label: p.label, sub: g.section })));
const QUICK_DATES: DatePreset[] = ['this_month', 'previous_month', 'last_30_days', 'current_fy', 'this_year'];
const DEFAULT_PRESET: DatePreset = 'current_fy';
const ROW_LIMIT = 25;

export default function IndirectIncome() {
  const { session } = useAuth();
  const dateFmt: string = session?.GenSettings?.ListDateFormat ?? 'd M Y';

  const [tab, setTab] = useState<StatusTab>('All');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [preset, setPreset] = useState<DatePreset>(DEFAULT_PRESET);

  const [filterOpen, setFilterOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);
  const [draftTab, setDraftTab] = useState<StatusTab>('All');
  const [draftPreset, setDraftPreset] = useState<DatePreset>(DEFAULT_PRESET);

  const [rows, setRows] = useState<IndirectIncomeRow[]>([]);
  const [stats, setStats] = useState<Record<string, InvoiceSummaryStat>>({});
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [pageNo, setPageNo] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<IndirectIncomeRow | null>(null);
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
      const apiStatus = TAB_TO_STATUS[tab];
      const filter: TransFilter = {
        ...(debounced ? { Name: debounced } : {}),
        ...(apiStatus ? { Status: apiStatus } : {}),
        ...(DateFrom ? { DateFrom } : {}),
        ...(DateTo ? { DateTo } : {}),
      };
      const res = await getIndirectIncomePage(session, pg, filter, ROW_LIMIT);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? res.rows : [...prev, ...res.rows]));
      setTotal(res.total);
      setPageNo(res.pageNo);
      if (res.summaryStats && Object.keys(res.summaryStats).length > 0) setStats(res.summaryStats);
      setStatsLoaded(true);
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) setError(e?.message ?? 'Failed to load other income.');
    } finally {
      if (id === reqId.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [session, debounced, preset, tab]);

  useEffect(() => { fetchPage(1, true); }, [fetchPage]);

  const statValues = useMemo(() => {
    if (Object.keys(stats).length > 0) {
      const sum = (keys: string[]) => keys.reduce(
        (acc, k) => ({
          count: acc.count + (Number(stats[k]?.count) || 0),
          amount: acc.amount + (Number(stats[k]?.amount) || 0),
        }),
        { count: 0, amount: 0 },
      );
      return {
        All: sum(['Received', 'Paid', 'Pending', 'Partial']),
        Pending: sum(['Pending', 'Partial']),
        Paid: sum(['Received', 'Paid']),
        Drafts: sum(['Draft']),
        Cancelled: sum(['Cancelled']),
      };
    }
    const tally = { All: { count: total, amount: 0 }, Pending: { count: 0, amount: 0 }, Paid: { count: 0, amount: 0 }, Drafts: { count: 0, amount: 0 }, Cancelled: { count: 0, amount: 0 } };
    rows.forEach((r) => {
      const amt = Number(r.NetAmount) || 0;
      const s = String(r.DocStatus ?? 'Received');
      tally.All.amount += amt;
      if (s === 'Received' || s === 'Paid') { tally.Paid.count += 1; tally.Paid.amount += amt; }
      else if (s === 'Draft') { tally.Drafts.count += 1; tally.Drafts.amount += amt; }
      else if (s === 'Cancelled') { tally.Cancelled.count += 1; tally.Cancelled.amount += amt; }
      else { tally.Pending.count += 1; tally.Pending.amount += amt; }
    });
    return tally;
  }, [stats, rows, total]);

  const isCustomDate = preset !== DEFAULT_PRESET;
  const activeFilterCount = (tab !== 'All' ? 1 : 0) + (isCustomDate ? 1 : 0);
  const rangeLabel = PRESET_MAP[preset]?.label ?? 'Current FY';

  const clearFilters = () => {
    setSearch(''); setDebounced(''); setTab('All'); setPreset(DEFAULT_PRESET);
  };

  const activePills: ActiveFilterPill[] = [
    ...(tab !== 'All' ? [{ key: 'tab', label: tab, onRemove: () => setTab('All') }] : []),
    ...(isCustomDate ? [{ key: 'date', label: rangeLabel, onRemove: () => setPreset(DEFAULT_PRESET) }] : []),
  ];

  const ribbonItems = [
    countAmtRibbonItem<StatusTab>('All', 'All', '#B69350', statValues.All.count, statValues.All.amount),
    countAmtRibbonItem<StatusTab>('Pending', 'Pend', '#D97706', statValues.Pending.count, statValues.Pending.amount),
    countAmtRibbonItem<StatusTab>('Paid', 'Rcvd', lux.emerald, statValues.Paid.count, statValues.Paid.amount),
    countAmtRibbonItem<StatusTab>('Drafts', 'Draft', '#94A3B8', statValues.Drafts.count, statValues.Drafts.amount),
    countAmtRibbonItem<StatusTab>('Cancelled', 'Cncl', lux.red, statValues.Cancelled.count, statValues.Cancelled.amount),
  ];

  const renderItem = ({ item }: { item: IndirectIncomeRow }) => {
    const docNum = String(item.IncomeNumber ?? '').trim() || `#${item.IncomeUID}`;
    const cat = String(item.CategoryName ?? '').trim() || 'Other Income';
    const notes = String(item.Notes ?? '').trim();
    const dateDisp = fmtDate(String(item.IncomeDate ?? ''), dateFmt);
    const mode = String(item.PaymentModes ?? '').split(',')[0].trim();
    const bank = String(item.PayBankName ?? '').trim();
    const statusLabel = String(item.DocStatus ?? 'Received');
    const tone = statusPillTone(statusLabel);
    const attach = Number(item.AttachCount ?? 0);

    return (
      <Pressable
        onPress={() => setSelected(item)}
        style={({ pressed }) => [st.card, pressed && { opacity: 0.88, transform: [{ scale: 0.992 }] }]}
        accessibilityRole="button"
        accessibilityLabel={`${cat} ${docNum}`}
      >
        <View style={st.iconTile}>
          <Ionicons name="trending-up-outline" size={18} color={lux.emerald} />
        </View>
        <View style={st.cardBody}>
          <View style={st.cardLine}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <T style={st.cardName} numberOfLines={1}>{cat}</T>
              {attach > 0 && <Ionicons name="attach" size={13} color={lux.emerald} />}
            </View>
            <T style={st.amtTxt} numberOfLines={1}>+₹{fmtIndian(Number(item.NetAmount) || 0)}</T>
          </View>
          <View style={st.cardLine}>
            <View style={st.cardMetaRow}>
              <T style={st.cardNum} numberOfLines={1}>{docNum}</T>
              {!!dateDisp && <View style={st.subDot} />}
              {!!dateDisp && <T style={st.cardDate}>{dateDisp}</T>}
            </View>
            <View style={[st.statusPill, { backgroundColor: tone.bg }]}>
              <T style={[st.statusTxt, { color: tone.fg }]}>{statusLabel}</T>
            </View>
          </View>
          {(!!mode || !!notes) && (
            <View style={[st.cardLine, st.cardLine3]}>
              <View style={st.line3LeftWrap}>
                <Ionicons name={mode ? 'card-outline' : 'document-text-outline'} size={11.5} color={mode ? lux.emerald : lux.inkMuted} />
                <T style={[st.line3Txt, mode && { color: lux.emerald }]} numberOfLines={1}>
                  {mode ? [mode, bank].filter(Boolean).join(' · ') : notes}
                </T>
              </View>
              {!!mode && !!notes && <T style={st.noteRight} numberOfLines={1}>{notes}</T>}
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={ms.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Other Income"
        subtitle={`${loading && rows.length === 0 ? 'Loading…' : `${total} ${total === 1 ? 'entry' : 'entries'}`}  ·  ${rangeLabel}`}
        badgeIcon="cash-outline"
      />

      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search category, notes or no."
          activeCount={activeFilterCount}
          onOpenFilter={() => { setDraftTab(tab); setDraftPreset(preset); setFilterOpen(true); }}
          accessibilityLabel="Search other income"
        />
        <ActiveFilterBar pills={activePills} onClearAll={clearFilters} />
        <StatsRibbon
          items={ribbonItems}
          activeKey={tab}
          loaded={statsLoaded}
          onSelect={(next) => {
            if (next === tab) return;
            setRows([]);
            setTotal(0);
            setLoading(true);
            setTab(next);
          }}
          segments={[
            { value: statValues.Paid.amount, color: '#2E8B63' },
            { value: statValues.Pending.amount, color: '#E59B2C' },
            { value: statValues.Drafts.amount, color: '#CBD5E1' },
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
            keyExtractor={(r) => String(r.IncomeUID)}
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
                icon="cash-outline"
                title="No income entries found"
                actionLabel={debounced || activeFilterCount > 0 ? 'Clear filters' : undefined}
                onAction={debounced || activeFilterCount > 0 ? clearFilters : undefined}
              />
            }
          />
        )}
      </View>

      <FilterSheet
        visible={filterOpen}
        title="Filter Other Income"
        subtitle="Refine by status or date period"
        onClose={() => setFilterOpen(false)}
        onReset={() => { setDraftTab('All'); setDraftPreset(DEFAULT_PRESET); }}
        onApply={() => { setTab(draftTab); setPreset(draftPreset); setFilterOpen(false); }}
      >
        <FilterSectionLabel title="STATUS" />
        <View style={ms.chipGrid}>
          {(['All', 'Pending', 'Paid', 'Drafts', 'Cancelled'] as StatusTab[]).map((k) => (
            <FilterPill key={k} label={k} active={draftTab === k} onPress={() => setDraftTab(k)} />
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
        subtitle="Select income period"
        options={DATE_OPTIONS}
        selectedKey={draftPreset}
        onSelect={(key) => { setDraftPreset(key as DatePreset); setDateOpen(false); setTimeout(() => setFilterOpen(true), 120); }}
        onClose={() => { setDateOpen(false); setTimeout(() => setFilterOpen(true), 120); }}
      />

      <DetailSheet
        visible={!!selected}
        title={String(selected?.CategoryName ?? 'Other Income')}
        subtitle={String(selected?.IncomeNumber ?? `#${selected?.IncomeUID ?? ''}`)}
        icon="trending-up-outline"
        onClose={() => setSelected(null)}
      >
        {selected && (() => {
          const stLabel = selected.DocStatus || 'Received';
          const tone = statusPillTone(stLabel);
          return (
            <>
              <DetailHeroCard
                label="INCOME AMOUNT"
                value={`+₹${fmtIndian(Number(selected.NetAmount) || 0)}`}
                valueColor={lux.emeraldDeep}
                statusText={stLabel}
                statusBg={tone.bg}
                statusFg={tone.fg}
              />
              <DetailSection title="INCOME DETAILS">
                <DetailInfoRow icon="grid-outline" label="Category" value={selected.CategoryName} />
                <DetailInfoRow icon="document-text-outline" label="Entry #" value={selected.IncomeNumber} divided />
                <DetailInfoRow icon="calendar-outline" label="Date" value={fmtDate(String(selected.IncomeDate ?? ''), dateFmt)} divided />
                <DetailInfoRow icon="card-outline" label="Payment Mode" value={(selected as any).PaymentTypeName} divided />
                <DetailInfoRow icon="business-outline" label="Bank / Account" value={(selected as any).BankName} divided />
                <DetailInfoRow icon="chatbubble-outline" label="Notes" value={selected.Notes} divided />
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
  iconTile: { width: 38, height: 38, borderRadius: 12, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardBody: { flex: 1, minWidth: 0, gap: 3 },
  cardLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardName: { flexShrink: 1, fontSize: 13.5, fontFamily: font.bold, color: lux.ink },
  amtTxt: { fontFamily: font.serif, fontSize: 19, lineHeight: 22, color: lux.emerald, flexShrink: 0 },
  cardMetaRow: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardNum: { fontSize: 11, fontFamily: font.semi, color: '#586B61', flexShrink: 0 },
  subDot: { width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: '#A9B6AF' },
  cardDate: { fontSize: 11, fontFamily: font.med, color: lux.inkMuted, flexShrink: 0 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 999, flexShrink: 0 },
  statusTxt: { fontSize: 10, fontFamily: font.bold },
  cardLine3: { marginTop: 2, paddingTop: 5, borderTopWidth: 1, borderTopColor: '#F0F3F0' },
  line3LeftWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  line3Txt: { flexShrink: 1, fontSize: 10.5, fontFamily: font.med, color: lux.inkMuted },
  noteRight: { maxWidth: 130, fontSize: 10, fontFamily: font.med, color: lux.inkMuted, flexShrink: 0 },
});
