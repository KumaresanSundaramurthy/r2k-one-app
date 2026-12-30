/**
 * Profit & Loss report screen — Income vs Expense ledgers & Net Profit hero.
 */
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getPLStatement } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DatePreset, PRESET_MAP, presetDates } from '@/lib/datePresets';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

const PERIODS: DatePreset[] = ['this_month', 'previous_month', 'current_fy', 'this_year'];

export default function PnLScreen() {
  const { session } = useAuth();
  const [preset, setPreset] = useState<DatePreset>('current_fy');
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const { DateFrom, DateTo } = presetDates(preset);
      const data = await getPLStatement(session, DateFrom ?? '', DateTo ?? '');
      setRows(data);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load P & L statement.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, preset]);

  useEffect(() => { load(); }, [load]);

  const { incomes, expenses, totalIncome, totalExpense, netProfit } = useMemo(() => {
    const inc: Array<{ name: string; amount: number }> = [];
    const exp: Array<{ name: string; amount: number }> = [];
    let tInc = 0;
    let tExp = 0;
    rows.forEach((r) => {
      const grp = String(r.GroupType ?? r.AccountType ?? r.Category ?? '').toLowerCase();
      const name = String(r.LedgerName ?? r.Name ?? 'Account');
      const dr = Number(r.PeriodDebit ?? 0);
      const cr = Number(r.PeriodCredit ?? 0);
      if (grp.includes('income') || grp.includes('revenue') || grp.includes('sale')) {
        const amt = cr - dr;
        if (Math.abs(amt) > 0.005) { inc.push({ name, amount: amt }); tInc += amt; }
      } else {
        const amt = dr - cr;
        if (Math.abs(amt) > 0.005) { exp.push({ name, amount: amt }); tExp += amt; }
      }
    });
    return { incomes: inc, expenses: exp, totalIncome: tInc, totalExpense: tExp, netProfit: tInc - tExp };
  }, [rows]);

  const isProfit = netProfit >= 0;

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="P & L"
        subtitle={`${PRESET_MAP[preset]?.label ?? 'Current FY'}  ·  Profit & Loss`}
        backFallback="/modules/reports"
        badgeIcon="analytics-outline"
      />

      <View style={ms.pad}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow} style={{ marginTop: 12 }}>
          {PERIODS.map((pk) => {
            const on = preset === pk;
            return (
              <Pressable key={pk} onPress={() => setPreset(pk)} style={[st.chip, on && st.chipOn]}>
                <T style={[st.chipTxt, on && st.chipTxtOn]}>{PRESET_MAP[pk].label}</T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
      ) : error ? (
        <View style={ms.center}>
          <T style={ms.errTxt}>{error}</T>
          <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
        </View>
      ) : rows.length === 0 ? (
        <ModuleEmptyState icon="analytics-outline" title="No P & L activity" subtitle="No income or expense journals found in this period" />
      ) : (
        <ScrollView
          contentContainerStyle={st.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
        >
          {/* Net Profit / Loss Hero */}
          <View style={st.heroCard}>
            <T style={st.heroLbl}>{isProfit ? 'NET PROFIT' : 'NET LOSS'}</T>
            <T style={[st.heroAmt, { color: isProfit ? '#6EE7B7' : '#FDA4AF' }]}>
              {`${isProfit ? '' : '−'}₹${fmtIndian(Math.abs(netProfit))}`}
            </T>
            <View style={st.heroSplit}>
              <View style={st.heroHalf}>
                <T style={st.heroSubLbl}>Total Income</T>
                <T style={st.heroSubVal}>₹{fmtIndian(totalIncome)}</T>
              </View>
              <View style={st.heroVLine} />
              <View style={st.heroHalf}>
                <T style={st.heroSubLbl}>Total Expense</T>
                <T style={st.heroSubVal}>₹{fmtIndian(totalExpense)}</T>
              </View>
            </View>
          </View>

          {/* Income breakdown */}
          {incomes.length > 0 && (
            <View style={st.card}>
              <T style={st.overline}>INCOME</T>
              {incomes.map((ln, idx) => (
                <View key={idx} style={st.row}>
                  <T style={st.rowLbl} numberOfLines={1}>{ln.name}</T>
                  <T style={[st.rowVal, { color: lux.emeraldDeep }]}>₹{fmtIndian(ln.amount)}</T>
                </View>
              ))}
            </View>
          )}

          {/* Expense breakdown */}
          {expenses.length > 0 && (
            <View style={st.card}>
              <T style={st.overline}>EXPENSES</T>
              {expenses.map((ln, idx) => (
                <View key={idx} style={st.row}>
                  <T style={st.rowLbl} numberOfLines={1}>{ln.name}</T>
                  <T style={[st.rowVal, { color: lux.red }]}>₹{fmtIndian(ln.amount)}</T>
                </View>
              ))}
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  chipRow: { gap: 8, paddingRight: 16 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: lux.white, borderWidth: 1, borderColor: lux.line },
  chipOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  chipTxt: { fontFamily: font.semi, fontSize: 12.5, color: lux.inkSoft },
  chipTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  scroll: { padding: 16, paddingBottom: 118, gap: 12 },
  heroCard: {
    backgroundColor: lux.heroMid, borderRadius: 20, padding: 18,
    borderWidth: 1, borderColor: lux.heroBorder, alignItems: 'center', gap: 6,
  },
  heroLbl: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1, color: lux.gold },
  heroAmt: { fontFamily: font.serif, fontSize: 36 },
  heroSplit: { flexDirection: 'row', width: '100%', marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' },
  heroHalf: { flex: 1, alignItems: 'center', gap: 2 },
  heroVLine: { width: 1, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroSubLbl: { fontFamily: font.med, fontSize: 11, color: 'rgba(255,255,255,0.68)' },
  heroSubVal: { fontFamily: font.bold, fontSize: 14, color: '#FFFFFF' },
  card: { backgroundColor: lux.white, borderRadius: 18, padding: 15, borderWidth: 1, borderColor: lux.line, gap: 9, ...luxShadow },
  overline: { fontFamily: font.bold, fontSize: 10, letterSpacing: 0.9, color: lux.inkMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  rowLbl: { flex: 1, fontFamily: font.med, fontSize: 13, color: lux.inkSoft },
  rowVal: { fontFamily: font.semi, fontSize: 13.5 },
});
