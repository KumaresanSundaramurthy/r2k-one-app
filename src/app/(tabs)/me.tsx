import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { API_BASE_URL } from '@/lib/config';
import { useAuth } from '@/lib/auth';
import { colors, gap, radius } from '@/lib/theme';

export default function Me() {
  const { session, signOut, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!session) return null;

  const { User, Org, GenSettings } = session;
  const initials = (User.FullName || User.UserName || '?')
    .split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const out = async () => {
    setBusy(true);
    await signOut();
  };

  return (
    <View style={s.screen}>
      <View style={s.card}>
        <View style={s.avatar}><Text style={s.avatarTxt}>{initials}</Text></View>
        <Text style={s.name}>{User.FullName || User.UserName}</Text>
        <Text style={s.role}>Role UID {User.RoleUID} · User UID {User.UserUID}</Text>
      </View>

      <View style={s.card}>
        <Row label="Organisation" value={Org.OrgName} />
        <Row label="Org UID" value={String(Org.OrgUID)} />
        <Row label="Branch UID" value={String(Org.BranchUID)} />
        <Row label="Currency" value={String(GenSettings?.CurrenySymbol ?? '₹')} />
        <Row label="Rows / page" value={String(GenSettings?.RowLimit ?? 25)} />
        <Row label="API" value={API_BASE_URL.replace(/^https?:\/\//, '').replace(/\/$/, '')} mono />
      </View>

      <Pressable onPress={refresh} style={s.ghostBtn}>
        <Text style={s.ghostTxt}>Refresh session</Text>
      </Pressable>

      <Pressable onPress={out} disabled={busy} style={({ pressed }) => [s.danger, pressed && { opacity: 0.8 }]}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.dangerTxt}>Sign out</Text>}
      </Pressable>
    </View>
  );
}

function Row({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <View style={s.row}>
      <Text style={s.rowLbl}>{label}</Text>
      <Text style={[s.rowVal, mono && s.mono]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, padding: gap.m, paddingTop: 62, paddingBottom: 120, gap: gap.m },
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: gap.l, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: gap.s },
  avatarTxt: { color: '#fff', fontWeight: '800', fontSize: 20 },
  name: { fontSize: 18, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  role: { fontSize: 12, color: colors.muted, textAlign: 'center', marginTop: 2 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLbl: { color: colors.muted, fontSize: 13 },
  rowVal: { color: colors.text, fontSize: 13, fontWeight: '600', flexShrink: 1, marginLeft: gap.m, textAlign: 'right' },
  mono: { fontFamily: 'monospace', fontSize: 12 },
  ghostBtn: { alignItems: 'center', paddingVertical: 12 },
  ghostTxt: { color: colors.primary, fontWeight: '600' },
  danger: { backgroundColor: colors.bad, borderRadius: radius.input, paddingVertical: 14, alignItems: 'center' },
  dangerTxt: { color: '#fff', fontWeight: '700', fontSize: 15 },
});
