import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Stack, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  InvoiceCustomer, InvoiceFilter, InvoicePaymentType, InvoiceRow, InvoiceSummaryStat,
  getInvoicePage, getInvoicePageData,
} from '@/lib/api';
import { app, font } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DatePreset, PRESET_GROUPS, PRESET_MAP, fmtDate, presetDates } from '@/lib/datePresets';
import {
  CustomerPickerSheet, INVOICE_TONE, InvoiceDisplayStatus, OptionSheet, SheetOption, StatusPill,
  avatarTone, compactInr, fmtInvoiceDay, initialsOf, invoiceStatusOf, listPayMode,
} from '@/lib/invoiceKit';
import { T } from '@/lib/T';
import { Skeleton } from '@/lib/ui';

/* ── Tabs ── */
type InvoiceTab = 'All' | 'Pending' | 'Paid' | 'Drafts' | 'Cancelled';
const TABS: Array<{ key: InvoiceTab; label: string; status?: string }> = [
  { key: 'All', label: 'All' },
  { key: 'Pending', label: 'Pending', status: 'InvPending' },
  { key: 'Paid', label: 'Paid', status: 'Paid' },
  { key: 'Drafts', label: 'Drafts', status: 'Draft' },
  { key: 'Cancelled', label: 'Cancelled', status: 'Cancelled' },
];
const TAB_STATUS: Record<InvoiceTab, string | undefined> = {
  All: undefined, Pending: 'InvPending', Paid: 'Paid', Drafts: 'Draft', Cancelled: 'Cancelled',
};

type PayStatus = 'Any' | 'Pending' | 'Partially Paid' | 'Paid';
const PAY_STATUS_OPTIONS: SheetOption[] = [
  { key: 'Any', label: 'Any payment status', sub: 'Show every invoice' },
  { key: 'Pending', label: 'Pending', sub: 'Not paid yet' },
  { key: 'Partially Paid', label: 'Partially paid', sub: 'Some amount received' },
  { key: 'Paid', label: 'Paid', sub: 'Fully settled' },
];
const PAY_STATUS_LABEL: Record<PayStatus, string> = {
  Any: 'Pay status', Pending: 'Pending', 'Partially Paid': 'Partial', Paid: 'Paid',
};

const FALLBACK_PAYMENT_TYPES: InvoicePaymentType[] = [
  { PaymentTypeUID: 1, Name: 'Cash', Code: 'CASH' },
  { PaymentTypeUID: 2, Name: 'Cheque', Code: 'CHEQUE' },
  { PaymentTypeUID: 3, Name: 'Bank Transfer', Code: 'BANK_TRANSFER' },
  { PaymentTypeUID: 4, Name: 'UPI', Code: 'UPI' },
  { PaymentTypeUID: 6, Name: 'Credit Card', Code: 'CREDIT_CARD' },
];

const DATE_OPTIONS: SheetOption[] = PRESET_GROUPS.filter((g) => g.items.some((p) => p.key !== 'custom')).flatMap((g) =>
  g.items.filter((p) => p.key !== 'custom').map((p) => ({ key: p.key, label: p.label, sub: g.section })),
);

const ROW_LIMIT = 25;

type RangeState = { preset: DatePreset; from: string; to: string; label: string };

function initialRange(): RangeState {
  const d = presetDates('current_fy');
  return { preset: 'current_fy', from: d.DateFrom ?? '', to: d.DateTo ?? '', label: PRESET_MAP.current_fy.label };
}

