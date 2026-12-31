import * as Haptics from 'expo-haptics';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Animated, Easing, StyleSheet,
} from 'react-native';

import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleHeader } from '@/lib/ModuleUI';
import { REPORT_BY_SLUG, REPORT_CATALOG, TOP_8_REPORT_SLUGS } from '@/lib/reportCatalog';
import { T } from '@/lib/T';
import { canViewModule } from '@/lib/useModuleAccess';
import { Ionicons, Pressable, ScrollView, TextInput, View } from '@/lib/ThemeUI';

const cardShadow = luxShadow;

type HubItem = {
  key: string;
  label: string;
  icon: string;
  bg: string;
  fg: string;
  route?: string;
};

type HubSection = {
  key: string;
  title: string;
  badge?: string;
  items: HubItem[];
};

const SECTIONS: HubSection[] = [
  {
    key: 'create',
    title: 'Quick Create',
    items: [
      { key: 'new-invoice', label: 'New Invoice', icon: 'add-circle-outline', bg: lux.sageTint, fg: lux.emerald, route: '/modules/invoices/new' },
      { key: 'new-quote', label: 'Quotation', icon: 'document-text-outline', bg: lux.amberTint, fg: lux.amber, route: '/modules/quotations/new' },
      { key: 'new-purchase', label: 'Purchase', icon: 'cart-outline', bg: lux.slateTint, fg: lux.slate, route: '/modules/purchase/new' },
      { key: 'new-expense', label: 'Expense', icon: 'wallet-outline', bg: lux.redTint, fg: lux.red, route: '/modules/expenses/new' },
    ],
  },
  {
    key: 'transactions',
    title: 'Transactions',
    items: [
      { key: 'invoices', label: 'Invoices', icon: 'receipt-outline', bg: lux.sageTint, fg: lux.emerald, route: '/modules/invoices' },
      { key: 'purchase', label: 'Purchase', icon: 'cart-outline', bg: lux.violetTint, fg: lux.violet, route: '/modules/purchase' },
      { key: 'dc', label: 'Delivery\nChallan', icon: 'car-outline', bg: lux.tealTint, fg: lux.teal, route: '/modules/delivery-challan' },
      { key: 'sales-return', label: 'Sales\nReturn', icon: 'return-down-back-outline', bg: lux.sageTint, fg: lux.emeraldDeep, route: '/modules/sales-return' },
      { key: 'expenses', label: 'Expenses', icon: 'trending-down-outline', bg: lux.redTint, fg: lux.red, route: '/modules/expenses' },
      { key: 'quotations', label: 'Quotations', icon: 'clipboard-outline', bg: lux.amberTint, fg: lux.amber, route: '/modules/quotations' },
      { key: 'sales-orders', label: 'Sales\nOrders', icon: 'bag-check-outline', bg: lux.slateTint, fg: lux.slate, route: '/modules/sales-orders' },
      { key: 'purchase-orders', label: 'Purchase\nOrders', icon: 'basket-outline', bg: lux.violetTint, fg: lux.violet, route: '/modules/purchase-orders' },
      { key: 'proforma', label: 'Proforma', icon: 'reader-outline', bg: lux.tealTint, fg: lux.teal, route: '/modules/proforma' },
      { key: 'purchase-return', label: 'Purchase\nReturn', icon: 'return-up-back-outline', bg: lux.redTint, fg: lux.red, route: '/modules/purchase-return' },
      { key: 'payments', label: 'Payments', icon: 'card-outline', bg: lux.sageTint, fg: lux.emerald, route: '/modules/payments' },
      { key: 'indirect-income', label: 'Other\nIncome', icon: 'cash-outline', bg: lux.amberTint, fg: lux.amber, route: '/modules/indirect-income' },
    ],
  },
  {
    key: 'masters',
    title: 'Masters & Inventory',
    items: [
      { key: 'products', label: 'Products', icon: 'pricetag-outline', bg: lux.amberTint, fg: lux.amber, route: '/modules/products' },
      { key: 'moves', label: 'Stock\nMoves', icon: 'swap-vertical-outline', bg: lux.slateTint, fg: lux.slate, route: '/moves' },
      { key: 'customers', label: 'Customers', icon: 'people-outline', bg: lux.tealTint, fg: lux.teal, route: '/modules/customers' },
      { key: 'vendors', label: 'Vendors', icon: 'storefront-outline', bg: lux.violetTint, fg: lux.violet, route: '/modules/vendors' },
      { key: 'pricelists', label: 'Price Lists', icon: 'pricetags-outline', bg: lux.sageTint, fg: lux.emeraldDeep, route: '/modules/pricelists' },
    ],
  },
  {
    key: 'accounting',
    title: 'Accounting',
    items: [
      { key: 'coa', label: 'Chart of\nAccts', icon: 'list-outline', bg: lux.sageTint, fg: lux.emeraldDeep, route: '/modules/accounting/coa' },
      { key: 'journals', label: 'Journals', icon: 'swap-horizontal-outline', bg: lux.slateTint, fg: lux.slate, route: '/modules/accounting/journals' },
      { key: 'acc-tb', label: 'Trial\nBalance', icon: 'git-compare-outline', bg: lux.tealTint, fg: lux.teal, route: '/modules/reports/trial-balance' },
      { key: 'acc-bs', label: 'Balance\nSheet', icon: 'scale-outline', bg: lux.violetTint, fg: lux.violet, route: '/modules/reports/balance-sheet' },
      { key: 'acc-pnl', label: 'Profit &\nLoss', icon: 'analytics-outline', bg: lux.sageTint, fg: lux.emerald, route: '/modules/reports/pnl' },
      { key: 'acc-cb', label: 'Cash &\nBank', icon: 'business-outline', bg: lux.amberTint, fg: lux.amber, route: '/modules/reports/cashbank' },
      { key: 'acc-ar', label: 'Cust.\nDue', icon: 'arrow-down-circle-outline', bg: lux.tealTint, fg: lux.teal, route: '/modules/reports/customer-outstanding' },
      { key: 'acc-ap', label: 'Vendor\nDue', icon: 'arrow-up-circle-outline', bg: lux.redTint, fg: lux.red, route: '/modules/reports/supplier-outstanding' },
    ],
  },
  {
    key: 'reports',
    title: 'Reports',
    items: TOP_8_REPORT_SLUGS.map((slug) => {
      const r = REPORT_BY_SLUG[slug];
      return {
        key: r.slug,
        label: r.shortTitle,
        icon: r.icon,
        bg: r.bg,
        fg: r.fg,
        route: r.route ?? `/modules/reports/${r.slug}`,
      };
    }),
  },
  {
    key: 'tools',
    title: 'Operations & Tools',
    items: [
      { key: 'packing-lists', label: 'Packing\nLists', icon: 'cube-outline', bg: lux.tealTint, fg: lux.teal, route: '/modules/packing-lists' },
      { key: 'cost-centers', label: 'Cost\nCenters', icon: 'pie-chart-outline', bg: lux.amberTint, fg: lux.amber, route: '/modules/cost-centers' },
      { key: 'todos', label: 'Tasks &\nTodos', icon: 'checkbox-outline', bg: lux.sageTint, fg: lux.emerald, route: '/modules/todos' },
      { key: 'notifications', label: 'Alerts', icon: 'notifications-outline', bg: lux.redTint, fg: lux.red, route: '/modules/notifications' },
    ],
  },
];

