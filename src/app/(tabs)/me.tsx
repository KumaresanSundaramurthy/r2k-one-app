import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { T } from '@/lib/T';
import { SafeAreaView } from 'react-native-safe-area-context';

import { app, fmtMoney, txt } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { Card, Reveal, Tap } from '@/lib/ui';

/** Account — people-first: who you are, where you work, your plan. No raw IDs. */
export default function Me() {
  const { session, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!session) return null;

  const { User, Org, GenSettings, Subscription } = session;
  const initials = (User.FullName || User.UserName || '?')
    .split(' ').map(w => w[0]).filter(Boolean).join('').slice(0, 2).toUpperCase();

  const out = async () => { setBusy(true); await signOut(); };

  const money = String(GenSettings?.CurrenySymbol ?? '₹');
  const dateFmt = String(GenSettings?.ListDateFormat ?? 'd M Y');
  const rowsPerPage = Number(GenSettings?.RowLimit ?? 25);
  const planActive = Subscription && !['Expired', 'Cancelled', 'Suspended'].includes(Subscription.Status);

  return (
    <View style={st.root}>
      <SafeAreaView style={st.safe} edges={['top']}>
        <View style={st.screen}>

          {/* Identity */}
          <Reveal>
            <Card style={st.idCard}>
              <View style={st.avatar}>
                {User.UserUID > 0 && <T style={st.avatarTxt}>{initials}</T>}
              </View>
              <T style={st.name}>{User.FullName || User.UserName}</T>
              <T style={st.handle}>@{User.UserName}</T>
              <View style={st.rolePill}>
                <Ionicons name="shield-checkmark-outline" size={12} color={app.coralDeep} />
                <T style={st.roleTxt}>{User.RoleName || 'Team member'}</T>
              </View>
            </Card>
          </Reveal>

          {/* Where you work */}
          <Reveal delay={90}>
            <Card style={st.infoCard}>
              <Info icon="business-outline" tint={app.coralTint} fg={app.coralDeep}
                label="Organisation" value={Org.OrgName || '—'} sub={`Branch: ${Org.BranchName || 'Main'}`} />
              <Divider />
              <Info icon="mail-outline" tint={app.violetTint} fg={app.violet}
                label="Email" value={User.EmailAddress || 'Not set'} />
              <Divider />
              <Info icon="ribbon-outline" tint={app.tealTint} fg={app.teal}
                label="Plan"
                value={Subscription?.PlanName || '—'}
                sub={Subscription ? `${planActive ? 'Active' : Subscription.Status}${Subscription.EndDate ? ` · until ${String(Subscription.EndDate).slice(0, 10)}` : ''}` : undefined}
                subColor={planActive ? app.green : app.red}
              />
            </Card>
          </Reveal>

          {/* Preferences (from general settings) */}
          <Reveal delay={160}>
            <Card style={st.infoCard}>
              <T style={st.prefTitle}>Preferences</T>
              <View style={st.prefRow}>
                <PrefChip icon="cash-outline" label="Currency" value={money} />
                <PrefChip icon="calendar-outline" label="Dates" value={dateFmt} />
                <PrefChip icon="list-outline" label="Rows / page" value={String(rowsPerPage)} />
              </View>
            </Card>
          </Reveal>

          <Reveal delay={220}>
            <Tap onPress={out} disabled={busy} style={st.signout} label="Sign out">
              <View style={st.signoutInner}>
                {busy
                  ? <ActivityIndicator color={app.red} />
                  : (
                    <View style={st.signoutRow}>
                      <Ionicons name="log-out-outline" size={19} color={app.red} />
                      <T style={st.signoutTxt}>Sign out</T>
                    </View>
                  )}
              </View>
            </Tap>
          </Reveal>

          <T style={st.copy}>R2K Warehouse · v1.0.0</T>
        </View>
      </SafeAreaView>
    </View>
  );
}

function Info({ icon, tint, fg, label, value, sub, subColor }: {
  icon: string; tint: string; fg: string; label: string; value: string; sub?: string; subColor?: string;
}) {
  return (
    <View style={st.info}>
      <View style={[st.infoIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon as never} size={18} color={fg} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T style={txt.label as any} numberOfLines={1}>{label}</T>
        <T style={st.infoValue} numberOfLines={1}>{value}</T>
        {!!sub && <T style={[st.infoSub, { color: subColor ?? app.ink4 }]}>{sub}</T>}
      </View>
    </View>
  );
}

function Divider() {
  return <View style={st.divider} />;
}

function PrefChip({ icon, label, value }: { icon: string; label: string; value: string }) {
  return (
    <View style={st.prefChip}>
      <Ionicons name={icon as never} size={16} color={app.ink3} />
      <T style={st.prefLbl}>{label}</T>
      <T style={st.prefVal} numberOfLines={1}>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: app.canvas },
  safe: { flex: 1 },
  screen: { flex: 1, paddingHorizontal: app.sp4, paddingBottom: 120, gap: app.sp3 },

  idCard: { alignItems: 'center', paddingVertical: app.sp6, marginTop: app.sp4 },
  avatar: {
    width: 74, height: 74, borderRadius: 37, backgroundColor: app.coral,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: app.coral, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 6,
  },
  avatarTxt: { color: '#fff', fontSize: 26, fontFamily: app.serif, letterSpacing: 0 },
  name: { ...txt.h1, marginTop: app.sp3 },
  handle: { ...txt.caption, marginTop: 2 },
  rolePill: {
    flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: app.sp3,
    backgroundColor: app.coralTint, paddingHorizontal: app.sp3, paddingVertical: 6, borderRadius: app.pill,
  },
  roleTxt: { fontSize: 12, color: app.coralDeep, fontFamily: app.bold },

  infoCard: { padding: app.sp4 },
  info: { flexDirection: 'row', alignItems: 'center', gap: app.sp3, paddingVertical: app.sp2 },
  infoIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  infoValue: { fontSize: 15, color: app.ink, fontFamily: app.bold, marginTop: 2 },
  infoSub: { fontSize: 12, fontFamily: app.med, marginTop: 2 },
  divider: { height: 1, backgroundColor: app.hair, marginVertical: app.sp2, marginLeft: 56 },

  prefTitle: { ...txt.overline, marginBottom: app.sp3 },
  prefRow: { flexDirection: 'row', gap: app.sp2 },
  prefChip: {
    flex: 1, minWidth: 0, gap: 5, padding: app.sp3, borderRadius: 14,
    backgroundColor: app.surfaceSunken, borderWidth: 1, borderColor: app.hair,
  },
  prefLbl: { fontSize: 11, color: app.ink3, fontFamily: app.semi },
  prefVal: { fontSize: 13.5, color: app.ink, fontFamily: app.bold },

  signout: { borderRadius: 16, marginTop: app.sp2 },
  signoutInner: {
    height: 54, borderRadius: 16, borderWidth: 1.5, borderColor: app.redTint, backgroundColor: app.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  signoutRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  signoutTxt: { color: app.red, fontSize: 15, fontFamily: app.bold },
  copy: { textAlign: 'center', color: app.ink4, fontSize: 11.5, fontFamily: app.med, marginTop: app.sp3 },
});