export default function InvoicesScreen() {
  const { session } = useAuth();
  const [booted, setBooted] = useState(false);
  const bootedRef = useRef(false);

  const [tab, setTab] = useState<InvoiceTab>('All');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [payStatus, setPayStatus] = useState<PayStatus>('Any');
  const [payMode, setPayMode] = useState('');
  const [customer, setCustomer] = useState<InvoiceCustomer | null>(null);
  const [range, setRange] = useState<RangeState>(initialRange);
  const [paymentTypes, setPaymentTypes] = useState<InvoicePaymentType[]>([]);

  const [rows, setRows] = useState<InvoiceRow[]>([]);
  const [total, setTotal] = useState(0);
  const [stats, setStats] = useState<Record<string, InvoiceSummaryStat>>({});
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');

  const reqId = useRef(0);

  /* sheet visibility */
  const [statusOpen, setStatusOpen] = useState(false);
  const [modeOpen, setModeOpen] = useState(false);
  const [customerOpen, setCustomerOpen] = useState(false);
  const [dateOpen, setDateOpen] = useState(false);

  /* ── boot: pageData (saved range, payment types, initial tab/search) ── */
  useEffect(() => {
    if (!session || bootedRef.current) return;
    let alive = true;
    (async () => {
      try {
        const d = await getInvoicePageData(session);
        if (!alive) return;
        if (Array.isArray(d.PaymentTypes) && d.PaymentTypes.length > 0) setPaymentTypes(d.PaymentTypes);
        const savedPreset = String(d.SavedDateRange ?? '').trim() as DatePreset;
        if (savedPreset && PRESET_MAP[savedPreset]) {
          const local = presetDates(savedPreset);
          setRange({
            preset: savedPreset,
            from: d.SavedDateFrom || local.DateFrom || '',
            to: d.SavedDateTo || local.DateTo || '',
            label: d.SavedDateLabel || PRESET_MAP[savedPreset].label,
          });
        } else if (d.SavedDateFrom && d.SavedDateTo) {
          setRange({ preset: 'custom', from: d.SavedDateFrom, to: d.SavedDateTo, label: d.SavedDateLabel || 'Custom' });
        }
        const initTab = String(d.InitTab ?? '').trim();
        if (TABS.some((t) => t.key === initTab)) setTab(initTab as InvoiceTab);
        if (d.InitSearch) {
          setSearch(d.InitSearch);
          setDebounced(String(d.InitSearch).trim());
        }
        if (d.SummaryStats && Object.keys(d.SummaryStats).length > 0) {
          setStats(d.SummaryStats);
          setStatsLoaded(true);
        }
      } catch {
        /* keep local defaults; the list request surfaces any real problem */
      } finally {
        if (alive) {
          bootedRef.current = true;
          setBooted(true);
        }
      }
    })();
    return () => { alive = false; };
  }, [session]);

  /* ── search debounce ── */
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 320);
    return () => clearTimeout(t);
  }, [search]);

  /* ── request filter ── */
  const filter = useMemo<InvoiceFilter>(() => {
    const f: InvoiceFilter = {};
    if (debounced) f.Name = debounced;
    const status = TAB_STATUS[tab];
    if (status) f.Status = status;
    if (payStatus !== 'Any') f.PaymentStatus = payStatus;
    if (payMode) f.PaymentMode = payMode;
    if (customer) f.PartyUID = customer.id;
    if (range.from) f.DateFrom = range.from;
    if (range.to) f.DateTo = range.to;
    return f;
  }, [debounced, tab, payStatus, payMode, customer, range]);

  const load = useCallback(async (pg: number, replace: boolean) => {
    if (!session || !booted) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setMore(true);
    try {
      const res = await getInvoicePage(session, pg, filter, ROW_LIMIT);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? res.rows : [...prev, ...res.rows]));
      setTotal(res.total);
      setPage(res.pageNo);
      setHasMore(res.rows.length > 0 && res.pageNo * res.rowLimit < res.total);
      if (res.summaryStats && Object.keys(res.summaryStats).length > 0) {
        setStats(res.summaryStats);
        setStatsLoaded(true);
      } else if (replace) {
        setStatsLoaded(true);
      }
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) {
        setError(e?.message ?? 'Failed to load invoices.');
        setRows([]);
        setTotal(0);
      }
    } finally {
      if (id === reqId.current) {
        setLoading(false);
        setMore(false);
        setRefreshing(false);
      }
    }
  }, [session, booted, filter]);

  /* load on focus + whenever the filter changes */
  useFocusEffect(useCallback(() => {
    if (booted && session) load(1, true);
  }, [booted, session, load]));

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(1, true);
  }, [load]);

  const onEnd = useCallback(() => {
    if (hasMore && !more && !loading) load(page + 1, false);
  }, [hasMore, more, loading, load, page]);

  /* ── stats strip values (from SummaryStats with client-side grouping) ── */
  const statValues = useMemo(() => {
    const sum = (keys: string[]) => keys.reduce(
      (acc, k) => ({
        count: acc.count + (Number(stats[k]?.count) || 0),
        amount: acc.amount + (Number(stats[k]?.amount) || 0),
      }),
      { count: 0, amount: 0 },
    );
    return {
      All: sum(['Issued', 'Partial', 'Paid']),
      Pending: sum(['Issued', 'Partial']),
      Paid: sum(['Paid']),
      Drafts: sum(['Draft']),
      Cancelled: sum(['Cancelled', 'Rejected']),
    };
  }, [stats]);

  const selectedStat: InvoiceTab | null = tab === 'All' || tab === 'Pending' || tab === 'Paid' || tab === 'Drafts' ? tab : null;
  const hasActiveFilter = !!debounced || payStatus !== 'Any' || !!payMode || !!customer;

  const clearFilters = () => {
    setSearch('');
    setDebounced('');
    setPayStatus('Any');
    setPayMode('');
    setCustomer(null);
  };

  const modeTypes = paymentTypes.length > 0 ? paymentTypes : FALLBACK_PAYMENT_TYPES;
  const modeOptions: SheetOption[] = [
    { key: '', label: 'Any payment mode', sub: 'Paid by any method' },
    ...modeTypes.map((p) => ({ key: p.Name, label: p.Name, sub: p.Code ? String(p.Code).replace(/_/g, ' ') : undefined })),
  ];

  const applyRange = (key: string) => {
    const preset = key as DatePreset;
    if (!PRESET_MAP[preset]) return;
    const dates = presetDates(preset);
    const next: RangeState = {
      preset,
      from: dates.DateFrom ?? '',
      to: dates.DateTo ?? '',
      label: PRESET_MAP[preset].label,
    };
    if (next.from === range.from && next.to === range.to && next.label === range.label) return;
    setRange(next);
  };

  const payStatusChipOn = payStatus !== 'Any' || (!payMode && !customer);

  return (
    <View style={st.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <View style={st.pad}>
          {/* header */}
          <View style={st.head}>
            <Pressable
              onPress={() => (router.canGoBack() ? router.back() : router.replace('/hub' as any))}
              style={st.backBtn}
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={20} color={app.ink} />
            </Pressable>
            <T style={st.title}>Invoices</T>
            <View style={st.countChip}>
              <T style={st.countTxt}>{!booted || (loading && rows.length === 0) ? '…' : String(total)}</T>
            </View>
            <Pressable
              onPress={() => router.push('/modules/invoices/new' as any)}
              style={({ pressed }) => [st.newBtn, pressed && { opacity: 0.88 }]}
              accessibilityRole="button"
              accessibilityLabel="New invoice"
            >
              <Ionicons name="add" size={17} color="#fff" />
              <T style={st.newTxt}>New</T>
            </Pressable>
          </View>

          {/* search */}
          <View style={st.search}>
            <Ionicons name="search-outline" size={18} color={app.ink3} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Invoice # or customer…"
              placeholderTextColor={app.ink3}
              style={st.searchInput}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
              accessibilityLabel="Search invoices"
            />
            {!!search && (
              <Pressable onPress={() => setSearch('')} hitSlop={10} accessibilityLabel="Clear search">
                <Ionicons name="close-circle" size={18} color={app.ink4} />
              </Pressable>
            )}
          </View>

          {/* filter chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 12, flexGrow: 0 }}
            contentContainerStyle={st.chips}
          >
            <Pressable
              onPress={() => setStatusOpen(true)}
              style={[st.chip, payStatusChipOn && st.chipOn]}
              accessibilityRole="button"
              accessibilityLabel="Filter by payment status"
            >
              <Ionicons name="wallet-outline" size={14} color={payStatusChipOn ? '#fff' : app.ink3} />
              <T style={[st.chipTxt, payStatusChipOn && st.chipTxtOn]}>{PAY_STATUS_LABEL[payStatus]}</T>
              <Ionicons name="chevron-down" size={13} color={payStatusChipOn ? '#fff' : app.ink3} />
            </Pressable>

            <Pressable
              onPress={() => setModeOpen(true)}
              style={[st.chip, !!payMode && st.chipOn]}
              accessibilityRole="button"
              accessibilityLabel="Filter by payment mode"
            >
              <Ionicons name="card-outline" size={14} color={payMode ? '#fff' : app.ink3} />
              <T style={[st.chipTxt, !!payMode && st.chipTxtOn]} numberOfLines={1}>{payMode || 'Pay mode'}</T>
              <Ionicons name="chevron-down" size={13} color={payMode ? '#fff' : app.ink3} />
            </Pressable>

            <Pressable
              onPress={() => setCustomerOpen(true)}
              style={[st.chip, !!customer && st.chipOn]}
              accessibilityRole="button"
              accessibilityLabel="Filter by customer"
            >
              <Ionicons name="storefront-outline" size={14} color={customer ? '#fff' : app.ink3} />
              <T style={[st.chipTxt, !!customer && st.chipTxtOn, { maxWidth: 130 }]} numberOfLines={1}>
                {customer ? customer.name : 'Customer'}
              </T>
            </Pressable>

            <Pressable
              onPress={() => setDateOpen(true)}
              style={[st.chip, range.preset !== 'current_fy' && range.preset !== 'this_month' && { borderColor: app.line }]}
              accessibilityRole="button"
              accessibilityLabel="Choose date range"
            >
              <Ionicons name="calendar-outline" size={14} color={app.ink3} />
              <T style={st.chipTxt} numberOfLines={1}>{range.label}</T>
            </Pressable>
          </ScrollView>

          {/* stats strip */}
          <View style={st.stats}>
            {([
              { key: 'All' as InvoiceTab, label: 'All', dot: '#E9A13B', value: statValues.All },
              { key: 'Pending' as InvoiceTab, label: 'Pending', dot: app.coral, value: statValues.Pending },
              { key: 'Paid' as InvoiceTab, label: 'Paid', dot: app.green, value: statValues.Paid },
              { key: 'Drafts' as InvoiceTab, label: 'Drafts', dot: app.ink4, value: statValues.Drafts },
            ]).map((s) => {
              const on = selectedStat === s.key;
              return (
                <Pressable
                  key={s.key}
                  onPress={() => setTab(s.key)}
                  style={[st.stat, on && st.statOn]}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.label} invoices`}
                >
                  <View style={st.statLblRow}>
                    <View style={[st.statDot, { backgroundColor: s.dot }]} />
                    <T style={st.statLbl}>{s.label}</T>
                  </View>
                  <T style={st.statNum}>{statsLoaded ? String(s.value.count) : '…'}</T>
                  <T style={st.statAmt} numberOfLines={1}>{statsLoaded ? compactInr(s.value.amount) : ' '}</T>
                </Pressable>
              );
            })}
          </View>

          {/* tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginTop: 14, flexGrow: 0 }}
            contentContainerStyle={st.tabsRow}
          >
            {TABS.map((t) => {
              const on = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  style={[st.tab, on && st.tabOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${t.label} invoices`}
                >
                  <T style={[st.tabTxt, on && st.tabTxtOn]}>{t.label}</T>
                  {t.key === 'All' && (
                    <View style={[st.tabCount, on && st.tabCountOn]}>
                      <T style={[st.tabCountTxt, on && { color: '#fff' }]}>{booted && statsLoaded ? String(statValues.All.count) : '…'}</T>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* list */}
        <View style={{ flex: 1, marginTop: 12 }}>
          {loading && rows.length === 0 ? (
            <View style={st.pad}>
              {[0, 1, 2, 3, 4].map((i) => (
                <View key={i} style={[st.skCard, i > 0 && { marginTop: 10 }]}>
                  <Skeleton w={42} h={42} r={14} />
                  <View style={{ flex: 1, gap: 7, marginLeft: 11 }}>
                    <Skeleton w="62%" h={12} r={6} />
                    <Skeleton w="44%" h={9} r={5} />
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 7 }}>
                    <Skeleton w={64} h={17} r={6} />
                    <Skeleton w={52} h={16} r={8} />
                  </View>
                </View>
              ))}
            </View>
          ) : error && rows.length === 0 ? (
            <View style={st.pad}>
              <View style={st.stateCard}>
                <View style={[st.stateIcon, { backgroundColor: app.redTint }]}>
                  <Ionicons name="cloud-offline-outline" size={24} color={app.red} />
                </View>
                <T style={st.stateTitle}>Couldn’t load invoices</T>
                <T style={st.stateSub}>{error}</T>
                <Pressable onPress={() => load(1, true)} style={st.retryBtn} accessibilityRole="button" accessibilityLabel="Try again">
                  <Ionicons name="refresh" size={15} color="#fff" />
                  <T style={st.retryTxt}>Try again</T>
                </Pressable>
              </View>
            </View>
          ) : (
            <FlatList
              data={rows}
              keyExtractor={(item) => String(item.TransUID)}
              renderItem={({ item }) => <InvoiceCard row={item} />}
              ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
              contentContainerStyle={[st.listContent, rows.length === 0 && { flexGrow: 1 }]}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={app.coral} colors={[app.coral]} />}
              onEndReached={onEnd}
              onEndReachedThreshold={0.35}
              ListEmptyComponent={(
                <View style={st.pad}>
                  <View style={st.stateCard}>
                    <View style={[st.stateIcon, { backgroundColor: app.coralTint }]}>
                      <Ionicons name={hasActiveFilter ? 'search-outline' : 'receipt-outline'} size={24} color={app.coralDeep} />
                    </View>
                    <T style={st.stateTitle}>{hasActiveFilter ? 'No matching invoices' : 'No invoices yet'}</T>
                    <T style={st.stateSub}>
                      {hasActiveFilter
                        ? 'Try a different search or clear the filters to see every invoice.'
                        : 'Create your first invoice and it will appear here.'}
                    </T>
                    {hasActiveFilter && (
                      <Pressable onPress={clearFilters} style={st.retryBtn} accessibilityRole="button" accessibilityLabel="Clear filters">
                        <Ionicons name="close" size={15} color="#fff" />
                        <T style={st.retryTxt}>Clear filters</T>
                      </Pressable>
                    )}
                  </View>
                </View>
              )}
              ListFooterComponent={(
                <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                  {more
                    ? <ActivityIndicator color={app.coral} />
                    : rows.length > 0
                      ? <T style={st.footTxt}>{rows.length >= total ? `${total} ${total === 1 ? 'invoice' : 'invoices'} shown` : 'Keep scrolling for more'}</T>
                      : null}
                </View>
              )}
            />
          )}
        </View>
      </SafeAreaView>

      {/* bottom scroll fade */}
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(250,248,245,0)', '#FAF8F5']}
        locations={[0, 0.84]}
        style={st.fade}
      />

      {/* sheets */}
      <OptionSheet
        visible={statusOpen}
        title="Pay status"
        subtitle="Filter invoices by how much has been received"
        options={PAY_STATUS_OPTIONS}
        selectedKey={payStatus}
        onSelect={(key) => setPayStatus(key as PayStatus)}
        onClose={() => setStatusOpen(false)}
      />
      <OptionSheet
        visible={modeOpen}
        title="Payment mode"
        subtitle="Invoices with a payment received by this mode"
        options={modeOptions}
        selectedKey={payMode}
        onSelect={(key) => setPayMode(key)}
        onClose={() => setModeOpen(false)}
      />
      <OptionSheet
        visible={dateOpen}
        title="Date range"
        subtitle="Invoice date range"
        options={DATE_OPTIONS}
        selectedKey={range.preset}
        onSelect={applyRange}
        onClose={() => setDateOpen(false)}
      />
      {!!session && (
        <CustomerPickerSheet
          visible={customerOpen}
          onClose={() => setCustomerOpen(false)}
          onSelect={(c) => { setCustomer(c); setCustomerOpen(false); }}
          onClear={() => { setCustomer(null); setCustomerOpen(false); }}
          selectedId={customer?.id}
          session={session}
        />
      )}
    </View>
  );
}

