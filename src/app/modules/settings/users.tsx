import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getUsersPage } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { avatarTone, initialsOf } from '@/lib/invoiceKit';
import { ModuleEmptyState, ModuleHeader, SearchFilterRow, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export default function UsersSettings() {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getUsersPage(session, 1, debounced, 50);
      setRows(res.rows);
      setTotal(res.total);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load staff & users.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, debounced]);

  useEffect(() => { load(); }, [load]);

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader title="Users & Roles" subtitle={`${total} ${total === 1 ? 'member' : 'members'}  ·  Team & Access`} backFallback="/me" badgeIcon="people-outline" />

      <View style={ms.pad}>
        <SearchFilterRow value={search} onChangeText={setSearch} placeholder="Search name, role, email or code…" />
      </View>

      <View style={{ flex: 1, marginTop: 12 }}>
        {loading ? (
          <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
        ) : error ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r, i) => String(r.UserUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="people-outline" title="No users found" />}
            renderItem={({ item }) => {
              const name = [item.FirstName, item.LastName].filter(Boolean).join(' ').trim() || String(item.UserName ?? 'User');
              const av = avatarTone(name);
              const active = Number(item.IsActive ?? 1) === 1;
              return (
                <View style={st.card}>
                  <View style={[st.av, { backgroundColor: av.bg }]}><T style={[st.avTxt, { color: av.fg }]}>{initialsOf(name)}</T></View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={st.name} numberOfLines={1}>{name}</T>
                    <T style={st.meta} numberOfLines={1}>
                      {[item.RoleName || 'Staff', item.Mobile || item.EmailAddress].filter(Boolean).join(' · ')}
                    </T>
                  </View>
                  <View style={[st.pill, { backgroundColor: active ? lux.sageTint : '#F1F3F2' }]}>
                    <T style={[st.pillTxt, { color: active ? lux.emeraldDeep : lux.inkMuted }]}>{active ? 'Active' : 'Inactive'}</T>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: lux.white, borderRadius: 16, padding: 13, borderWidth: 1, borderColor: lux.line, ...luxShadow },
  av: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  avTxt: { fontFamily: font.bold, fontSize: 13 },
  name: { fontFamily: font.bold, fontSize: 14, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  pillTxt: { fontFamily: font.bold, fontSize: 10 },
});
