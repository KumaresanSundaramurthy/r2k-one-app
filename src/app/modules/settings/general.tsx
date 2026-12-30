import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getGeneralSettingsData } from '@/lib/api';
import { lux } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DetailInfoRow, DetailSection } from '@/lib/DetailSheet';
import { ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function GeneralSettingsScreen() {
  const { session } = useAuth();
  const [data, setData] = useState<{ gen: Record<string, any>; prod: Record<string, any>; trans: Record<string, any> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      setData(await getGeneralSettingsData(session));
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load general settings.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  const g = data?.gen ?? {};
  const p = data?.prod ?? {};
  const t = data?.trans ?? {};

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader title="General Settings" subtitle="Currency, FY, formats & defaults" backFallback="/me" badgeIcon="settings-outline" />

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
          <DetailSection title="REGIONAL & DISPLAY">
            <DetailInfoRow icon="cash-outline" label="Currency Symbol" value={g.CurrenySymbol ?? g.CurrencySymbol ?? '₹'} />
            <DetailInfoRow icon="calendar-outline" label="List Date Format" value={g.ListDateFormat ?? 'd M Y'} divided />
            <DetailInfoRow icon="print-outline" label="Print Date Format" value={g.PrintDateFormat} divided />
            <DetailInfoRow icon="list-outline" label="Rows Per Page" value={g.RowLimit} divided />
            <DetailInfoRow icon="globe-outline" label="Timezone" value={g.Timezone} divided />
            <DetailInfoRow icon="text-outline" label="Font Family" value={g.fontFamily} divided />
          </DetailSection>

          <DetailSection title="PRODUCT DEFAULTS">
            <DetailInfoRow label="Track Inventory" value={Number(p.TrackInventory ?? 1) === 1 ? 'Enabled' : 'Disabled'} />
            <DetailInfoRow label="Low Stock Alert" value={p.DefaultLowStockAlert} divided />
            <DetailInfoRow label="MRP Applicable" value={Number(p.IsMRPApplicable ?? 0) === 1 ? 'Yes' : 'No'} divided />
          </DetailSection>

          <DetailSection title="TRANSACTION DEFAULTS">
            <DetailInfoRow label="Invoice Due Days" value={t.InvoiceDueDays ? `${t.InvoiceDueDays} days` : ''} />
            <DetailInfoRow label="Quotation Validity" value={t.QuotationValidityDays ? `${t.QuotationValidityDays} days` : ''} divided />
            <DetailInfoRow label="Show Stats Strip" value={Number(t.ShowStats ?? 1) === 1 ? 'Yes' : 'No'} divided />
            <DetailInfoRow label="Round Off" value={Number(t.EnableRoundOff ?? 1) === 1 ? 'Enabled' : 'Disabled'} divided />
          </DetailSection>
        </ScrollView>
      )}
    </View>
  );
}

const st = StyleSheet.create({ scroll: { padding: 16, paddingBottom: 118, gap: 12 } });