/* ── Invoice card ── */
function InvoiceCard({ row }: { row: InvoiceRow }) {
  const status: InvoiceDisplayStatus = invoiceStatusOf(row);
  const tone = INVOICE_TONE[status];
  const isDraft = status === 'Draft';
  const av = avatarTone(row.PartyName, isDraft || status === 'Cancelled');
  const name = String(row.PartyName ?? '').trim() || 'Unknown customer';
  const numberLabel = String(row.UniqueNumber ?? '').trim() || (isDraft ? `DRAFT-${row.TransUID}` : `INV-${row.TransUID}`);
  const dayLabel = fmtInvoiceDay(row.TransDate);
  const modeLabel = isDraft ? '' : listPayMode(row.PaymentModes, row.PaymentCount);
  const amount = Number(row.NetAmount) || 0;

  return (
    <Pressable
      onPress={() => router.push(`/modules/invoices/${row.TransUID}` as any)}
      style={({ pressed }) => [st.card, pressed && { opacity: 0.86, transform: [{ scale: 0.992 }] }]}
      accessibilityRole="button"
      accessibilityLabel={`Invoice ${numberLabel} for ${name}, ${StatusLabel(status)}`}
    >
      <View style={[st.avatar, { backgroundColor: av.bg }]}>
        <T style={[st.avatarTxt, { color: av.fg }]}>{initialsOf(name)}</T>
      </View>
      <View style={st.cardMid}>
        <T style={st.cardName} numberOfLines={1}>{name}</T>
        <View style={st.cardSubRow}>
          <T style={st.cardNum} numberOfLines={1}>{numberLabel}</T>
          {!!dayLabel && <View style={st.subDot} />}
          {!!dayLabel && <T style={st.cardDate}>{dayLabel}</T>}
          {!!modeLabel && (
            <View style={st.modeChip}>
              <T style={st.modeTxt}>{modeLabel}</T>
            </View>
          )}
        </View>
      </View>
      <View style={st.cardRight}>
        <View style={st.amtRow}>
          <T style={[st.amtRs, isDraft && { color: app.ink4 }]}>₹</T>
          <T style={[st.amtTxt, isDraft && { color: app.ink3 }]} numberOfLines={1}>{fmtIndianAmount(amount)}</T>
        </View>
        <StatusPill status={status} tone={tone} />
      </View>
    </Pressable>
  );
}