/* Map hub tile key -> CI3 ControllerName/UrlPath hints checked against session.RoleSubMenus */
const HUB_PERM_KEYS: Record<string, string[]> = {
  'new-invoice': ['invoices', 'sales'],
  'new-quote': ['quotations', 'quotes'],
  'new-purchase': ['purchase'],
  'new-expense': ['expenses'],
  invoices: ['invoices', 'sales'],
  purchase: ['purchase'],
  dc: ['deliverychallan', 'challan'],
  'sales-return': ['salesreturn'],
  expenses: ['expenses'],
  quotations: ['quotations', 'quotes'],
  'sales-orders': ['salesorders', 'salesorder'],
  'purchase-orders': ['purchaseorders', 'purchaseorder'],
  proforma: ['proforma'],
  'purchase-return': ['purchasereturn'],
  payments: ['payments'],
  'indirect-income': ['indirectincome', 'otherincome'],
  products: ['products', 'inventory'],
  moves: ['stockmovements', 'inventory', 'products', 'moves'],
  customers: ['customers'],
  vendors: ['vendors'],
  pricelists: ['pricelists', 'purchasepricelist'],
  coa: ['chartofaccounts', 'accounting', 'coa'],
  journals: ['journals', 'accounting'],
  'acc-tb': ['reports', 'trialbalance', 'accounting'],
  'acc-bs': ['reports', 'balancesheet', 'accounting'],
  'acc-pnl': ['reports', 'profitloss', 'pnl', 'accounting'],
  'acc-cb': ['reports', 'cashbank', 'accounting'],
  'acc-ar': ['reports', 'outstanding', 'customers'],
  'acc-ap': ['reports', 'outstanding', 'vendors'],
};

