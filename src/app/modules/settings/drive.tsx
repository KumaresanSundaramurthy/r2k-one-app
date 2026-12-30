import { Ionicons } from '@expo/vector-icons';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Linking, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { getDriveItems } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

function fmtBytes(b: number): string {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

export default function DriveSettings() {
  const { session } = useAuth();
  const [parentUID, setParentUID] = useState(0);
  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [used, setUsed] = useState(0);
  const [quota, setQuota] = useState(104857600);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (silent = false) => {
    if (!session) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const res = await getDriveItems(session, parentUID);
      setItems(res.items);
      setUsed(res.usedBytes);
      setQuota(res.quotaBytes || 104857600);
    } catch (e: any) {
      setError(e?.message ?? 'Failed to load My Drive.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [session, parentUID]);

  useEffect(() => { load(); }, [load]);

  const pct = Math.min(100, Math.round((used / Math.max(1, quota)) * 100));

  return (
    <View style={ms.root}>
      <StatusBar style="light" />
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader
        title="My Drive"
        subtitle={`${fmtBytes(used)} of ${fmtBytes(quota)} used`}
        backFallback="/me"
        onBack={parentUID > 0 ? () => setParentUID(0) : undefined}
        badgeIcon="folder-open-outline"
      />

      <View style={ms.pad}>
        <View style={st.quotaCard}>
          <View style={st.quotaTop}>
            <T style={st.quotaLbl}>STORAGE USAGE</T>
            <T style={st.quotaPct}>{pct}%</T>
          </View>
          <View style={st.track}><View style={[st.fill, { width: `${pct}%` }]} /></View>
          <T style={st.quotaSub}>{`${fmtBytes(used)} used of ${fmtBytes(quota)}`}</T>
        </View>
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
        {loading ? (
          <View style={ms.center}><ActivityIndicator size="large" color={lux.emerald} /></View>
        ) : error ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(r, i) => String(r.DriveItemUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
            contentContainerStyle={[ms.listBody, items.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            ListEmptyComponent={<ModuleEmptyState icon="folder-open-outline" title="Folder is empty" subtitle="Upload files anytime from the web ERP Drive" />}
            renderItem={({ item }) => {
              const isFolder = String(item.ItemType ?? '').toLowerCase() === 'folder' || Number(item.IsFolder ?? 0) === 1;
              const name = String(item.Name ?? item.ItemName ?? item.FileName ?? 'Item');
              const url = String(item.Url ?? item.FileUrl ?? '');
              return (
                <Pressable
                  onPress={() => {
                    if (isFolder) setParentUID(Number(item.DriveItemUID ?? 0));
                    else if (url && /^https?:\/\//i.test(url)) Linking.openURL(url).catch(() => {});
                  }}
                  style={st.card}
                >
                  <View style={[st.iconBox, { backgroundColor: isFolder ? lux.amberTint : lux.sageTint }]}>
                    <Ionicons name={isFolder ? 'folder-outline' : 'document-text-outline'} size={18} color={isFolder ? lux.amber : lux.emerald} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T style={st.name} numberOfLines={1}>{name}</T>
                    <T style={st.meta}>{isFolder ? 'Folder' : fmtBytes(Number(item.FileSize ?? 0))}</T>
                  </View>
                  <Ionicons name={isFolder ? 'chevron-forward' : 'open-outline'} size={16} color={lux.inkFaint} />
                </Pressable>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  quotaCard: { backgroundColor: lux.white, borderRadius: 15, padding: 13, marginTop: 12, borderWidth: 1, borderColor: lux.line, gap: 6, ...luxShadow },
  quotaTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  quotaLbl: { fontFamily: font.bold, fontSize: 10, letterSpacing: 0.8, color: lux.inkMuted },
  quotaPct: { fontFamily: font.bold, fontSize: 12, color: lux.emeraldDeep },
  track: { height: 5, borderRadius: 3, backgroundColor: '#EDF1EE', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3, backgroundColor: lux.emerald },
  quotaSub: { fontFamily: font.med, fontSize: 11, color: lux.inkMuted },
  card: { flexDirection: 'row', alignItems: 'center', gap: 11, backgroundColor: lux.white, borderRadius: 15, padding: 12, borderWidth: 1, borderColor: lux.line, ...luxShadow },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11, color: lux.inkMuted },
});
