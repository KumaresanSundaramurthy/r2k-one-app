/**
 * Single dynamic viewer powering all CI3 reports without custom screens.
 * Configured purely by `REPORT_BY_SLUG[slug]` in `@/lib/reportCatalog`.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View,
} from 'react-native';

import { fetchReportEndpoint } from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DatePreset, PRESET_MAP, fmtDate, presetDates } from '@/lib/datePresets';
import { compactInr, todayYmd } from '@/lib/invoiceKit';
import {
  ModuleEmptyState, ModuleHeader, SearchFilterRow, StatsRibbon, moduleStyles as ms, statusPillTone,
} from '@/lib/ModuleUI';
import { REPORT_BY_SLUG } from '@/lib/reportCatalog';
import { T } from '@/lib/T';

const PERIODS: DatePreset[] = ['this_month', 'previous_month', 'last_30_days', 'current_fy', 'this_year'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pickFirst(row: Record<string, any>, keys: string[] = []): string {
  for (const k of keys) {
    const v = row[k];
    if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
  }
  return '';
}

function pickNum(row: Record<string, any>, keys: string[] = []): number {
  for (const k of keys) {
    const n = Number(row[k]);
    if (Number.isFinite(n) && row[k] !== undefined && row[k] !== null && row[k] !== '') return n;
  }
  return 0;
}

export default function GenericReportScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const def = REPORT_BY_SLUG[String(slug ?? '')];
  const { session } = useAuth();
  const dateFmt = session?.GenSettings?.ListDateFormat ?? 'd M Y';

  const now = new Date();
  const [preset, setPreset] = useState<DatePreset>('current_fy');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [search, setSearch] = useState('');

  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session || !def?.endpoint) { setLoading(false); return; }
    if (!silent) setLoading(true);
    setError('');
    try {
      const params: Record<string, unknown> = {};
      if (def.mode === 'range') {
        const d = presetDates(preset);
        params.from = d.DateFrom ?? '';
        params.to = d.DateTo ?? '';
        if (def.endpoint === 'getSalesSummaryData' || def.endpoint === 'getPurchaseSummaryData') {
          params.groupby = 'month';
        }
      } else if (def.mode === 'month') {
        params.month = month;
        params.year = year;
      } else if (def.mode === 'year') {
        params.year = year;
      } else if (def.mode === 'asof') {
        params.asof = todayYmd();
      }
      const res = await fetchReportEndpoint(session, def.endpoint, params);
      const list = def.listField
        ? (res[def.listField] ?? [])
        : (res.rows ?? res.Data ?? res.entries ?? []);
      setRows(Array.isArray(list) ? list : []);
    } catch (e: any) {
      setError(e?.message ?? `Failed to load ${def.title.toLowerCase()}.`);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, def, preset, month, year]);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) =>
      Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)),
    );
  }, [rows, search]);

  const totalAmount = useMemo(() => {
    if (!def || def.hideTotal || !def.amountKeys?.length) return 0;
    return filtered.reduce((acc, r) => acc + pickNum(r, def.amountKeys), 0);
  }, [filtered, def]);

  if (!def) {
    return (
      <View style={ms.root}>
        <Stack.Screen options={{ headerShown: false }} />
        <ModuleHeader title="Report" backFallback="/modules/reports" />
        <ModuleEmptyState icon="alert-circle-outline" title="Report not found" />
      </View>
    );
  }

  const periodSub =
    def.mode === 'month' ? `${MONTHS[month - 1]} ${year}` :
    def.mode === 'year' ? `Year ${year}` :
    def.mode === 'asof' ? `As of ${todayYmd()}` :
    def.mode === 'range' ? (PRESET_MAP[preset]?.label ?? 'Current FY') :
    'Live snapshot';

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title={def.title}
        subtitle={`${filtered.length} ${filtered.length === 1 ? 'row' : 'rows'}  ·  ${periodSub}`}
        backFallback="/modules/reports"
        badgeIcon={def.icon}
      />

      <View style={ms.pad}>
        {/* Period controls based on report mode */}
        {def.mode === 'range' && (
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
        )}

        {(def.mode === 'month' || def.mode === 'year') && (
          <View style={st.periodBar}>
            <Pressable
              onPress={() => {
                if (def.mode === 'year') setYear((y) => y - 1);
                else {
                  const d = new Date(year, month - 2, 1);
                  setMonth(d.getMonth() + 1);
                  setYear(d.getFullYear());
                }
              }}
              style={st.navBtn}
              hitSlop={8}
            >
              <Ionicons name="chevron-back" size={18} color={lux.ink} />
            </Pressable>
            <T style={st.periodTxt}>{def.mode === 'year' ? String(year) : `${MONTHS[month - 1]} ${year}`}</T>
            <Pressable
              onPress={() => {
                if (def.mode === 'year') setYear((y) => y + 1);
                else {
                  const d = new Date(year, month, 1);
                  setMonth(d.getMonth() + 1);
                  setYear(d.getFullYear());
                }
              }}
              style={st.navBtn}
              hitSlop={8}
            >
              <Ionicons name="chevron-forward" size={18} color={lux.ink} />
            </Pressable>
          </View>
        )}

        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder={`Search ${def.title.toLowerCase()}…`}
          accessibilityLabel={`Search ${def.title}`}
        />

        {!def.hideTotal && (
          <StatsRibbon
            items={[
              { key: 'rows', label: 'Rows', dot: '#B69350', value: String(filtered.length), sub: 'Records' },
              { key: 'total', label: 'Total', dot: lux.emerald, value: compactInr(totalAmount), sub: periodSub },
            ]}
            activeKey="total"
            loaded={!loading}
            onSelect={() => {}}
          />
        )}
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
            data={filtered}
            keyExtractor={(_, idx) => String(idx)}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            contentContainerStyle={[ms.listBody, filtered.length === 0 && { flexGrow: 1 }]}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon={def.icon} title="No records found" subtitle="Try another period or search term" />}
            renderItem={({ item }) => {
              const title = pickFirst(item, def.titleKeys) || def.title;
              const subParts = (def.subKeys ?? [])
                .map((k) => {
                  const v = item[k];
                  if (v === undefined || v === null || String(v).trim() === '') return '';
                  if (/date/i.test(k)) return fmtDate(String(v), dateFmt);
                  if (/count/i.test(k)) return `${v} txns`;
                  if (/qty/i.test(k)) return `Qty ${v}`;
                  if (/rate|pct/i.test(k)) return `${v}%`;
                  if (/taxamt|tax/i.test(k) && !isNaN(Number(v))) return `Tax ₹${fmtIndian(Number(v))}`;
                  return String(v);
                })
                .filter(Boolean);
              const amt = pickNum(item, def.amountKeys);
              const badge = pickFirst(item, def.badgeKeys);
              const tone = badge ? statusPillTone(badge) : null;

              return (
                <View style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: def.bg }]}>
                    <Ionicons name={def.icon as never} size={17} color={def.fg} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={st.title} numberOfLines={1}>{title}</T>
                    {subParts.length > 0 && <T style={st.sub} numberOfLines={1}>{subParts.join(' · ')}</T>}
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 3 }}>
                    <T style={st.amt} numberOfLines={1}>
                      {def.hideTotal ? String(amt) : `₹${fmtIndian(amt)}`}
                    </T>
                    {!!badge && tone && (
                      <View style={[st.pill, { backgroundColor: tone.bg }]}>
                        <T style={[st.pillTxt, { color: tone.fg }]}>{badge}</T>
                      </View>
                    )}
                  </View>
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
  chip: { paddingHorizontal: 13, paddingVertical: 7.5, borderRadius: 999, backgroundColor: lux.white, borderWidth: 1, borderColor: lux.line },
  chipOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  chipTxt: { fontFamily: font.semi, fontSize: 12, color: lux.inkSoft },
  chipTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  periodBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: lux.white, borderRadius: 15, padding: 6, marginTop: 12,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  navBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: lux.canvas, alignItems: 'center', justifyContent: 'center' },
  periodTxt: { fontFamily: font.bold, fontSize: 14.5, color: lux.ink },
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    backgroundColor: lux.white, borderRadius: 16, paddingVertical: 11, paddingHorizontal: 13,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconBox: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  title: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  sub: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  amt: { fontFamily: font.serif, fontSize: 18, color: lux.ink, flexShrink: 0 },
  pill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontFamily: font.bold, fontSize: 9.5 },
});