export default function Hub() {
  const { session } = useAuth();
  const [query, setQuery] = useState('');
  const secAnims = useRef(SECTIONS.map(() => new Animated.Value(1))).current;

  useFocusEffect(
    useCallback(() => {
      secAnims.forEach((v) => v.setValue(0));
      Animated.stagger(
        48,
        secAnims.map((val) =>
          Animated.timing(val, {
            toValue: 1,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ),
      ).start();
    }, [secAnims]),
  );

  const allowedSections = useMemo(() => {
    return SECTIONS
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((it) => {
          if (sec.key === 'reports') return canViewModule(session, ['reports', it.key]);
          const keys = HUB_PERM_KEYS[it.key];
          return keys ? canViewModule(session, keys) : true;
        }),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [session]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allowedSections;
    return allowedSections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter((it) => it.label.replace(/\n/g, ' ').toLowerCase().includes(q)),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [query, allowedSections]);

  const liveCount = useMemo(
    () => allowedSections.reduce((acc, s) => acc + s.items.filter((i) => !!i.route).length, 0),
    [allowedSections],
  );

  const onPressItem = (item: HubItem) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (item.route) {
      router.push(item.route as any);
      return;
    }
    const cleanName = item.label.replace(/\n/g, ' ');
    Alert.alert(cleanName, `${cleanName} is coming soon in the mobile app. You can access it anytime on the web ERP.`);
  };

  return (
    <View style={st.root}>
      <ModuleHeader
        title="Menus"
        subtitle={`${liveCount} active modules  ·  Max 2 taps`}
        showBack={false}
        badgeIcon="business-outline"
        onBadgePress={() => router.navigate('/me' as any)}
        badgeAccessibilityLabel="Open Organisation & Account"
      />

      {/* Search bar */}
      <View style={st.searchWrap}>
        <View style={st.search}>
          <Ionicons name="search-outline" size={17} color={lux.inkMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Find any module (invoices, stocks, customers…)"
            placeholderTextColor={lux.inkFaint}
            style={st.searchInput}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {!!query && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={17} color={lux.inkFaint} />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={st.scroll}
      >
        {filteredSections.map((sec, secIdx) => {
          const animIdx = Math.min(secIdx, secAnims.length - 1);
          const anim = secAnims[animIdx];
          const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });
          const secScale = anim.interpolate({ inputRange: [0, 1], outputRange: [0.975, 1] });
          return (
          <Animated.View
            key={sec.key}
            style={[
              st.sectionWrap,
              {
                opacity: anim,
                transform: [{ translateY }, { scale: secScale }],
              },
            ]}
          >
            <View style={st.secHead}>
              <T style={st.secTitle}>{sec.title}</T>
              {sec.key === 'create' && (
                <T style={st.secHint}>1-tap create</T>
              )}
            </View>

            <View style={st.gridCard}>
              <View style={st.grid}>
                {sec.items.map((item) => {
                  const isReady = !!item.route;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => onPressItem(item)}
                      style={({ pressed }) => [st.tile, pressed && { opacity: 0.78, transform: [{ scale: 0.96 }] }]}
                      accessibilityRole="button"
                      accessibilityLabel={item.label.replace(/\n/g, ' ')}
                    >
                      <View style={[st.iconBox, { backgroundColor: isReady ? item.bg : '#F3F4F2' }]}>
                        <Ionicons
                          name={item.icon as never}
                          size={22}
                          color={isReady ? item.fg : '#8C9791'}
                        />
                      </View>
                      <T
                        style={[st.tileLabel, !isReady && st.tileLabelMuted]}
                        numberOfLines={2}
                      >
                        {item.label}
                      </T>
                    </Pressable>
                  );
                })}
              </View>
              {sec.key === 'reports' && !query.trim() && (
                <View style={st.viewAllRow}>
                  <Pressable
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push('/modules/reports' as any);
                    }}
                    style={({ pressed }) => [st.viewAllBtn, pressed && { opacity: 0.72 }]}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="View all reports"
                  >
                    <T style={st.viewAllTxt}>{`View all (${REPORT_CATALOG.length})`}</T>
                    <Ionicons name="chevron-forward" size={14} color={lux.emeraldDeep} />
                  </Pressable>
                </View>
              )}
            </View>
          </Animated.View>
          );
        })}

        {filteredSections.length === 0 && (
          <View style={st.empty}>
            <Ionicons name="search-outline" size={28} color={lux.inkFaint} />
            <T style={st.emptyTxt}>No modules match “{query}”</T>
          </View>
        )}

        <View style={st.legendRow}>
          <View style={st.legendItem}>
            <View style={[st.legendDot, { backgroundColor: lux.emerald }]} />
            <T style={st.legendTxt}>Ready in mobile</T>
          </View>
          <View style={st.legendItem}>
            <View style={[st.legendDot, { backgroundColor: '#CBD5CE' }]} />
            <T style={st.legendTxt}>Coming soon</T>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: lux.canvas },

  heroHeader: {
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    paddingHorizontal: 18,
    paddingBottom: 18,
    overflow: 'hidden',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(200, 169, 107, 0.30)',
    shadowColor: '#0E2019',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  heroGlow: {
    position: 'absolute',
    top: -40,
    right: -30,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(52, 211, 153, 0.14)',
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10 },
  title: { fontFamily: font.serif, fontSize: 31, lineHeight: 35, color: '#FFFFFF', letterSpacing: -0.5 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  metaDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#34D399' },
  metaTxt: { fontFamily: font.med, fontSize: 11.5, color: lux.gold, letterSpacing: 0.2 },
  orgBtn: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: 'rgba(200, 169, 107, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(200, 169, 107, 0.32)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchWrap: { paddingHorizontal: 16, marginTop: 12 },
  search: {
    height: 46,
    borderRadius: 14,
    backgroundColor: lux.white,
    borderWidth: 1,
    borderColor: '#E7E3D8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
    ...cardShadow,
  },
  searchInput: { flex: 1, fontFamily: font.med, fontSize: 13, color: lux.ink, padding: 0, height: '100%' },

  scroll: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 124, gap: 16 },
  sectionWrap: { gap: 8 },
  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  secTitle: { fontFamily: font.bold, fontSize: 13, letterSpacing: 0.3, color: lux.inkSoft, textTransform: 'uppercase' },
  secHint: { fontFamily: font.semi, fontSize: 11, color: lux.emerald },

  gridCard: {
    backgroundColor: lux.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: lux.line,
    paddingVertical: 14,
    paddingHorizontal: 6,
    ...cardShadow,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  tile: {
    width: '25%',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 4,
    gap: 7,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(17, 29, 23, 0.04)',
  },
  tileLabel: {
    fontFamily: font.semi,
    fontSize: 11,
    lineHeight: 14,
    color: lux.ink,
    textAlign: 'center',
  },
  tileLabelMuted: {
    color: lux.inkMuted,
    fontFamily: font.med,
  },
  viewAllRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    borderTopWidth: 1,
    borderTopColor: '#EDF1EE',
    marginTop: 6,
    paddingTop: 10,
    paddingHorizontal: 12,
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 2,
    paddingHorizontal: 6,
  },
  viewAllTxt: {
    fontFamily: font.bold,
    fontSize: 12.5,
    color: lux.emeraldDeep,
  },

  empty: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTxt: { fontFamily: font.med, fontSize: 13.5, color: lux.inkMuted },

  legendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginTop: 2 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 6, height: 6, borderRadius: 3 },
  legendTxt: { fontFamily: font.med, fontSize: 11, color: lux.inkMuted },
});
