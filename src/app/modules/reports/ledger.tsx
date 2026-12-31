/**
 * Party Ledger report screen — Customer / Supplier debit & credit statements.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View,
} from 'react-native';

import { InvoiceCustomer, getPartyLedger, searchInvoiceCustomers, searchVendors } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { fmtDate, presetDates } from '@/lib/datePresets';
import { CustomerPickerSheet, Sheet, avatarTone, compactInr, initialsOf } from '@/lib/invoiceKit';
import { ModuleEmptyState, ModuleHeader, StatsRibbon, moduleStyles as ms } from '@/lib/ModuleUI';
import { BrandLoader } from '@/lib/BrandLoader';
import { T } from '@/lib/T';

export default function PartyLedgerScreen() {
  const { session } = useAuth();
  const dateFmt = session?.GenSettings?.ListDateFormat ?? 'd M Y';
  const [partyType, setPartyType] = useState<'C' | 'S'>('C');
  const [party, setParty] = useState<InvoiceCustomer | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);

  const fy = useMemo(() => presetDates('current_fy'), []);
  const [opening, setOpening] = useState({ debit: 0, credit: 0 });
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session || !party) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getPartyLedger(session, partyType, party.id, fy.DateFrom ?? '', fy.DateTo ?? '');
      setOpening({ debit: Number(res.opening?.debit ?? 0), credit: Number(res.opening?.credit ?? 0) });
      setRows(res.rows);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load party ledger.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, party, partyType, fy.DateFrom, fy.DateTo]);

  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => {
    let dr = opening.debit;
    let cr = opening.credit;
    rows.forEach((r) => { dr += Number(r.Debit ?? 0); cr += Number(r.Credit ?? 0); });
    return { dr, cr, closing: dr - cr };
  }, [rows, opening]);

  const switchType = (t: 'C' | 'S') => {
    if (t === partyType) return;
    setPartyType(t);
    setParty(null);
    setRows([]);
    setOpening({ debit: 0, credit: 0 });
  };

  return (
    <View style={ms.root}>
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Party Ledger"
        subtitle={party ? `${party.name}  ·  Current FY` : 'Select customer or supplier'}
        backFallback="/modules/reports"
        badgeIcon="journal-outline"
      />

      <View style={ms.pad}>
        {/* Customer / Supplier toggle */}
        <View style={st.toggleBar}>
          <Pressable onPress={() => switchType('C')} style={[st.toggleBtn, partyType === 'C' && st.toggleBtnOn]}>
            <T style={[st.toggleTxt, partyType === 'C' && st.toggleTxtOn]}>Customer</T>
          </Pressable>
          <Pressable onPress={() => switchType('S')} style={[st.toggleBtn, partyType === 'S' && st.toggleBtnOn]}>
            <T style={[st.toggleTxt, partyType === 'S' && st.toggleTxtOn]}>Supplier</T>
          </Pressable>
        </View>

        {/* Party selector */}
        <Pressable onPress={() => setPickerOpen(true)} style={st.partyCard}>
          <View style={st.partyIcon}>
            <Ionicons name={partyType === 'C' ? 'person-outline' : 'storefront-outline'} size={18} color={lux.emerald} />
          </View>
          <View style={{ flex: 1 }}>
            <T style={st.partyLbl}>{partyType === 'C' ? 'CUSTOMER' : 'SUPPLIER'}</T>
            <T style={[st.partyName, !party && { color: lux.inkMuted }]} numberOfLines={1}>
              {party ? party.name : `Tap to select ${partyType === 'C' ? 'a customer' : 'a vendor'}`}
            </T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={lux.inkFaint} />
        </Pressable>

        {party && (
          <StatsRibbon
            items={[
              { key: 'dr', label: 'Debit', dot: lux.amber, value: compactInr(totals.dr), sub: 'Total Dr' },
              { key: 'cr', label: 'Credit', dot: lux.emerald, value: compactInr(totals.cr), sub: 'Total Cr' },
              { key: 'bal', label: 'Closing', dot: lux.slate, value: compactInr(Math.abs(totals.closing)), sub: totals.closing >= 0 ? 'Dr' : 'Cr' },
            ]}
            activeKey="bal"
            loaded={!loading}
            onSelect={() => {}}
          />
        )}
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
        {!party ? (
          <ModuleEmptyState
            icon="journal-outline"
            title="Pick a party to view ledger"
            subtitle="View opening balance, bills & payments for Current FY"
            actionLabel={partyType === 'C' ? 'Select customer' : 'Select supplier'}
            onAction={() => setPickerOpen(true)}
          />
        ) : loading ? (
          <View style={ms.center}><BrandLoader message="Loading records…" /></View>
        ) : error ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(_, idx) => String(idx)}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="document-text-outline" title="No ledger transactions" subtitle="No activity recorded in the current financial year" />}
            renderItem={({ item }) => {
              const dr = Number(item.Debit ?? 0);
              const cr = Number(item.Credit ?? 0);
              const isDr = dr > 0;
              return (
                <View style={st.rowCard}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={st.refTxt} numberOfLines={1}>{String(item.RefNo ?? item.TxType ?? 'Entry')}</T>
                    <T style={st.subTxt}>{[String(item.TxType ?? ''), fmtDate(String(item.TxDate ?? ''), dateFmt)].filter(Boolean).join(' · ')}</T>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T style={[st.amtTxt, { color: isDr ? lux.amber : lux.emerald }]}>
                      ₹{fmtIndian(isDr ? dr : cr)}
                    </T>
                    <T style={st.sideTxt}>{isDr ? 'DEBIT' : 'CREDIT'}</T>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>

      {!!session && partyType === 'C' && (
        <CustomerPickerSheet
          visible={pickerOpen}
          onClose={() => setPickerOpen(false)}
          onSelect={(c) => { setParty(c); setPickerOpen(false); }}
          selectedId={party?.id}
          session={session}
        />
      )}
      {!!session && partyType === 'S' && (
        <SimplePartyPicker
          visible={pickerOpen}
          session={session}
          onClose={() => setPickerOpen(false)}
          onSelect={(v) => { setParty(v); setPickerOpen(false); }}
          selectedId={party?.id}
        />
      )}
    </View>
  );
}

function SimplePartyPicker({ visible, session, onClose, onSelect, selectedId }: {
  visible: boolean; session: any; onClose: () => void; onSelect: (v: InvoiceCustomer) => void; selectedId?: number;
}) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<InvoiceCustomer[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await searchVendors(session, q);
        if (alive) setRows(res);
      } catch {
        if (alive) setRows([]);
      } finally {
        if (alive) setLoading(false);
      }
    }, 200);
    return () => { alive = false; clearTimeout(t); };
  }, [visible, q, session]);

  return (
    <Sheet visible={visible} title="Select supplier" subtitle="Search vendor name or area" onClose={onClose}>
      <View style={st.searchBox}>
        <Ionicons name="search-outline" size={16} color={lux.inkMuted} />
        <TextInput value={q} onChangeText={setQ} placeholder="Search suppliers…" placeholderTextColor={lux.inkFaint} style={st.searchIn} />
      </View>
      {loading ? <View style={{ paddingVertical: 24, alignItems: 'center' }}><BrandLoader message="Searching suppliers…" size={44} /></View> : (
        <FlatList
          data={rows}
          keyExtractor={(i) => String(i.id)}
          style={{ maxHeight: 340 }}
          renderItem={({ item }) => {
            const av = avatarTone(item.name);
            const on = selectedId === item.id;
            return (
              <Pressable onPress={() => onSelect(item)} style={[st.pickRow, on && { backgroundColor: lux.sageTint }]}>
                <View style={[st.av, { backgroundColor: av.bg }]}><T style={[st.avTxt, { color: av.fg }]}>{initialsOf(item.name)}</T></View>
                <T style={st.pickName} numberOfLines={1}>{item.name}</T>
                {on && <Ionicons name="checkmark-circle" size={19} color={lux.emerald} />}
              </Pressable>
            );
          }}
        />
      )}
    </Sheet>
  );
}

