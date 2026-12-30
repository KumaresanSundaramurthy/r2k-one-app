/**
 * GSTR-3B Summary report screen — Outward tax, ITC & net GST liability.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getGstr3b } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function GstrScreen() {
  const { session } = useAuth();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [data, setData] = useState<{ outward: Record<string, any>; itc: Record<string, any> }>({ outward: {}, itc: {} });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getGstr3b(session, month, year);
      setData(res);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load GSTR-3B data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, month, year]);

  useEffect(() => { load(); }, [load]);

  const shiftMonth = (delta: number) => {
    const d = new Date(year, month - 1 + delta, 1);
    setMonth(d.getMonth() + 1);
    setYear(d.getFullYear());
  };

  const out = data.outward;
  const itc = data.itc;
  const sCgst = Number(out.SalesCgst ?? 0);
  const sSgst = Number(out.SalesSgst ?? 0);
  const sIgst = Number(out.SalesIgst ?? 0);
  const sTax = sCgst + sSgst + sIgst;
  const pCgst = Number(itc.PurchaseCgst ?? 0) - Number(itc.PRCgst ?? 0);
  const pSgst = Number(itc.PurchaseSgst ?? 0) - Number(itc.PRSgst ?? 0);
  const pIgst = Number(itc.PurchaseIgst ?? 0) - Number(itc.PRIgst ?? 0);
  const netItc = pCgst + pSgst + pIgst;
  const netLiability = Math.max(0, sCgst - pCgst) + Math.max(0, sSgst - pSgst) + Math.max(0, sIgst - pIgst);

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="GSTR-3B"
        subtitle={`${MONTHS[month - 1]} ${year}  ·  Monthly GST Summary`}
        backFallback="/modules/reports"
        badgeIcon="shield-checkmark-outline"
      />

      <View style={ms.pad}>
        <View style={st.periodBar}>
          <Pressable onPress={() => shiftMonth(-1)} style={st.navBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={18} color={lux.ink} />
          </Pressable>
          <T style={st.periodTxt}>{`${MONTHS[month - 1]} ${year}`}</T>
          <Pressable onPress={() => shiftMonth(1)} style={st.navBtn} hitSlop={8}>
            <Ionicons name="chevron-forward" size={18} color={lux.ink} />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
      ) : error ? (
        <View style={ms.center}>
          <T style={ms.errTxt}>{error}</T>
          <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={st.scroll}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
        >
          {/* Net Liability Hero */}
          <View style={st.heroCard}>
            <T style={st.heroLbl}>ESTIMATED NET GST PAYABLE</T>
            <T style={st.heroAmt}>₹{fmtIndian(netLiability)}</T>
            <View style={st.heroSplit}>
              <View style={st.heroHalf}>
                <T style={st.heroSubLbl}>Outward Tax</T>
                <T style={st.heroSubVal}>₹{fmtIndian(sTax)}</T>
              </View>
              <View style={st.heroVLine} />
              <View style={st.heroHalf}>
                <T style={st.heroSubLbl}>Net ITC</T>
                <T style={st.heroSubVal}>₹{fmtIndian(netItc)}</T>
              </View>
            </View>
          </View>

          {/* 3.1 Outward Supplies */}
          <View style={st.card}>
            <T style={st.overline}>3.1 · OUTWARD TAXABLE SUPPLIES</T>
            <Row label="Taxable Value" val={`₹${fmtIndian(Number(out.SalesTaxable ?? 0))}`} />
            <Row label="CGST" val={`₹${fmtIndian(sCgst)}`} />
            <Row label="SGST" val={`₹${fmtIndian(sSgst)}`} />
            <Row label="IGST" val={`₹${fmtIndian(sIgst)}`} />
            <View style={st.sep} />
            <Row label="Total Outward Tax" val={`₹${fmtIndian(sTax)}`} bold color={lux.amber} />
          </View>

          {/* 4. Eligible ITC */}
          <View style={st.card}>
            <T style={st.overline}>4 · ELIGIBLE ITC (NET OF RETURNS)</T>
            <Row label="CGST Credit" val={`₹${fmtIndian(pCgst)}`} />
            <Row label="SGST Credit" val={`₹${fmtIndian(pSgst)}`} />
            <Row label="IGST Credit" val={`₹${fmtIndian(pIgst)}`} />
            <View style={st.sep} />
            <Row label="Total Net ITC" val={`₹${fmtIndian(netItc)}`} bold color={lux.emeraldDeep} />
          </View>
        </ScrollView>
      )}
    </View>
  );
}

function Row({ label, val, bold, color }: { label: string; val: string; bold?: boolean; color?: string }) {
  return (
    <View style={st.row}>
      <T style={[st.rowLbl, bold && { fontFamily: font.bold, color: lux.ink }]}>{label}</T>
      <T style={[st.rowVal, bold && { fontFamily: font.serif, fontSize: 19 }, color ? { color } : null]}>{val}</T>
    </View>
  );
}

const st = StyleSheet.create({
  periodBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: lux.white, borderRadius: 15, padding: 6, marginTop: 14,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  navBtn: { width: 38, height: 38, borderRadius: 11, backgroundColor: lux.canvas, alignItems: 'center', justifyContent: 'center' },
  periodTxt: { fontFamily: font.bold, fontSize: 15, color: lux.ink },
  scroll: { padding: 16, paddingBottom: 118, gap: 12 },
  heroCard: {
    backgroundColor: lux.heroMid, borderRadius: 20, padding: 18,
    borderWidth: 1, borderColor: lux.heroBorder, alignItems: 'center', gap: 6,
  },
  heroLbl: { fontFamily: font.bold, fontSize: 10, letterSpacing: 1, color: lux.gold },
  heroAmt: { fontFamily: font.serif, fontSize: 36, color: '#FFFFFF' },
  heroSplit: { flexDirection: 'row', width: '100%', marginTop: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)' },
  heroHalf: { flex: 1, alignItems: 'center', gap: 2 },
  heroVLine: { width: 1, backgroundColor: 'rgba(255,255,255,0.12)' },
  heroSubLbl: { fontFamily: font.med, fontSize: 11, color: 'rgba(255,255,255,0.68)' },
  heroSubVal: { fontFamily: font.bold, fontSize: 14, color: '#FFFFFF' },
  card: { backgroundColor: lux.white, borderRadius: 18, padding: 15, borderWidth: 1, borderColor: lux.line, gap: 8, ...luxShadow },
  overline: { fontFamily: font.bold, fontSize: 10, letterSpacing: 0.9, color: lux.inkMuted, marginBottom: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLbl: { fontFamily: font.med, fontSize: 13, color: lux.inkSoft },
  rowVal: { fontFamily: font.semi, fontSize: 13.5, color: lux.ink },
  sep: { height: 1, backgroundColor: '#EDF1EE', marginVertical: 2 },
});
