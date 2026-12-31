/**
 * Notifications Inbox screen (`/modules/notifications`).
 * Uses `GET api/notifications`, `POST api/notifications/:id/read`, `POST api/notifications/read-all`.
 */
import { Stack } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { RefreshControl, StyleSheet } from 'react-native';

import {
  ApiError, getNotificationsList, markAllNotificationsRead, markNotificationRead,
} from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { BrandLoader } from '@/lib/BrandLoader';
import { fmtDate } from '@/lib/datePresets';
import { ModuleEmptyState, ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { T } from '@/lib/T';
import { useToast } from '@/lib/Toast';
import { FlatList, Ionicons, Pressable, View } from '@/lib/ThemeUI';

export default function NotificationsScreen() {
  const toast = useToast();
  const [items, setItems] = useState<Array<Record<string, any>>>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      setItems(await getNotificationsList(150));
    } catch (e: any) {
      setError(e instanceof ApiError ? e.message : 'Failed to load notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const unreadCount = items.filter((n) => Number(n.IsRead ?? n.isRead ?? 0) === 0).length;

  const handleTap = async (item: Record<string, any>) => {
    const id = Number(item.NotificationUID ?? item.id ?? 0);
    if (!id || Number(item.IsRead ?? item.isRead ?? 0) === 1) return;
    setItems((prev) => prev.map((x) => (Number(x.NotificationUID ?? x.id) === id ? { ...x, IsRead: 1, isRead: 1 } : x)));
    try {
      await markNotificationRead(id);
    } catch { /* silent optimistic fallback */ }
  };

  const handleReadAll = async () => {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((x) => ({ ...x, IsRead: 1, isRead: 1 })));
      toast.success('All notifications marked as read.');
    } catch (e: any) {
      toast.error(e instanceof ApiError ? e.message : 'Could not update notifications.');
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <View style={ms.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}` : 'All caught up'}
        backFallback="/hub"
        actionLabel={unreadCount > 0 ? 'Read All' : undefined}
        actionIcon="checkmark-done-outline"
        onAction={unreadCount > 0 ? handleReadAll : undefined}
        badgeIcon={unreadCount === 0 ? 'notifications-outline' : undefined}
      />

      <View style={{ flex: 1, marginTop: 10 }}>
        {loading && items.length === 0 ? (
          <View style={ms.center}><BrandLoader size={22} /></View>
        ) : error && items.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load()} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={items}
            keyExtractor={(it, i) => String(it.NotificationUID ?? it.id ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, items.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            renderItem={({ item }) => {
              const unread = Number(item.IsRead ?? item.isRead ?? 0) === 0;
              const title = String(item.Title ?? item.title ?? item.Type ?? 'Alert').trim();
              const body = String(item.Message ?? item.Body ?? item.message ?? '').trim();
              const dt = item.CreatedOn ?? item.createdAt ?? '';
              return (
                <Pressable onPress={() => handleTap(item)} style={[st.card, unread && st.cardUnread]}>
                  <View style={[st.iconBox, { backgroundColor: unread ? lux.sageTint : lux.surfaceSoft }]}>
                    <Ionicons name={unread ? 'notifications' : 'notifications-outline'} size={18} color={unread ? lux.emerald : lux.inkMuted} />
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <T style={[st.title, unread && { color: lux.emeraldDeep }]} numberOfLines={1}>{title}</T>
                      {unread && <View style={st.dot} />}
                    </View>
                    {!!body && <T style={st.body} numberOfLines={3}>{body}</T>}
                    {!!dt && <T style={st.time}>{fmtDate(String(dt), 'd M Y')}</T>}
                  </View>
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <ModuleEmptyState icon="notifications-off-outline" title="No notifications yet" subtitle="Payment alerts and activity updates will appear here." />
            }
          />
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 11,
    backgroundColor: lux.white, borderRadius: 16, padding: 13,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  cardUnread: { backgroundColor: '#F4F9F6', borderColor: '#CBE0D5' },
  iconBox: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: lux.emerald },
  body: { fontFamily: font.reg, fontSize: 12.5, color: lux.inkSoft, lineHeight: 17 },
  time: { fontFamily: font.med, fontSize: 10.5, color: lux.inkMuted, marginTop: 2 },
});