const st = StyleSheet.create({
  toggleBar: { flexDirection: 'row', gap: 8, marginTop: 14 },
  toggleBtn: {
    flex: 1, height: 38, borderRadius: 12, backgroundColor: lux.white,
    borderWidth: 1, borderColor: lux.line, alignItems: 'center', justifyContent: 'center',
  },
  toggleBtnOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  toggleTxt: { fontFamily: font.semi, fontSize: 13, color: lux.inkSoft },
  toggleTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  partyCard: {
    flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: lux.white,
    borderRadius: 16, padding: 12, marginTop: 10, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  partyIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center' },
  partyLbl: { fontFamily: font.bold, fontSize: 9.5, letterSpacing: 0.8, color: lux.inkFaint },
  partyName: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  rowCard: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: lux.white, borderRadius: 15, padding: 12, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  refTxt: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  subTxt: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  amtTxt: { fontFamily: font.serif, fontSize: 18 },
  sideTxt: { fontFamily: font.bold, fontSize: 9, letterSpacing: 0.7, color: lux.inkFaint },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: lux.white,
    borderRadius: 12, borderWidth: 1, borderColor: lux.line, paddingHorizontal: 12, height: 42, marginBottom: 10,
  },
  searchIn: { flex: 1, fontFamily: font.med, fontSize: 13.5, color: lux.ink, padding: 0 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 6, borderRadius: 10 },
  av: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  avTxt: { fontFamily: font.bold, fontSize: 12 },
  pickName: { flex: 1, fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
});
