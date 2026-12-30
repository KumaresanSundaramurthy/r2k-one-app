/**
 * Reports Hub — lists ALL 37 CI3 ERP Reports grouped by category with instant search.
 */
import { Ionicons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { font, lux, luxShadow } from '@/lib/appTheme';
import { ModuleEmptyState, ModuleHeader, SearchFilterRow, moduleStyles as ms } from '@/lib/ModuleUI';
import { REPORT_CATALOG, REPORT_GROUPS } from '@/lib/reportCatalog';
import { T } from '@/lib/T';

export default function ReportsHub() {
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REPORT_GROUPS.map((g) => ({
      title: g,
      items: REPORT_CATALOG.filter(
        (r) =>
          r.group === g
          && (!q || r.title.toLowerCase().includes(q) || r.sub.toLowerCase().includes(q) || g.toLowerCase().includes(q)),
      ),
    })).filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />

      <ModuleHeader
        title="Reports"
        subtitle={`${REPORT_CATALOG.length} live reports  ·  Complete CI3 Suite`}
        badgeIcon="pie-chart-outline"
      />

      <View style={ms.pad}>
        <SearchFilterRow
          value={query}
          onChangeText={setQuery}
          placeholder="Find any report (GSTR, sales, ledger, stock…)"
          accessibilityLabel="Search reports"
        />
      </View>

      <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {grouped.map((g) => (
          <View key={g.title} style={st.group}>
            <View style={st.gHead}>
              <T style={st.overline}>{g.title.toUpperCase()}</T>
              <T style={st.gCount}>{g.items.length}</T>
            </View>
            <View style={st.card}>
              {g.items.map((item, idx) => (
                <Pressable
                  key={item.slug}
                  onPress={() => router.push((item.route ?? `/modules/reports/${item.slug}`) as any)}
                  style={({ pressed }) => [
                    st.row,
                    idx > 0 && st.divider,
                    pressed && { backgroundColor: lux.sageBand },
                  ]}
                >
                  <View style={[st.iconBox, { backgroundColor: item.bg }]}>
                    <Ionicons name={item.icon as never} size={19} color={item.fg} />
                  </View>
                  <View style={st.rowBody}>
                    <T style={st.rowTitle}>{item.title}</T>
                    <T style={st.rowSub} numberOfLines={1}>{item.sub}</T>
                  </View>
                  <Ionicons name="chevron-forward" size={17} color={lux.inkFaint} />
                </Pressable>
              ))}
            </View>
          </View>
        ))}

        {grouped.length === 0 && (
          <ModuleEmptyState
            icon="search-outline"
            title="No matching reports"
            subtitle={`No report matches “${query}”`}
            actionLabel="Clear search"
            onAction={() => setQuery('')}
          />
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 118, gap: 16 },
  group: { gap: 8 },
  gHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  overline: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.9, color: lux.inkMuted },
  gCount: { fontFamily: font.bold, fontSize: 10.5, color: lux.emerald },
  card: {
    backgroundColor: lux.white, borderRadius: 18, borderWidth: 1,
    borderColor: lux.line, overflow: 'hidden', ...luxShadow,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, paddingHorizontal: 13 },
  divider: { borderTopWidth: 1, borderTopColor: '#EDF1EE' },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1, minWidth: 0, gap: 1 },
  rowTitle: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  rowSub: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
});
