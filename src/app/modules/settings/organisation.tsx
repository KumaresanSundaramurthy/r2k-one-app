import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { getOrganisationDetails } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DetailAddressBlock, DetailInfoRow, DetailSection } from '@/lib/DetailSheet';
import { ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function OrganisationSettings() {
  const { session } = useAuth();
  const [data, setData] = useState<{ org: Record<string, any>; billing: Record<string, any> | null; shipping: Array<Record<string, any>> } | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      setData(await getOrganisationDetails(session));
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load organisation profile.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session]);

  useEffect(() => { load(); }, [load]);

  const org = data?.org ?? {};

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader title="Organisation" subtitle="Business profile, GSTIN & addresses" backFallback="/me" badgeIcon="business-outline" />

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
          <View style={st.brandCard}>
            {!!org.Logo && /^https?:\/\//i.test(String(org.Logo)) ? (
              <Image source={{ uri: String(org.Logo) }} style={st.logo} resizeMode="contain" />
            ) : (
              <View style={st.logoFallback}>
                <T style={st.logoTxt}>{String(org.Name || 'R2K').slice(0, 2).toUpperCase()}</T>
              </View>
            )}
            <T style={st.name}>{String(org.Name ?? session?.Org.OrgName ?? 'Organisation')}</T>
            {!!org.BrandName && <T style={st.sub}>{String(org.BrandName)}</T>}
          </View>

          <DetailSection title="BUSINESS & TAX DETAILS">
            <DetailInfoRow icon="shield-checkmark-outline" label="GSTIN" value={org.GSTIN} />
            <DetailInfoRow icon="card-outline" label="PAN" value={org.PANNumber} divided />
            <DetailInfoRow icon="call-outline" label="Mobile" value={org.MobileNumber} divided />
            <DetailInfoRow icon="mail-outline" label="Email" value={org.EmailAddress} divided />
            <DetailInfoRow icon="globe-outline" label="Website" value={org.Website} divided />
            <DetailInfoRow icon="pricetag-outline" label="Short Code" value={org.ShortCode} divided />
          </DetailSection>

          {(data?.billing || (data?.shipping?.length ?? 0) > 0) && (
            <DetailSection title="ADDRESSES">
              <DetailAddressBlock label="BILLING ADDRESS" addr={data?.billing} />
              {(data?.shipping ?? []).map((addr, i) => (
                <DetailAddressBlock key={i} label={`DISPATCH / SHIPPING ${i + 1}`} addr={addr} />
              ))}
            </DetailSection>
          )}
        </ScrollView>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 118, gap: 12 },
  brandCard: { backgroundColor: lux.white, borderRadius: 18, padding: 18, alignItems: 'center', gap: 6, borderWidth: 1, borderColor: lux.line, ...luxShadow },
  logo: { width: 68, height: 68, borderRadius: 16, backgroundColor: lux.canvas },
  logoFallback: { width: 64, height: 64, borderRadius: 18, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center' },
  logoTxt: { fontFamily: font.serif, fontSize: 26, color: lux.emeraldDeep },
  name: { fontFamily: font.serif, fontSize: 24, color: lux.ink, textAlign: 'center' },
  sub: { fontFamily: font.med, fontSize: 12.5, color: lux.inkMuted },
});
