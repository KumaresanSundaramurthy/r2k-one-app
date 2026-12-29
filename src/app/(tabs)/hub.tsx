import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { T } from '@/lib/T';

import { app, txt } from '@/lib/appTheme';
import { Reveal, Tap } from '@/lib/ui';

type Module = {
  key: string;
  label: string;
  desc: string;
  icon: string;
  bg: string;
  fg: string;
  route: string;
};

const MODULES: Module[] = [
  {
    key: 'invoices',
    label: 'Invoices',
    desc: 'Raise & track sales bills',
    icon: 'receipt-outline',
    bg: app.coralTint,
    fg: app.coral,
    route: '/modules/invoices',
  },
  {
    key: 'purchase',
    label: 'Purchase',
    desc: 'Record goods received',
    icon: 'cart-outline',
    bg: app.violetTint,
    fg: app.violet,
    route: '/modules/purchase',
  },
  {
    key: 'delivery-challan',
    label: 'Delivery Challan',
    desc: 'Dispatch without invoice',
    icon: 'car-outline',
    bg: app.tealTint,
    fg: app.teal,
    route: '/modules/delivery-challan',
  },
  {
    key: 'expenses',
    label: 'Expenses',
    desc: 'Log daily outflows',
    icon: 'trending-down-outline',
    bg: app.redTint,
    fg: app.red,
    route: '/modules/expenses',
  },
  {
    key: 'products',
    label: 'Products',
    desc: 'Browse & manage items',
    icon: 'pricetag-outline',
    bg: app.amberTint,
    fg: app.amber,
    route: '/modules/products',
  },
  {
    key: 'sales-return',
    label: 'Sales Return',
    desc: 'Handle customer returns',
    icon: 'return-down-back-outline',
    bg: app.greenTint,
    fg: app.green,
    route: '/modules/sales-return',
  },
];

export default function Hub() {
  return (
    <View style={st.root}>
      {/* Fixed header — stays put while list scrolls, matches Movements pattern */}
      <SafeAreaView edges={['top']}>
        <View style={st.head}>
          <T style={st.title}>Modules</T>
          <T style={st.subtitle}>Everything you need, one tap away</T>
        </View>
      </SafeAreaView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={st.scroll}>
        <View style={st.grid}>
          {MODULES.map((m, i) => (
            <Reveal key={m.key} delay={40 + i * 45}>
              <Tap onPress={() => router.push(m.route as any)} style={st.card} label={m.label}>
                <View style={[st.iconBox, { backgroundColor: m.bg }]}>
                  <Ionicons name={m.icon as never} size={24} color={m.fg} />
                </View>
                <View style={st.cardBody}>
                  <T style={st.cardLabel}>{m.label}</T>
                  <T style={st.cardDesc}>{m.desc}</T>
                </View>
                <Ionicons name="chevron-forward" size={16} color={app.ink4} />
              </Tap>
            </Reveal>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: app.canvas },

  head: { paddingHorizontal: app.sp4, paddingTop: app.sp3, paddingBottom: app.sp2 },
  title: { ...txt.displaySm },
  subtitle: { fontSize: 12.5, color: app.ink3, fontFamily: app.med, marginTop: 2 },

  scroll: { paddingHorizontal: app.sp4, paddingTop: app.sp3, paddingBottom: 120 },
  grid: { gap: app.sp3 },

  card: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp3,
    backgroundColor: app.surface, borderRadius: app.rLg,
    borderWidth: 1, borderColor: app.hair,
    padding: app.sp4, ...app.card,
  },
  iconBox: {
    width: 48, height: 48, borderRadius: 15, flexShrink: 0,
    alignItems: 'center', justifyContent: 'center',
  },
  cardBody: { flex: 1, minWidth: 0 },
  cardLabel: { fontSize: 15, fontFamily: app.bold, color: app.ink },
  cardDesc: { fontSize: 12.5, fontFamily: app.med, color: app.ink3, marginTop: 2 },
});