function StatusLabel(s: InvoiceDisplayStatus): string {
  return s === 'Partial' ? 'Partial' : s;
}

/* Indian grouping without decimals when whole — matches the list mockup (24,850). */
function fmtIndianAmount(n: number): string {
  const v = Math.round((Number(n) || 0) * 100) / 100;
  const whole = Math.abs(v - Math.round(v)) < 0.005;
  const fixed = Math.abs(v).toFixed(whole ? 0 : 2);
  const [intRaw, dec] = fixed.split('.');
  const last3 = intRaw.slice(-3);
  let rest = intRaw.slice(0, -3);
  if (rest) rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${v < 0 ? '−' : ''}${rest ? `${rest},` : ''}${last3}${dec ? `.${dec}` : ''}`;
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: app.canvas },
  pad: { paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, marginTop: 8 },
  backBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: app.surface,
    borderWidth: 1, borderColor: app.hair, alignItems: 'center', justifyContent: 'center',
    shadowColor: '#2A1F1A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  title: { fontFamily: font.serif, fontSize: 34, color: app.ink, letterSpacing: -0.5, lineHeight: 38 },
  countChip: {
    backgroundColor: app.coralTint, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 4, marginTop: 7,
    minWidth: 28, alignItems: 'center',
  },
  countTxt: { fontSize: 11, fontFamily: font.bold, color: app.coralDeep },
  newBtn: {
    marginLeft: 'auto', height: 38, borderRadius: 999, backgroundColor: app.coral,
    flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 11, paddingRight: 15,
    shadowColor: app.coral, shadowOpacity: 0.32, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
  newTxt: { fontSize: 13, fontFamily: font.bold, color: '#fff' },

  search: {
    marginTop: 14, height: 50, borderRadius: 16, backgroundColor: app.surface,
    borderWidth: 1, borderColor: app.hair, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16,
    shadowColor: '#2A1F1A', shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2,
  },
  searchInput: { flex: 1, fontFamily: font.med, fontSize: 14, color: app.ink, padding: 0, height: '100%' },

  chips: { gap: 8, paddingRight: 4 },
  chip: {
    height: 34, borderRadius: 999, backgroundColor: app.surface, borderWidth: 1, borderColor: app.hair,
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11,
  },
  chipOn: { backgroundColor: app.ink, borderColor: app.ink },
  chipTxt: { fontSize: 12, fontFamily: font.semi, color: app.ink2 },
  chipTxtOn: { color: '#fff' },

  stats: {
    marginTop: 14, backgroundColor: app.surfaceSunken, borderRadius: 20, padding: 5,
    flexDirection: 'row', gap: 2,
  },
  stat: { flex: 1, borderRadius: 15, paddingTop: 9, paddingBottom: 8, paddingLeft: 10, paddingRight: 4, minHeight: 78 },
  statOn: {
    backgroundColor: app.surface,
    shadowColor: '#2A1F1A', shadowOpacity: 0.08, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  statLblRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statDot: { width: 5, height: 5, borderRadius: 3 },
  statLbl: { fontSize: 9.5, fontFamily: font.bold, letterSpacing: 0.7, color: app.ink3, textTransform: 'uppercase' },
  statNum: { fontFamily: font.serif, fontSize: 23, lineHeight: 26, color: app.ink, letterSpacing: -0.3, marginTop: 5 },
  statAmt: { fontSize: 10, fontFamily: font.semi, color: app.ink4, marginTop: 2 },

  tabsRow: { gap: 6, paddingRight: 4 },
  tab: { height: 32, borderRadius: 999, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 5 },
  tabOn: { backgroundColor: app.ink },
  tabTxt: { fontSize: 12.5, fontFamily: font.semi, color: app.ink3 },
  tabTxtOn: { color: '#fff', fontFamily: font.bold },
  tabCount: { backgroundColor: app.surfaceSunken, borderRadius: 999, paddingHorizontal: 5, paddingVertical: 1 },
  tabCountOn: { backgroundColor: 'rgba(255,255,255,0.16)' },
  tabCountTxt: { fontSize: 10, fontFamily: font.bold, color: app.ink3 },

  listContent: { paddingHorizontal: 16, paddingTop: 2, paddingBottom: 72 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 56 },

  skCard: {
    backgroundColor: app.surface, borderRadius: 22, paddingVertical: 13, paddingHorizontal: 14,
    flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(238,232,223,0.7)',
  },

  card: {
    backgroundColor: app.surface, borderRadius: 22, paddingVertical: 13, paddingHorizontal: 14,
    flexDirection: 'row', alignItems: 'center', gap: 11,
    borderWidth: 1, borderColor: 'rgba(238,232,223,0.7)',
    shadowColor: '#2A1F1A', shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 3,
  },
  avatar: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  avatarTxt: { fontSize: 13, fontFamily: font.bold, letterSpacing: 0.2 },
  cardMid: { flex: 1, minWidth: 0 },
  cardName: { fontSize: 13.5, fontFamily: font.bold, color: app.ink, letterSpacing: -0.1 },
  cardSubRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  cardNum: { fontSize: 11, fontFamily: font.semi, color: app.ink3 },
  subDot: { width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: app.ink4 },
  cardDate: { fontSize: 11, fontFamily: font.med, color: app.ink4 },
  modeChip: { backgroundColor: app.surfaceSunken, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginLeft: 1 },
  modeTxt: { fontSize: 9.5, fontFamily: font.bold, color: app.ink3, letterSpacing: 0.2 },
  cardRight: { alignItems: 'flex-end', gap: 5, flexShrink: 0 },
  amtRow: { flexDirection: 'row', alignItems: 'baseline' },
  amtRs: { fontSize: 13, fontFamily: font.semi, color: app.ink3, marginRight: 1 },
  amtTxt: { fontFamily: font.serif, fontSize: 22, lineHeight: 24, color: app.ink, letterSpacing: -0.3 },

  stateCard: {
    marginTop: 18, backgroundColor: app.surface, borderRadius: 22, borderWidth: 1, borderColor: app.hair,
    paddingVertical: 30, paddingHorizontal: 22, alignItems: 'center', ...app.card,
  },
  stateIcon: { width: 54, height: 54, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  stateTitle: { fontFamily: font.serif, fontSize: 24, color: app.ink, letterSpacing: -0.3 },
  stateSub: { fontSize: 12.5, fontFamily: font.med, color: app.ink3, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  retryBtn: {
    marginTop: 16, height: 42, borderRadius: 14, backgroundColor: app.ink, paddingHorizontal: 18,
    flexDirection: 'row', alignItems: 'center', gap: 6,
  },
  retryTxt: { fontSize: 12.5, fontFamily: font.bold, color: '#fff' },
  footTxt: { fontSize: 11, fontFamily: font.med, color: app.ink4 },
});
