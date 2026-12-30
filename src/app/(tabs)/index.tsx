import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useState } from 'react';
import { Platform, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getKpis, getPendingCounts, getRecentTransactions, getStats, type Kpis, type RecentTx } from '@/lib/api';
import { fmtMoney, fmtNum, font, greeting, lux as baseLux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { T } from '@/lib/T';
import { Pill, Reveal, Skeleton, Tap } from '@/lib/ui';

/* Inherit shared quiet-luxury tokens from appTheme.ts */
const lux = {
  ...baseLux,
  ink: baseLux.inkDark,
  line: baseLux.lineWarm,
};

const cardShadow = luxShadow;

const heroShadow = Platform.select({
  default: {
    shadowColor: '#0E2019',
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 8,
  },
  android: { elevation: 8 },
}) as object;

const DOC_TONE: Record<string, { bg: string; fg: string }> = {
  Closed: { bg: lux.greenTint, fg: lux.green },
  Open: { bg: lux.amberTint, fg: lux.amber },
  Draft: { bg: lux.surfaceSoft, fg: lux.inkMuted },
  Cancelled: { bg: lux.redTint, fg: lux.red },
  Returned: { bg: lux.slateTint, fg: lux.slate },
  credit_note: { bg: lux.tealTint, fg: lux.teal },
};

const TX_ICON: Record<string, { name: string; bg: string; fg: string }> = {
  Invoice: { name: 'receipt-outline', bg: lux.emeraldTint, fg: lux.emerald },
  Sales: { name: 'receipt-outline', bg: lux.emeraldTint, fg: lux.emerald },
  Purchase: { name: 'cart-outline', bg: lux.slateTint, fg: lux.slate },
  Payment: { name: 'wallet-outline', bg: lux.greenTint, fg: lux.green },
  Receipt: { name: 'wallet-outline', bg: lux.greenTint, fg: lux.green },
  Expense: { name: 'trending-down-outline', bg: lux.redTint, fg: lux.red },
};

export default function Dashboard() {
  const { session } = useAuth();
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [, setPending] = useState<Record<string, number> | null>(null);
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

  return (
    <View style={st.root}>
      <StatusBar style="dark" />
      <SafeAreaView edges={['top']} style={st.safe}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={st.scroll}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={lux.emerald}
              colors={[lux.emerald]}
            />
          }
        >
          {/* Editorial Header */}
          <Reveal>
            <View style={st.head}>
              <View style={st.headLeft}>
                <T style={st.hello}>{greeting()},</T>
                <T style={st.name} numberOfLines={1}>{first}.</T>
                <View style={st.metaRow}>
                  <View style={st.metaDot} />
                  <T style={st.date} numberOfLines={1}>
                    {dateStr}{session?.Org.OrgName ? `  ·  ${session.Org.OrgName}` : ''}
                  </T>
                </View>
              </View>
              <Tap onPress={() => router.push('/me')} haptic={false} style={st.avatar} label="Open account">
                <T style={st.avatarTxt}>{(first[0] || 'R').toUpperCase()}</T>
              </Tap>
            </View>
          </Reveal>

          {/* Hero Card — Deep Forest Emerald Today's Sales */}
          <Reveal delay={70} style={st.heroWrap}>
            <LinearGradient
              colors={[lux.heroTop, lux.heroMid, lux.heroBot]}
              locations={[0, 0.55, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={st.hero}
            >
              <View style={st.heroGlow} pointerEvents="none" />

              <View style={st.heroTop}>
                <View style={st.heroTitleCol}>
                  <T style={st.heroLabel}>Today&apos;s sales</T>
                  {kpis ? (
                    <T style={st.heroValue}>₹{fmtMoney(kpis.TodaySales.total)}</T>
                  ) : (
                    <Skeleton w={170} h={42} r={10} style={st.heroSkeleton} />
                  )}
                </View>
                {kpis && (
                  <View style={st.heroBillPill}>
                    <T style={st.heroBillTxt}>
                      {`${kpis.TodaySales.count} ${kpis.TodaySales.count === 1 ? 'bill' : 'bills'}`}
                    </T>
                  </View>
                )}
              </View>

              <View style={st.heroDivider} />

              {/* Month vs last month comparison bars */}
              <View style={st.barsRow}>
                {bars ? (
                  <>
                    <Bar
                      label="This month"
                      value={`₹${fmtMoney(m!.this_month)}`}
                      h={bars[0]}
                      color={lux.emeraldBright}
                    />
                    <Bar
                      label="Last month"
                      value={`₹${fmtMoney(m!.last_month)}`}
                      h={bars[1]}
                      color="rgba(255, 255, 255, 0.22)"
                      muted
                    />
                  </>
                ) : (
                  <Skeleton w="100%" h={64} r={12} style={st.heroSkeleton} />
                )}
                {trend !== null && (
                  <View style={[st.trend, trend >= 0 ? st.trendUp : st.trendDown]}>
                    <Ionicons
                      name={trend >= 0 ? 'trending-up' : 'trending-down'}
                      size={13}
                      color={trend >= 0 ? lux.emeraldBright : '#FDA4AF'}
                    />
                    <T style={[st.trendTxt, { color: trend >= 0 ? lux.emeraldBright : '#FDA4AF' }]}>
                      {Math.abs(trend).toFixed(0)}%
                    </T>
                  </View>
                )}
              </View>
            </LinearGradient>
          </Reveal>

          {/* Business Pulse 2x2 KPI Grid */}
          <LuxSection title="Business pulse" />
          <View style={st.grid}>
            <LuxKpiCard
              label="Today purchases"
              icon="cart-outline"
              tint={lux.slateTint}
              fg={lux.slate}
              value={kpis ? `₹${fmtMoney(kpis.TodayPurchases.total)}` : '—'}
              sub={kpis ? `${kpis.TodayPurchases.count} entries` : undefined}
            />
            <LuxKpiCard
              label="To collect"
              icon="arrow-down-circle-outline"
              tint={lux.emeraldTint}
              fg={lux.emerald}
              value={kpis ? `₹${fmtMoney(Number(kpis.TotalReceivable.total ?? 0))}` : '—'}
              sub="receivable"
            />
            <LuxKpiCard
              label="To pay"
              icon="arrow-up-circle-outline"
              tint={lux.amberTint}
              fg={lux.amber}
              value={kpis ? `₹${fmtMoney(Number(kpis.TotalPayable.total ?? 0))}` : '—'}
              sub="payable"
            />
            <LuxKpiCard
              label="Low stock"
              icon="alert-circle-outline"
              tint={lux.redTint}
              fg={lux.red}
              value={stock ? fmtNum(stock.lowStockCount ?? 0) : '—'}
              sub="items to reorder"
            />
          </View>

          {/* Quick Actions */}
          <LuxSection title="Quick actions" />
          <Reveal delay={90}>
            <View style={st.actions}>
              <QuickAction
                icon="pricetag-outline"
                label="Products"
                tint={lux.emeraldTint}
                fg={lux.emerald}
                onPress={() => router.push('/modules/products' as any)}
              />
              <QuickAction
                icon="swap-vertical-outline"
                label="Movements"
                tint={lux.slateTint}
                fg={lux.slate}
                onPress={() => router.push('/moves')}
              />
              <QuickAction
                icon="search-outline"
                label="Find item"
                tint={lux.tealTint}
                fg={lux.teal}
                onPress={() => router.push('/modules/products' as any)}
              />
            </View>
          </Reveal>

          {/* Recent Transactions */}
          <LuxSection title="Jump back in" action="View all" onAction={() => router.push('/moves')} />
          <Reveal delay={110}>
            <View style={st.recentCard}>
              {!recent && !refreshing && Array.from({ length: 4 }).map((_, i) => (
                <View key={i} style={[st.recentSkeleton, i > 0 && st.txDivided]}>
                  <Skeleton w={38} h={38} r={12} />
                  <View style={st.skelCol}>
                    <Skeleton w="55%" h={13} />
                    <Skeleton w="35%" h={11} />
                  </View>
                  <Skeleton w={64} h={15} />
                </View>
              ))}
              {(recent ?? []).slice(0, 6).map((t, i) => {
                const meta = TX_ICON[t.TransType] ?? { name: 'document-text-outline', bg: lux.surfaceSoft, fg: lux.inkMuted };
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
              {recent && recent.length === 0 && (
                <T style={st.empty}>No transactions yet this year.</T>
              )}
            </View>
          </Reveal>

          <T style={st.footer}>Rishika 2K Enterprises · {session?.Org.OrgName || 'R2K ERP'}</T>
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

/* ── Local Luxury Components ── */

function LuxSection({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={st.secRow}>
      <T style={st.secTitle}>{title}</T>
      {action && onAction && (
        <Pressable onPress={onAction} hitSlop={8} style={st.secActionBtn} accessibilityRole="button">
          <T style={st.secAction}>{action}</T>
          <Ionicons name="chevron-forward" size={13} color={lux.emerald} />
        </Pressable>
      )}
    </View>
  );
}

function LuxKpiCard({
  label, icon, tint, fg, value, sub,
}: {
  label: string;
  icon: string;
  tint: string;
  fg: string;
  value: string;
  sub?: string;
}) {
  return (
    <View style={st.kpiCard}>
      <View style={st.kpiTop}>
        <View style={[st.kpiIcon, { backgroundColor: tint }]}>
          <Ionicons name={icon as never} size={17} color={fg} />
        </View>
        <T style={st.kpiLabel} numberOfLines={1}>{label}</T>
      </View>
      <T style={st.kpiValue} numberOfLines={1}>{value}</T>
      {sub ? <T style={st.kpiSub} numberOfLines={1}>{sub}</T> : null}
    </View>
  );
}

/* Two proportional bars for this vs last month */
function barHeights(a: number, b: number): [number, number] {
  const max = Math.max(1, a, b);
  return [Math.max(0.16, a / max), Math.max(0.16, b / max)];
}

function Bar({ label, value, h, color, muted }: { label: string; value: string; h: number; color: string; muted?: boolean }) {
  return (
    <View style={st.barCol}>
      <View style={st.barTrack}>
        <View style={[st.barFill, { height: `${Math.round(h * 100)}%`, backgroundColor: color }]} />
      </View>
      <T style={[st.barVal, muted && st.barValMuted]}>{value}</T>
      <T style={st.barLbl}>{label}</T>
    </View>
  );
}

function QuickAction({ icon, label, tint, fg, onPress }: { icon: string; label: string; tint: string; fg: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} style={st.qaWrap} label={label}>
      <View style={st.qa}>
        <View style={[st.qaIcon, { backgroundColor: tint }]}>
          <Ionicons name={icon as never} size={17} color={fg} />
        </View>
        <T style={st.qaLbl} numberOfLines={1}>{label}</T>
      </View>
    </Tap>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: lux.canvas },
  safe: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: 118 },

  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  headLeft: { flex: 1, minWidth: 0 },
  hello: { fontFamily: font.med, fontSize: 13.5, color: lux.goldText, letterSpacing: 0.2 },
  name: { fontFamily: font.serif, fontSize: 30, lineHeight: 34, color: lux.ink, letterSpacing: -0.5, marginTop: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  metaDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: lux.emerald },
  date: { fontFamily: font.med, fontSize: 12, color: lux.inkMuted },

  avatar: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: lux.emerald,
    borderWidth: 1,
    borderColor: lux.gold,
    alignItems: 'center',
    justifyContent: 'center',
    ...cardShadow,
  },
  avatarTxt: { color: '#FFFFFF', fontSize: 20, fontFamily: font.serif },

  heroWrap: { marginTop: 20 },
  hero: {
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: lux.heroBorder,
    overflow: 'hidden',
    ...heroShadow,
  },
  heroGlow: {
    position: 'absolute',
    top: -48,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(16, 130, 82, 0.20)',
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  heroTitleCol: { flex: 1, minWidth: 0 },
  heroLabel: { fontFamily: font.semi, fontSize: 11, letterSpacing: 1.0, textTransform: 'uppercase', color: lux.gold },
  heroValue: { fontFamily: font.serif, fontSize: 42, lineHeight: 46, color: '#FFFFFF', letterSpacing: -1, marginTop: 5 },
  heroSkeleton: { marginTop: 6, opacity: 0.22 },
  heroBillPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.16)',
  },
  heroBillTxt: { fontFamily: font.semi, fontSize: 11.5, color: 'rgba(255, 255, 255, 0.90)' },

  heroDivider: { height: 1, backgroundColor: 'rgba(255, 255, 255, 0.09)', marginVertical: 18 },

  barsRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  barCol: { flex: 1 },
  barTrack: { height: 54, justifyContent: 'flex-end', borderRadius: 7, overflow: 'hidden', backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  barFill: { borderRadius: 7 },
  barVal: { fontFamily: font.bold, fontSize: 12.5, color: '#FFFFFF', marginTop: 7 },
  barValMuted: { color: 'rgba(255, 255, 255, 0.72)' },
  barLbl: { fontFamily: font.med, fontSize: 10.5, color: 'rgba(255, 255, 255, 0.56)', marginTop: 1 },
  trend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    marginBottom: 2,
    borderWidth: 1,
  },
  trendUp: { backgroundColor: 'rgba(52, 211, 153, 0.14)', borderColor: 'rgba(52, 211, 153, 0.25)' },
  trendDown: { backgroundColor: 'rgba(253, 164, 175, 0.14)', borderColor: 'rgba(253, 164, 175, 0.25)' },
  trendTxt: { fontFamily: font.bold, fontSize: 12 },

  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 11 },
  secTitle: { fontFamily: font.bold, fontSize: 15.5, color: lux.ink, letterSpacing: -0.2 },
  secActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  secAction: { fontFamily: font.semi, fontSize: 12.5, color: lux.emerald },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 11 },
  kpiCard: {
    width: '48.2%',
    flexGrow: 1,
    backgroundColor: lux.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: lux.line,
    padding: 14,
    ...cardShadow,
  },
  kpiTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  kpiIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  kpiLabel: { flex: 1, fontFamily: font.semi, fontSize: 11.5, color: lux.inkSoft },
  kpiValue: { fontFamily: font.serif, fontSize: 27, lineHeight: 31, color: lux.ink, letterSpacing: -0.4 },
  kpiSub: { fontFamily: font.med, fontSize: 11, color: lux.inkMuted, marginTop: 3 },

  actions: { flexDirection: 'row', gap: 9 },
  qaWrap: { flex: 1, minWidth: 0 },
  qa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: lux.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: lux.line,
    paddingHorizontal: 10,
    paddingVertical: 11,
    ...cardShadow,
  },
  qaIcon: { width: 31, height: 31, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  qaLbl: { fontFamily: font.semi, fontSize: 12, color: lux.ink, flexShrink: 1 },

  recentCard: {
    backgroundColor: lux.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: lux.line,
    paddingHorizontal: 6,
    paddingVertical: 4,
    ...cardShadow,
  },
  recentSkeleton: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  skelCol: { flex: 1, gap: 6 },
  tx: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingHorizontal: 10, paddingVertical: 12 },
  txDivided: { borderTopWidth: 1, borderTopColor: lux.line },
  txIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  txMain: { flex: 1, minWidth: 0 },
  txParty: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  txMeta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted, marginTop: 2 },
  txRight: { alignItems: 'flex-end', gap: 5 },
  txAmt: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  empty: { textAlign: 'center', color: lux.inkMuted, padding: 24, fontFamily: font.med },

  footer: { textAlign: 'center', color: lux.inkFaint, fontSize: 11.5, marginTop: 24, fontFamily: font.med },
});
