/**
 * Cash & Bank report screen — account-wise deposits, withdrawals & statement rows.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View,
} from 'react-native';

import { getBankStatement, getReportBankAccounts } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { fmtDate, presetDates } from '@/lib/datePresets';
import { compactInr } from '@/lib/invoiceKit';
import { ModuleEmptyState, ModuleHeader, StatsRibbon, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

type Acct = { BankAccountUID: number | string; AccountName?: string; BankName?: string; IsCash?: number | string };

export default function CashBankScreen() {
  const { session } = useAuth();
  const dateFmt = session?.GenSettings?.ListDateFormat ?? 'd M Y';
  const fy = useMemo(() => presetDates('current_fy'), []);

  const [accounts, setAccounts] = useState<Acct[]>([]);
  const [selectedAcct, setSelectedAcct] = useState('');
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!session) return;
    getReportBankAccounts(session).then(setAccounts).catch(() => {});
  }, [session]);

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await getBankStatement(session, fy.DateFrom ?? '', fy.DateTo ?? '', selectedAcct);
      setRows(data);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load bank statement.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, fy.DateFrom, fy.DateTo, selectedAcct]);

  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    rows.forEach((r) => {
      const amt = Number(r.Amount ?? 0);
      const dir = String(r.Direction ?? r.Flow ?? r.Type ?? '').toLowerCase();
      if (dir.includes('out') || dir.includes('made') || dir.includes('debit') || amt < 0) outflow += Math.abs(amt);
      else inflow += Math.abs(amt);
    });
    return { inflow, outflow, net: inflow - outflow };
  }, [rows]);

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Cash & Bank"
        subtitle={`${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}  ·  Current FY`}
        backFallback="/modules/reports"
        badgeIcon="business-outline"
      />

      <View style={ms.pad}>
        {/* Account selector chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow} style={{ marginTop: 12 }}>
          <Pressable onPress={() => setSelectedAcct('')} style={[st.chip, !selectedAcct && st.chipOn]}>
            <T style={[st.chipTxt, !selectedAcct && st.chipTxtOn]}>All Accounts</T>
          </Pressable>
          {accounts.map((a) => {
            const id = String(a.BankAccountUID);
            const on = selectedAcct === id;
            const lbl = String(a.AccountName || a.BankName || (Number(a.IsCash) === 1 ? 'Cash' : 'Bank'));
            return (
              <Pressable key={id} onPress={() => setSelectedAcct(id)} style={[st.chip, on && st.chipOn]}>
                <T style={[st.chipTxt, on && st.chipTxtOn]}>{lbl}</T>
              </Pressable>
            );
          })}
        </ScrollView>

        <StatsRibbon
          items={[
            { key: 'in', label: 'Deposits', dot: lux.emerald, value: compactInr(totals.inflow), sub: 'Inflow' },
            { key: 'out', label: 'Payouts', dot: lux.red, value: compactInr(totals.outflow), sub: 'Outflow' },
            { key: 'net', label: 'Net Flow', dot: lux.slate, value: compactInr(totals.net), sub: 'Balance' },
          ]}
          activeKey="net"
          loaded={!loading}
          onSelect={() => {}}
          segments={[
            { value: totals.inflow, color: '#2E8B63' },
            { value: totals.outflow, color: '#E11D48' },
          ]}
        />
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
        {loading ? (
          <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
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
            ListEmptyComponent={<ModuleEmptyState icon="business-outline" title="No cash or bank entries" />}
            renderItem={({ item }) => {
              const amt = Number(item.Amount ?? 0);
              const dir = String(item.Direction ?? item.Flow ?? item.Type ?? '').toLowerCase();
              const isOut = dir.includes('out') || dir.includes('made') || dir.includes('debit') || amt < 0;
              return (
                <View style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: isOut ? lux.redTint : lux.sageTint }]}>
                    <Ionicons name={isOut ? 'arrow-up-outline' : 'arrow-down-outline'} size={17} color={isOut ? lux.red : lux.emerald} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={st.title} numberOfLines={1}>{String(item.PartyName ?? item.Narration ?? item.Description ?? 'Payment')}</T>
                    <T style={st.meta} numberOfLines={1}>
                      {[String(item.BankName ?? item.PaymentTypeName ?? ''), fmtDate(String(item.PaymentDate ?? item.TxDate ?? ''), dateFmt)].filter(Boolean).join(' · ')}
                    </T>
                  </View>
                  <T style={[st.amt, { color: isOut ? lux.red : lux.emerald }]}>
                    {isOut ? '−' : '+'}₹{fmtIndian(Math.abs(amt))}
                  </T>
                </View>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  chipRow: { gap: 8, paddingRight: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: lux.white, borderWidth: 1, borderColor: lux.line },
  chipOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  chipTxt: { fontFamily: font.semi, fontSize: 12.5, color: lux.inkSoft },
  chipTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    backgroundColor: lux.white, borderRadius: 15, padding: 12, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconBox: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  amt: { fontFamily: font.serif, fontSize: 18, flexShrink: 0 },
});
