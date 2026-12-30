/**
 * Customers master screen — with shared quiet-luxury `DetailSheet` overlay.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Linking, Pressable, RefreshControl, StyleSheet, View,
} from 'react-native';

import {
  ApiError, CustomerListRow, PartyDetailData, deleteCustomer, getCustomerDetail, getCustomerStats, getCustomersPage,
} from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import {
  DetailAddressBlock, DetailGallery, DetailHeroCard, DetailInfoRow, DetailSection, DetailSheet,
  detailFooterStyles as df,
} from '@/lib/DetailSheet';
import { avatarTone, compactInr, initialsOf } from '@/lib/invoiceKit';
import {
  ModuleEmptyState, ModuleHeader, SearchFilterRow, StatsRibbon, StatsRibbonItem,
  moduleStyles as ms,
} from '@/lib/ModuleUI';
import { PartyFormSheet } from '@/lib/PartyFormSheet';
import { T } from '@/lib/T';

const ROW_LIMIT = 25;

export default function CustomersScreen() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rows, setRows] = useState<CustomerListRow[]>([]);
  const [total, setTotal] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  /* Common DetailSheet state */
  const [selectedRow, setSelectedRow] = useState<CustomerListRow | null>(null);
  const [detail, setDetail] = useState<PartyDetailData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  /* Add / Edit form state */
  const [formOpen, setFormOpen] = useState(false);
  const [editUID, setEditUID] = useState<number | undefined>(undefined);
  const [editData, setEditData] = useState<PartyDetailData | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  const fetchPage = useCallback(async (pg: number, replace: boolean) => {
    if (!session) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setLoadingMore(true);
    try {
      const [res, stRes] = await Promise.all([
        getCustomersPage(session, pg, debounced, ROW_LIMIT),
        replace ? getCustomerStats(session).catch(() => null) : Promise.resolve(null),
      ]);
      if (id !== reqId.current) return;
      setRows((prev) => (replace ? res.rows : [...prev, ...res.rows]));
      setTotal(res.total);
      setPageNo(res.pageNo);
      if (stRes) setStats(stRes);
      setStatsLoaded(true);
    } catch (e: any) {
      if (id !== reqId.current) return;
      if (replace) setError(e?.message ?? 'Failed to load customers.');
    } finally {
      if (id === reqId.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [session, debounced]);

  useEffect(() => { fetchPage(1, true); }, [fetchPage]);

  const openDetail = useCallback(async (row: CustomerListRow) => {
    setSelectedRow(row);
    setDetail(null);
    setDetailError('');
    if (!session) return;
    setDetailLoading(true);
    try {
      const res = await getCustomerDetail(session, Number(row.CustomerUID));
      setDetail(res);
    } catch (e: any) {
      setDetailError(e?.message ?? 'Failed to load customer details.');
    } finally {
      setDetailLoading(false);
    }
  }, [session]);

  const totalCount = Number(stats.TotalCustomers ?? stats.total ?? total) || total;
  const activeCount = Number(stats.ActiveCustomers ?? stats.active ?? totalCount) || totalCount;
  const toCollect = Number(stats.ToCollect ?? stats.TotalReceivable ?? stats.toCollect ?? 0);
  const toPay = Number(stats.ToPay ?? stats.TotalPayable ?? stats.toPay ?? 0);

  const ribbonItems: StatsRibbonItem<'all' | 'collect' | 'pay' | 'active'>[] = [
    { key: 'all', label: 'Total', dot: '#B69350', value: String(totalCount), sub: 'Parties' },
    { key: 'active', label: 'Active', dot: lux.emerald, value: String(activeCount), sub: 'Live' },
    { key: 'collect', label: 'Collect', dot: '#D97706', value: compactInr(toCollect), sub: 'Receivable' },
    { key: 'pay', label: 'Payable', dot: lux.red, value: compactInr(toPay), sub: 'Credit' },
  ];

  const openCall = (mob: string) => Linking.openURL(`tel:${mob.replace(/[^\d+]/g, '')}`).catch(() => {});
  const openWA = (mob: string, name: string) => {
    const d = mob.replace(/\D/g, '');
    const p = d.length === 10 ? `91${d}` : d;
    Linking.openURL(`https://wa.me/${p}?text=${encodeURIComponent(`Hello ${name}`)}`).catch(() => {});
  };

  const renderItem = ({ item }: { item: CustomerListRow }) => {
    const name = String(item.Name ?? '').trim() || 'Customer';
    const area = String(item.Area ?? '').trim();
    const mobile = String(item.MobileNumber ?? '').trim();
    const gstin = String(item.GSTIN ?? '').trim();
    const bal = Number(item.ClosingBalance ?? 0);
    const balType = String(item.ClosingBalanceType ?? 'Debit');
    const isCollect = balType === 'Debit' && bal > 0.01;
    const isPay = balType === 'Credit' && bal > 0.01;
    const av = avatarTone(name, Number(item.IsActive ?? 1) === 0);

    return (
      <Pressable
        onPress={() => openDetail(item)}
        style={({ pressed }) => [st.card, pressed && { opacity: 0.88, transform: [{ scale: 0.992 }] }]}
      >
        <View style={[st.avatar, { backgroundColor: av.bg }]}>
          <T style={[st.avatarTxt, { color: av.fg }]}>{initialsOf(name)}</T>
        </View>
        <View style={st.body}>
          <View style={st.line}>
            <T style={st.name} numberOfLines={1}>{name}</T>
            <T style={[st.bal, isCollect ? { color: lux.amber } : isPay ? { color: lux.emerald } : { color: lux.inkMuted }]} numberOfLines={1}>
              {bal > 0.01 ? `₹${fmtIndian(bal)}` : 'Settled'}
            </T>
          </View>
          <View style={st.line}>
            <T style={st.meta} numberOfLines={1}>
              {[area || item.CompanyName, mobile].filter(Boolean).join(' · ') || 'No contact details'}
            </T>
            {bal > 0.01 && (
              <View style={[st.pill, { backgroundColor: isCollect ? lux.amberTint : lux.sageTint }]}>
                <T style={[st.pillTxt, { color: isCollect ? lux.amber : lux.emeraldDeep }]}>
                  {isCollect ? 'To Collect' : 'Advance'}
                </T>
              </View>
            )}
          </View>
          {(!!gstin || !!mobile) && (
            <View style={[st.line, st.line3]}>
              <T style={st.gstTxt} numberOfLines={1}>{gstin ? `GSTIN: ${gstin}` : 'Unregistered'}</T>
              {!!mobile && (
                <View style={st.actions}>
                  <Pressable onPress={() => openCall(mobile)} hitSlop={8} style={st.iconAct}>
                    <Ionicons name="call-outline" size={14} color={lux.emerald} />
                  </Pressable>
                  <Pressable onPress={() => openWA(mobile, name)} hitSlop={8} style={st.iconAct}>
                    <Ionicons name="logo-whatsapp" size={14} color="#15803D" />
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  /* Detail overlay computed fields */
  const d = detail?.Data ?? {};
  const dName = String(d.Name ?? selectedRow?.Name ?? 'Customer').trim();
  const dAv = avatarTone(dName);
  const dMobile = String(d.MobileNumber ?? selectedRow?.MobileNumber ?? '').trim();
  const dBal = Number(selectedRow?.ClosingBalance ?? 0);
  const dBalType = String(selectedRow?.ClosingBalanceType ?? 'Debit');
  const dIsCollect = dBalType === 'Debit' && dBal > 0.01;
  const dBanks = detail?.BankDetails ?? [];

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Customers"
        subtitle={`${loading && rows.length === 0 ? 'Loading…' : `${total} ${total === 1 ? 'customer' : 'customers'}`}  ·  Directory`}
        actionLabel="New"
        actionIcon="add"
        onAction={() => { setEditUID(undefined); setEditData(null); setFormOpen(true); }}
        actionAccessibilityLabel="New customer"
      />

      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search name, area, mobile…"
          accessibilityLabel="Search customers"
        />
        <StatsRibbon
          items={ribbonItems}
          activeKey="all"
          loaded={statsLoaded}
          onSelect={() => {}}
          segments={[
            { value: toCollect, color: '#E59B2C' },
            { value: toPay, color: '#2E8B63' },
          ]}
        />
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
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
            keyExtractor={(r) => String(r.CustomerUID)}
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
                  ? <T style={ms.footerEnd}>{total} {total === 1 ? 'customer' : 'customers'} shown</T>
                  : undefined
            }
            ListEmptyComponent={
              <ModuleEmptyState
                icon="people-outline"
                title="No customers found"
                actionLabel={debounced ? 'Clear search' : undefined}
                onAction={debounced ? () => { setSearch(''); setDebounced(''); } : undefined}
              />
            }
          />
        )}
      </View>

      {/* Common DetailSheet Overlay — Customer Information */}
      <DetailSheet
        visible={!!selectedRow}
        title={dName}
        subtitle={[String(d.CustomerNumber ?? '').trim(), String(d.Area ?? selectedRow?.Area ?? '').trim()].filter(Boolean).join(' · ') || 'Customer Profile'}
        badgeText={selectedRow?.CustomerTypeName || undefined}
        avatarText={initialsOf(dName)}
        avatarBg={dAv.bg}
        avatarFg={dAv.fg}
        imageUrl={String(d.Image ?? selectedRow?.Image ?? '') || null}
        loading={detailLoading}
        error={detailError}
        onRetry={selectedRow ? () => openDetail(selectedRow) : undefined}
        onClose={() => setSelectedRow(null)}
        footer={
          selectedRow ? (
            <>
              <Pressable
                onPress={() => {
                  const uid = Number(selectedRow.CustomerUID);
                  Alert.alert('Delete Customer', `Delete "${dName}"? Customers with transactions cannot be deleted.`, [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Delete',
                      style: 'destructive',
                      onPress: async () => {
                        if (!session) return;
                        try {
                          await deleteCustomer(session, uid);
                          setSelectedRow(null);
                          fetchPage(1, true);
                        } catch (e: any) {
                          Alert.alert('Cannot delete', e instanceof ApiError ? e.message : 'Delete failed.');
                        }
                      },
                    },
                  ]);
                }}
                style={st.delBtn}
                accessibilityLabel="Delete customer"
              >
                <Ionicons name="trash-outline" size={18} color={lux.red} />
              </Pressable>
              {!!dMobile && (
                <Pressable onPress={() => openCall(dMobile)} style={st.smIconBtn} accessibilityLabel="Call">
                  <Ionicons name="call-outline" size={18} color={lux.emeraldDeep} />
                </Pressable>
              )}
              {!!dMobile && (
                <Pressable onPress={() => openWA(dMobile, dName)} style={st.smIconBtn} accessibilityLabel="WhatsApp">
                  <Ionicons name="logo-whatsapp" size={18} color="#15803D" />
                </Pressable>
              )}
              <Pressable
                onPress={() => {
                  const uid = Number(selectedRow.CustomerUID);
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
                <Ionicons name="create-outline" size={17} color="#FFFFFF" />
                <T style={df.btnPrimaryTxt}>Edit Customer</T>
              </Pressable>
            </>
          ) : undefined
        }
      >
        <DetailHeroCard
          label="CLOSING BALANCE"
          value={dBal > 0.01 ? `₹${fmtIndian(dBal)}` : 'Settled'}
          valueColor={dIsCollect ? lux.amber : dBal > 0.01 ? lux.emeraldDeep : lux.inkMuted}
          statusText={dBal > 0.01 ? (dIsCollect ? 'To Collect' : 'Advance') : 'Clear'}
          statusBg={dIsCollect ? lux.amberTint : lux.sageTint}
          statusFg={dIsCollect ? lux.amber : lux.emeraldDeep}
          kpis={[
            { label: 'Opening', value: Number(d.OpeningBalance ?? 0) > 0 ? `₹${fmtIndian(Number(d.OpeningBalance))}` : '—' },
            { label: 'Credit Limit', value: Number(d.CreditLimit ?? 0) > 0 ? `₹${fmtIndian(Number(d.CreditLimit))}` : '—' },
            { label: 'Credit Days', value: Number(d.CreditPeriod ?? 0) > 0 ? `${d.CreditPeriod}d` : '—' },
          ]}
        />

        <DetailSection title="CONTACT & IDENTITY">
          <DetailInfoRow icon="call-outline" label="Mobile" value={d.MobileNumber} />
          <DetailInfoRow icon="mail-outline" label="Email" value={d.EmailAddress} divided />
          <DetailInfoRow icon="business-outline" label="Company" value={d.CompanyName} divided />
          <DetailInfoRow icon="person-outline" label="Contact Person" value={d.ContactPerson} divided />
          <DetailInfoRow icon="call-outline" label="Work Phone" value={d.WorkPhone || d.LandlineNumber} divided />
          <DetailInfoRow icon="shield-checkmark-outline" label="GSTIN" value={d.GSTIN} divided />
          <DetailInfoRow icon="card-outline" label="PAN" value={d.PANNumber} divided />
          <DetailInfoRow icon="pricetag-outline" label="Default Discount" value={Number(d.DiscountPercent ?? 0) > 0 ? `${d.DiscountPercent}%` : ''} divided />
        </DetailSection>

        {(detail?.BillingAddr || detail?.ShippingAddr) && (
          <DetailSection title="ADDRESSES">
            <DetailAddressBlock label="BILLING ADDRESS" addr={detail?.BillingAddr} />
            <DetailAddressBlock label="SHIPPING ADDRESS" addr={detail?.ShippingAddr} />
          </DetailSection>
        )}

        {dBanks.length > 0 && (
          <DetailSection title="BANK & UPI DETAILS" rightBadge={`${dBanks.length}`}>
            {dBanks.map((b, i) => (
              <View key={String(b.CustBankDetUID ?? i)} style={i > 0 ? st.bankDiv : undefined}>
                <DetailInfoRow label="Holder" value={b.BankAccountHolderName} />
                <DetailInfoRow label="Account No." value={b.BankAccountNumber} />
                <DetailInfoRow label="IFSC" value={b.BankIFSC_Code} />
                <DetailInfoRow label="Branch" value={b.BankBranchName} />
                <DetailInfoRow label="UPI ID" value={b.UPI_Id} />
              </View>
            ))}
          </DetailSection>
        )}

        {!!detail?.Attachments?.length && <DetailGallery attachments={detail.Attachments} />}

        {(!!d.Notes || !!d.Tags) && (
          <DetailSection title="NOTES & TAGS">
            <DetailInfoRow label="Tags" value={d.Tags} />
            <DetailInfoRow label="Notes" value={d.Notes} divided={!!d.Tags} />
          </DetailSection>
        )}
      </DetailSheet>

      {!!session && (
        <PartyFormSheet
          visible={formOpen}
          role="customer"
          session={session}
          editUID={editUID}
          editData={editData}
          onClose={() => setFormOpen(false)}
          onSaved={() => fetchPage(1, true)}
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
  avatar: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  avatarTxt: { fontSize: 13, fontFamily: font.bold },
  body: { flex: 1, minWidth: 0, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 14, fontFamily: font.bold, color: lux.ink },
  bal: { fontFamily: font.serif, fontSize: 18, lineHeight: 21, flexShrink: 0 },
  meta: { flex: 1, fontSize: 11.5, fontFamily: font.med, color: lux.inkMuted },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontSize: 9.5, fontFamily: font.bold },
  line3: { marginTop: 2, paddingTop: 5, borderTopWidth: 1, borderTopColor: '#F0F3F0' },
  gstTxt: { flex: 1, fontSize: 10.5, fontFamily: font.med, color: lux.inkFaint },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconAct: { width: 26, height: 26, borderRadius: 8, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center' },
  bankDiv: { borderTopWidth: 1, borderTopColor: '#EDF1EE', paddingTop: 8, marginTop: 6 },
  delBtn: { width: 46, height: 46, borderRadius: 13, backgroundColor: lux.redTint, borderWidth: 1, borderColor: '#F4CBD5', alignItems: 'center', justifyContent: 'center' },
  smIconBtn: { width: 46, height: 46, borderRadius: 13, backgroundColor: lux.white, borderWidth: 1, borderColor: '#C6D4CB', alignItems: 'center', justifyContent: 'center' },
});
