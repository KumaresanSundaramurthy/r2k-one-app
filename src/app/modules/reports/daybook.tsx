/**
 * Day Book report screen — daily bills, receipts & payments.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View,
} from 'react-native';

import { getDayBook } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { CalendarSheet, addDaysYmd, compactInr, fmtInvoiceDate, todayYmd } from '@/lib/invoiceKit';
import { ModuleEmptyState, ModuleHeader, StatsRibbon, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function DayBookScreen() {
  const { session } = useAuth();
  const [date, setDate] = useState(todayYmd());
  const [dateOpen, setDateOpen] = useState(false);
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const data = await getDayBook(session, date);
      setRows(data);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load day book.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, date]);

  useEffect(() => { load(); }, [load]);

  const totals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    rows.forEach((r) => {
      const amt = Number(r.Amount ?? r.NetAmount ?? 0) || 0;
      const typ = String(r.EntryType ?? r.Type ?? r.Direction ?? '').toLowerCase();
      if (typ.includes('purchase') || typ.includes('expense') || typ.includes('out') || typ.includes('made')) totalOut += amt;
      else totalIn += amt;
    });
    return { totalIn, totalOut, net: totalIn - totalOut };
  }, [rows]);

  const renderItem = ({ item }: { item: Record<string, any> }) => {
    const refNo = String(item.RefNo ?? item.UniqueNumber ?? item.DocNo ?? '').trim() || 'Entry';
    const title = String(item.PartyName ?? item.Description ?? item.Particulars ?? item.EntryType ?? 'Transaction').trim();
    const entryType = String(item.EntryType ?? item.TransType ?? item.Type ?? '').trim();
    const time = String(item.EntryTime ?? '').slice(0, 5);
    const amt = Number(item.Amount ?? item.NetAmount ?? 0) || 0;
    const isOut = entryType.toLowerCase().includes('purchase') || entryType.toLowerCase().includes('expense') || entryType.toLowerCase().includes('out') || entryType.toLowerCase().includes('made');

    return (
      <View style={st.card}>
        <View style={[st.iconBox, { backgroundColor: isOut ? lux.redTint : lux.sageTint }]}>
          <Ionicons name={isOut ? 'arrow-up-outline' : 'arrow-down-outline'} size={18} color={isOut ? lux.red : lux.emerald} />
        </View>
        <View style={st.body}>
          <View style={st.line}>
            <T style={st.title} numberOfLines={1}>{title}</T>
            <T style={[st.amt, { color: isOut ? lux.red : lux.emerald }]}>{isOut ? '−' : '+'}₹{fmtIndian(amt)}</T>
          </View>
          <View style={st.line}>
            <T style={st.meta} numberOfLines={1}>{[refNo, entryType].filter(Boolean).join(' · ')}</T>
            {!!time && <T style={st.time}>{time}</T>}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Day Book"
        subtitle={`${rows.length} ${rows.length === 1 ? 'entry' : 'entries'}  ·  ${fmtInvoiceDate(date)}`}
        backFallback="/modules/reports"
        badgeIcon="calendar-outline"
        onBadgePress={() => setDateOpen(true)}
        badgeAccessibilityLabel="Pick date"
      />

      <View style={ms.pad}>
        <View style={st.dateBar}>
          <Pressable onPress={() => setDate(addDaysYmd(date, -1))} style={st.navBtn} hitSlop={8}>
            <Ionicons name="chevron-back" size={18} color={lux.ink} />
          </Pressable>
          <Pressable onPress={() => setDateOpen(true)} style={st.dateCenter}>
            <Ionicons name="calendar-outline" size={15} color={lux.emerald} />
            <T style={st.dateTxt}>{fmtInvoiceDate(date)}</T>
          </Pressable>
          <Pressable onPress={() => setDate(addDaysYmd(date, 1))} style={st.navBtn} hitSlop={8}>
            <Ionicons name="chevron-forward" size={18} color={lux.ink} />
          </Pressable>
        </View>

        <StatsRibbon
          items={[
            { key: 'all', label: 'Entries', dot: '#B69350', value: String(rows.length), sub: 'Today' },
            { key: 'in', label: 'In', dot: lux.emerald, value: compactInr(totals.totalIn), sub: 'Inflow' },
            { key: 'out', label: 'Out', dot: lux.red, value: compactInr(totals.totalOut), sub: 'Outflow' },
            { key: 'net', label: 'Net', dot: lux.slate, value: compactInr(totals.net), sub: 'Balance' },
          ]}
          activeKey="all"
          loaded={!loading}
          onSelect={() => {}}
          segments={[
            { value: totals.totalIn, color: '#2E8B63' },
            { value: totals.totalOut, color: '#E11D48' },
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
            renderItem={renderItem}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="book-outline" title="No entries on this day" subtitle="Tap the calendar icon to pick another date" />}
          />
        )}
      </View>

      <CalendarSheet
        visible={dateOpen}
        title="Select Day Book date"
        value={date}
        onClose={() => setDateOpen(false)}
        onSelect={(ymd) => setDate(ymd)}
      />
    </View>
  );
}

const st = StyleSheet.create({
  dateBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: lux.white, borderRadius: 15, padding: 6, marginTop: 14,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  navBtn: { width: 38, height: 38, borderRadius: 11, backgroundColor: lux.canvas, alignItems: 'center', justifyContent: 'center' },
  dateCenter: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  dateTxt: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  card: {
    backgroundColor: lux.white, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 13,
    flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, minWidth: 0, gap: 3 },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { flex: 1, fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  amt: { fontFamily: font.serif, fontSize: 18, flexShrink: 0 },
  meta: { flex: 1, fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  time: { fontFamily: font.semi, fontSize: 11, color: lux.inkFaint },
});
