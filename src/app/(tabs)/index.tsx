import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { T } from '@/lib/T';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';

import { getKpis, getPendingCounts, getRecentTransactions, getStats, type Kpis, type RecentTx } from '@/lib/api';
import { app, fmtMoney, fmtNum, greeting } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { Card, KpiTile, Pill, Reveal, Section, Skeleton, Tap } from '@/lib/ui';

const DOC_TONE: Record<string, { bg: string; fg: string }> = {
  Closed: { bg: app.greenTint, fg: app.green },
  Open: { bg: app.amberTint, fg: app.amber },
  Draft: { bg: app.surfaceSunken, fg: app.ink3 },
  Cancelled: { bg: app.redTint, fg: app.red },
  Returned: { bg: app.violetTint, fg: app.violet },
  credit_note: { bg: app.tealTint, fg: app.teal },
};

const TX_ICON: Record<string, { name: string; bg: string; fg: string }> = {
  Invoice: { name: 'receipt-outline', bg: app.coralTint, fg: app.coral },
  Sales: { name: 'receipt-outline', bg: app.coralTint, fg: app.coral },
  Purchase: { name: 'cart-outline', bg: app.violetTint, fg: app.violet },
  Payment: { name: 'wallet-outline', bg: app.greenTint, fg: app.green },
  Receipt: { name: 'wallet-outline', bg: app.greenTint, fg: app.green },
  Expense: { name: 'trending-down-outline', bg: app.redTint, fg: app.red },
};

