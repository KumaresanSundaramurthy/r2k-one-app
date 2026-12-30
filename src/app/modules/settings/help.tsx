import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { DetailInfoRow, DetailSection } from '@/lib/DetailSheet';
import { ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function HelpSettings() {
  const { session } = useAuth();
  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader title="Help & Support" subtitle="R2K ERP assistance & app info" backFallback="/me" badgeIcon="help-circle-outline" />

      <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>
        <View style={st.card}>
          <View style={st.iconBox}><Ionicons name="headset-outline" size={24} color={lux.emeraldDeep} /></View>
          <T style={st.title}>Need help with R2K ERP?</T>
          <T style={st.sub}>Our team is ready to help with billing, GST reports, thermal printers, or stock sync.</T>
          <View style={st.btnRow}>
            <Pressable onPress={() => Linking.openURL('mailto:support@rishika2kenterprises.com').catch(() => {})} style={st.btn}>
              <Ionicons name="mail-outline" size={16} color="#FFFFFF" />
              <T style={st.btnTxt}>Email Support</T>
            </Pressable>
          </View>
        </View>

        <DetailSection title="QUICK TIPS">
          <DetailInfoRow icon="receipt-outline" label="New Invoice" value="Menus → New Invoice" />
          <DetailInfoRow icon="pricetag-outline" label="Manage Stock" value="Products → Manage Stock" divided />
          <DetailInfoRow icon="pie-chart-outline" label="All 37 Reports" value="Menus → Reports → View all" divided />
          <DetailInfoRow icon="hand-left-outline" label="Close Overlay" value="Swipe header down or tap ×" divided />
        </DetailSection>

        <DetailSection title="APP & SESSION INFO">
          <DetailInfoRow label="App" value="R2K ERP Mobile" />
          <DetailInfoRow label="Version" value="1.0.0" divided />
          <DetailInfoRow label="Organisation" value={session?.Org.OrgName} divided />
          <DetailInfoRow label="Branch" value={session?.Org.BranchName} divided />
          <DetailInfoRow label="Signed In As" value={session?.User.FullName || session?.User.UserName} divided />
        </DetailSection>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 118, gap: 12 },
  card: { backgroundColor: lux.white, borderRadius: 18, padding: 18, alignItems: 'center', gap: 8, borderWidth: 1, borderColor: lux.line, ...luxShadow },
  iconBox: { width: 52, height: 52, borderRadius: 16, backgroundColor: lux.sageTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.serif, fontSize: 23, color: lux.ink },
  sub: { fontFamily: font.med, fontSize: 12.5, color: lux.inkMuted, textAlign: 'center', lineHeight: 18 },
  btnRow: { flexDirection: 'row', marginTop: 6 },
  btn: { flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: lux.emerald, paddingHorizontal: 20, height: 42, borderRadius: 12 },
  btnTxt: { fontFamily: font.bold, fontSize: 13.5, color: '#FFFFFF' },
});