export default function Dashboard() {
  const { session } = useAuth();
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [pending, setPending] = useState<Record<string, number> | null>(null);
  const [recent, setRecent] = useState<RecentTx[] | null>(null);
  const [stock, setStock] = useState<Record<string, number> | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setRefreshing(true);
    try {
      const [k, p, r, s] = await Promise.all([
        getKpis(session).catch(() => null),
        getPendingCounts(session).catch(() => ({})),
        getRecentTransactions(session).catch(() => []),
        getStats(session).catch(() => ({})),
      ]);
      if (k) setKpis(k);
      if (p) setPending(p);
      if (r) setRecent(r);
      if (s) setStock(s);
    } finally {
      setRefreshing(false);
    }
  }, [session]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const first = (session?.User.FullName || session?.User.UserName || 'there').split(' ')[0];
  const dateStr = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

  const m = kpis?.MonthlyComparison;
  const trend = m && m.last_month > 0 ? ((m.this_month - m.last_month) / m.last_month) * 100 : null;
  const bars = m ? barHeights(m.this_month, m.last_month) : null;
  const maxTx = Math.max(1, ...(recent ?? []).map(t => Math.abs(Number(t.NetAmount))));

  return (
    <View style={st.root}>
      <SafeAreaView edges={['top']} style={st.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={st.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={app.coral} colors={[app.coral]} />}
        >
          {/* Header */}
          <Reveal>
            <View style={st.head}>
              <View style={{ flex: 1 }}>
                <T style={st.hello}>{greeting()},</T>
                <T style={st.name} numberOfLines={1}>{first}.</T>
                <T style={st.date}>{dateStr}</T>
              </View>
              <Tap onPress={() => router.push('/me')} haptic={false} style={st.avatar}>
                <T style={st.avatarTxt}>{(first[0] || 'R').toUpperCase()}</T>
              </Tap>
            </View>
          </Reveal>

          {/* Hero — today's sales */}
          <Reveal delay={80} style={{ marginTop: app.sp5 }}>
            <Card style={st.hero}>
              <View style={st.heroTop}>
                <View>
                  <T style={st.heroLabel}>Today&apos;s sales</T>
                  {kpis ? (
                    <T style={st.heroValue}>₹{fmtMoney(kpis.TodaySales.total)}</T>
                  ) : (
                    <Skeleton w={180} h={42} style={{ marginTop: 6 }} />
                  )}
                </View>
                {kpis && (
                  <Pill text={`${kpis.TodaySales.count} ${(kpis.TodaySales.count === 1) ? 'bill' : 'bills'}`} tone={{ bg: app.coralTint, fg: app.coralDeep }} />
                )}
              </View>

              {/* month vs last month bars */}
              <View style={st.barsRow}>
                {bars ? (
                  <>
                    <Bar label="This month" value={`₹${fmtMoney(m!.this_month)}`} h={bars[0]} color={app.coral} />
                    <Bar label="Last month" value={`₹${fmtMoney(m!.last_month)}`} h={bars[1]} color={app.surfaceSunken} dark />
                  </>
                ) : (
                  <Skeleton w="100%" h={72} r={14} />
                )}
                {trend !== null && (
                  <View style={[st.trend, { backgroundColor: trend >= 0 ? app.greenTint : app.redTint }]}>
                    <Ionicons name={trend >= 0 ? 'trending-up' : 'trending-down'} size={13} color={trend >= 0 ? app.green : app.red} />
                    <T style={[st.trendTxt, { color: trend >= 0 ? app.green : app.red }]}>
                      {Math.abs(trend).toFixed(0)}%
                    </T>
                  </View>
                )}
              </View>
            </Card>
          </Reveal>

          {/* KPI grid */}
          <Section title="Business pulse" />
          <View style={st.grid}>
            <KpiTile
              index={0} label="Today purchases" icon="cart-outline"
              accent={{ bg: app.violetTint, fg: app.violet }}
              value={kpis ? `₹${fmtMoney(kpis.TodayPurchases.total)}` : '—'}
              sub={kpis ? `${kpis.TodayPurchases.count} entries` : undefined}
            />
            <KpiTile
              index={1} label="To collect" icon="arrow-down-circle-outline"
              accent={{ bg: app.greenTint, fg: app.green }}
              value={kpis ? `₹${fmtMoney(Number(kpis.TotalReceivable.total ?? 0))}` : '—'}
              sub="receivable"
            />
            <KpiTile
              index={2} label="To pay" icon="arrow-up-circle-outline"
              accent={{ bg: app.amberTint, fg: app.amber }}
              value={kpis ? `₹${fmtMoney(Number(kpis.TotalPayable.total ?? 0))}` : '—'}
              sub="payable"
            />
            <KpiTile
              index={3} label="Low stock" icon="alert-circle-outline"
              accent={{ bg: app.redTint, fg: app.red }}
              value={stock ? fmtNum(stock.lowStockCount ?? 0) : '—'}
              sub="items to reorder"
            />
          </View>

          {/* Quick actions — compact one-line cards (icon + label inline, never wraps) */}
          <Section title="Quick actions" />
          <Reveal delay={100}>
            <View style={st.actions}>
              <QuickAction icon="cube-outline" label="Stock" tint={app.coralTint} fg={app.coralDeep} onPress={() => router.push('/stock')} />
              <QuickAction icon="swap-vertical-outline" label="Movements" tint={app.violetTint} fg={app.violet} onPress={() => router.push('/moves')} />
              <QuickAction icon="search-outline" label="Find item" tint={app.tealTint} fg={app.teal} onPress={() => router.push('/stock')} />
            </View>
          </Reveal>

          {/* Recent transactions */}
          <Section title="Jump back in" action="View all" onAction={() => router.push('/moves')} />
          <Reveal delay={120}>
            <Card style={st.recentCard}>
              {!recent && !refreshing && Array.from({ length: 4 }).map((_, i) => (
                <View key={i} style={st.recentSkeleton}>
                  <Skeleton w={38} h={38} r={12} />
                  <View style={{ flex: 1, gap: 6 }}>
                    <Skeleton w="55%" h={13} />
                    <Skeleton w="35%" h={11} />
                  </View>
                  <Skeleton w={64} h={15} />
                </View>
              ))}
              {(recent ?? []).slice(0, 6).map((t, i) => {
                const meta = TX_ICON[t.TransType] ?? { name: 'document-text-outline', bg: app.surfaceSunken, fg: app.ink3 };
                const tone = DOC_TONE[t.DocStatus] ?? DOC_TONE.Draft;
                return (
                  <Pressable key={`${t.UniqueNumber}-${i}`} onPress={() => router.push('/moves')}>
                    <View style={[st.tx, i > 0 && st.txDivided]}>
                      <View style={[st.txIcon, { backgroundColor: meta.bg }]}>
                        <Ionicons name={meta.name as never} size={18} color={meta.fg} />
                      </View>
                      <View style={st.txMain}>
                        <T style={st.txParty} numberOfLines={1}>{t.Name || t.TransType}</T>
                        <T style={st.txMeta}>{t.UniqueNumber} · {String(t.TransDate ?? '').slice(0, 10)}</T>
                      </View>
                      <View style={st.txRight}>
                        <T style={st.txAmt}>₹{fmtMoney(Number(t.NetAmount))}</T>
                        <Pill text={String(t.DocStatus)} tone={tone} />
                      </View>
                    </View>
                  </Pressable>
                );
              })}
              {recent && recent.length === 0 && <T style={st.empty}>No transactions yet this year.</T>}
            </Card>
          </Reveal>

          <T style={st.footer}>R2K Enterprises · {session?.Org.OrgName}</T>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/* two proportional bars for this vs last month */
function barHeights(a: number, b: number): [number, number] {
  const max = Math.max(1, a, b);
  return [Math.max(0.14, a / max), Math.max(0.14, b / max)];
}

function Bar({ label, value, h, color, dark }: { label: string; value: string; h: number; color: string; dark?: boolean }) {
  return (
    <View style={st.barCol}>
      <View style={st.barTrack}>
        <View style={[st.barFill, { height: `${Math.round(h * 100)}%`, backgroundColor: color }]} />
      </View>
      <T style={st.barVal}>{value}</T>
      <T style={st.barLbl}>{label}</T>
    </View>
  );
}

function QuickAction({ icon, label, tint, fg, onPress }: { icon: string; label: string; tint: string; fg: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} style={st.qaWrap} label={label}>
      <View style={st.qa}>
        <View style={[st.qaIcon, { backgroundColor: tint }]}>
          <Ionicons name={icon as never} size={18} color={fg} />
        </View>
        <T style={st.qaLbl} numberOfLines={1}>{label}</T>
      </View>
    </Tap>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: app.canvas },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: app.sp4, paddingTop: app.sp3, paddingBottom: 120 },

  head: { flexDirection: 'row', alignItems: 'center' },
  hello: { fontSize: 14, color: app.ink3, fontFamily: app.med },
  name: { fontSize: 27, fontFamily: app.serif, color: app.ink, letterSpacing: -0.4, marginTop: 1 },
  date: { fontSize: 12.5, color: app.ink4, fontFamily: app.med, marginTop: 3 },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: app.ink, alignItems: 'center', justifyContent: 'center', ...app.card },
  avatarTxt: { color: '#fff', fontSize: 18, fontFamily: app.serif },

  hero: { padding: app.sp5 },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  heroLabel: { fontSize: 12.5, letterSpacing: 0.8, textTransform: 'uppercase', color: app.ink3, fontFamily: app.semi },
  heroValue: { fontSize: 42, fontFamily: app.serif, color: app.ink, letterSpacing: -1, marginTop: 4 },

  barsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: app.sp3, marginTop: app.sp5 },
  barCol: { flex: 1 },
  barTrack: { height: 64, justifyContent: 'flex-end', borderRadius: 8, overflow: 'hidden' },
  barFill: { borderRadius: 8 },
  barVal: { fontSize: 12, color: app.ink2, fontFamily: app.semi, marginTop: 6 },
  barLbl: { fontSize: 11, color: app.ink4, fontFamily: app.med, marginTop: 1 },
  trend: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10, marginBottom: 2 },
  trendTxt: { fontSize: 12, fontFamily: app.bold },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: app.sp3 },
  actions: { flexDirection: 'row', gap: app.sp3 },
  qaWrap: { flex: 1, minWidth: 0 },
  qa: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp2,
    backgroundColor: app.surface, borderRadius: app.rLg, borderWidth: 1, borderColor: app.hair,
    paddingHorizontal: app.sp3, paddingVertical: app.sp3, ...app.card,
  },
  qaIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  qaLbl: { fontSize: 12.5, color: app.ink2, fontFamily: app.bold, flexShrink: 1 },

  recentCard: { padding: app.sp2 },
  recentSkeleton: { flexDirection: 'row', alignItems: 'center', gap: app.sp3, padding: app.sp3 },
  tx: { flexDirection: 'row', alignItems: 'center', gap: app.sp3, padding: app.sp3 },
  txDivided: { borderTopWidth: 1, borderTopColor: app.hair },
  txIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  txMain: { flex: 1, minWidth: 0 },
  txParty: { fontSize: 14, color: app.ink, fontFamily: app.bold },
  txMeta: { fontSize: 11.5, color: app.ink4, fontFamily: app.med, marginTop: 2 },
  txRight: { alignItems: 'flex-end', gap: 4 },
  txAmt: { fontSize: 14.5, color: app.ink, fontFamily: app.bold },
  empty: { textAlign: 'center', color: app.ink4, padding: app.sp6, fontFamily: app.med },
  footer: { textAlign: 'center', color: app.ink4, fontSize: 11.5, marginTop: app.sp6, fontFamily: app.med },
});
