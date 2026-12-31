/**
 * Todos & Tasks screen (`/modules/todos`).
 * Full Create / Edit / Complete / Reopen / Delete + Stats Ribbon + Priority filter.
 */
import * as Haptics from 'expo-haptics';
import { Stack } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert, RefreshControl, StyleSheet,
} from 'react-native';

import {
  ApiError, changeTodoStatus, deleteTodo, getTodoStats, getTodosPage, saveTodo,
} from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { BrandLoader } from '@/lib/BrandLoader';
import { fmtDate } from '@/lib/datePresets';
import { FormField, FormSectionCard, MasterFormSheet } from '@/lib/MasterFormSheet';
import {
  FilterPill, FilterSectionLabel, FilterSheet, ModuleEmptyState, ModuleHeader,
  SearchFilterRow, StatsRibbon, StatsRibbonItem, moduleStyles as ms,
} from '@/lib/ModuleUI';
import { DobPickerSheet } from '@/lib/PartyFormPickers';
import { T } from '@/lib/T';
import { useToast } from '@/lib/Toast';
import { FlatList, Ionicons, Pressable, View } from '@/lib/ThemeUI';

type TodoTab = 'open' | 'today' | 'overdue' | 'completed';

const PRIO_TONE: Record<string, { bg: string; fg: string }> = {
  High: { bg: lux.redTint, fg: lux.red },
  Urgent: { bg: lux.redTint, fg: lux.red },
  Medium: { bg: lux.amberTint, fg: lux.amber },
  Low: { bg: lux.sageTint, fg: lux.emeraldDeep },
};

export default function TodosScreen() {
  const { session } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<TodoTab>('open');
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [priority, setPriority] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftPrio, setDraftPrio] = useState('');

  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [statsLoaded, setStatsLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  /* Form */
  const [formOpen, setFormOpen] = useState(false);
  const [editRow, setEditRow] = useState<Record<string, any> | null>(null);
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [formPrio, setFormPrio] = useState<'Low' | 'Medium' | 'High'>('Medium');
  const [dueDate, setDueDate] = useState('');
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 260);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async (replace = true) => {
    if (!session) return;
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); }
    try {
      const [res, stRes] = await Promise.all([
        getTodosPage(session, 1, { Tab: tab, Priority: priority, Search: debounced }, 50),
        getTodoStats(session).catch(() => null),
      ]);
      if (id !== reqId.current) return;
      setRows(res.rows);
      if (stRes) setStats(stRes);
      setStatsLoaded(true);
    } catch (e: any) {
      if (id === reqId.current) setError(e instanceof ApiError ? e.message : 'Failed to load tasks.');
    } finally {
      if (id === reqId.current) { setLoading(false); setRefreshing(false); }
    }
  }, [session, tab, priority, debounced]);

  useEffect(() => { load(true); }, [load]);

  const openForm = (row: Record<string, any> | null) => {
    setEditRow(row);
    setFormErr('');
    setTitle(row ? String(row.Title ?? '') : '');
    setDesc(row ? String(row.Description ?? '') : '');
    const p = String(row?.Priority ?? 'Medium');
    setFormPrio(p === 'High' || p === 'Low' ? p : 'Medium');
    setDueDate(row?.DueDate ? String(row.DueDate).slice(0, 10) : '');
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!session || saving) return;
    setFormErr('');
    if (!title.trim()) { setFormErr('Task title is required.'); return; }
    setSaving(true);
    try {
      await saveTodo(session, {
        ...(editRow ? { TodoUID: Number(editRow.TodoUID) } : {}),
        Title: title.trim(),
        Description: desc.trim(),
        Priority: formPrio,
        DueDate: dueDate || undefined,
      });
      toast.success(`Task ${editRow ? 'updated' : 'created'}.`);
      setFormOpen(false);
      load(true);
    } catch (e: any) {
      setFormErr(e instanceof ApiError ? e.message : 'Could not save task.');
    } finally { setSaving(false); }
  };

  const handleToggleDone = async (row: Record<string, any>) => {
    if (!session) return;
    const uid = Number(row.TodoUID ?? 0);
    const done = String(row.Status ?? '').toLowerCase() === 'completed';
    const next = done ? 'Open' : 'Completed';
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      await changeTodoStatus(session, uid, next);
      toast.success(done ? 'Task reopened.' : 'Task completed!');
      load(true);
    } catch (e: any) {
      toast.error(e instanceof ApiError ? e.message : 'Could not update task.');
    }
  };

  const handleDelete = (row: Record<string, any>) => {
    if (!session) return;
    const uid = Number(row.TodoUID ?? 0);
    Alert.alert('Delete Task', `Delete "${row.Title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteTodo(session, uid);
            toast.success('Task deleted.');
            load(true);
          } catch (e: any) { toast.error(e instanceof ApiError ? e.message : 'Delete failed.'); }
        },
      },
    ]);
  };

  const ribbonItems: StatsRibbonItem<TodoTab>[] = [
    { key: 'open', label: 'Open', dot: lux.emerald, value: String(Number(stats.Open ?? stats.open ?? 0)), sub: 'Active' },
    { key: 'today', label: 'Today', dot: lux.amber, value: String(Number(stats.DueToday ?? stats.today ?? 0)), sub: 'Due' },
    { key: 'overdue', label: 'Overdue', dot: lux.red, value: String(Number(stats.Overdue ?? stats.overdue ?? 0)), sub: 'Late' },
    { key: 'completed', label: 'Done', dot: '#64748B', value: String(Number(stats.Completed ?? stats.completed ?? 0)), sub: 'Closed' },
  ];

  return (
    <View style={ms.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader
        title="Tasks & Todos"
        subtitle={`${rows.length} ${rows.length === 1 ? 'task' : 'tasks'}`}
        backFallback="/hub"
        actionLabel="New"
        actionIcon="add"
        onAction={() => openForm(null)}
      />

      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search tasks…"
          activeCount={priority ? 1 : 0}
          onOpenFilter={() => { setDraftPrio(priority); setFilterOpen(true); }}
        />
        <StatsRibbon
          items={ribbonItems}
          activeKey={tab}
          loaded={statsLoaded}
          onSelect={(k) => {
            if (k === tab) return;
            setRows([]);
            setLoading(true);
            setTab(k);
          }}
        />
      </View>

      <View style={{ flex: 1, marginTop: 10 }}>
        {loading && rows.length === 0 ? (
          <View style={ms.center}><BrandLoader size={22} /></View>
        ) : error && rows.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => load(true)} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r, i) => String(r.TodoUID ?? i)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            renderItem={({ item }) => {
              const done = String(item.Status ?? '').toLowerCase() === 'completed';
              const pr = String(item.Priority ?? 'Medium');
              const tone = PRIO_TONE[pr] ?? PRIO_TONE.Medium;
              return (
                <Pressable onPress={() => openForm(item)} style={st.card}>
                  <Pressable onPress={() => handleToggleDone(item)} hitSlop={8} style={[st.chk, done && st.chkOn]}>
                    {done && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </Pressable>
                  <View style={{ flex: 1, gap: 3 }}>
                    <T style={[st.title, done && st.titleDone]} numberOfLines={2}>{String(item.Title ?? '')}</T>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <View style={[st.pill, { backgroundColor: tone.bg }]}>
                        <T style={[st.pillTxt, { color: tone.fg }]}>{pr}</T>
                      </View>
                      {!!item.DueDate && <T style={st.due}>{fmtDate(String(item.DueDate).slice(0, 10), 'd M Y')}</T>}
                    </View>
                  </View>
                  <Pressable onPress={() => handleDelete(item)} hitSlop={8}>
                    <Ionicons name="trash-outline" size={17} color={lux.red} />
                  </Pressable>
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <ModuleEmptyState icon="checkbox-outline" title="No tasks here" subtitle="Tap + New to create a reminder or follow-up." />
            }
          />
        )}
      </View>

      <FilterSheet
        visible={filterOpen}
        title="Filter Tasks"
        subtitle="Filter by priority level"
        onClose={() => setFilterOpen(false)}
        onReset={() => { setPriority(''); setDraftPrio(''); setFilterOpen(false); }}
        onApply={() => { setPriority(draftPrio); setFilterOpen(false); }}
      >
        <FilterSectionLabel title="PRIORITY" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {['', 'High', 'Medium', 'Low'].map((p) => (
            <FilterPill key={p || 'all'} label={p || 'Any'} active={draftPrio === p} onPress={() => setDraftPrio(p)} />
          ))}
        </View>
      </FilterSheet>

      <MasterFormSheet
        visible={formOpen}
        title={editRow ? 'Edit Task' : 'New Task'}
        subtitle="Track follow-ups & reminders"
        icon="checkbox-outline"
        saving={saving}
        saveLabel={editRow ? 'Update' : 'Save Task'}
        error={formErr}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      >
        <FormSectionCard title="Task Details" subtitle="Title, priority & due date" icon="checkbox-outline" iconBg={lux.sageTint} iconColor={lux.emerald}>
          <FormField label="TITLE" value={title} onChangeText={setTitle} placeholder="e.g. Follow up with Rajesh Traders" required />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['Low', 'Medium', 'High'] as const).map((p) => (
              <Pressable key={p} onPress={() => setFormPrio(p)} style={[st.segBtn, formPrio === p && st.segBtnOn]}>
                <T style={[st.segTxt, formPrio === p && st.segTxtOn]}>{p}</T>
              </Pressable>
            ))}
          </View>
          <Pressable onPress={() => setDatePickerOpen(true)} style={st.dateBtn}>
            <Ionicons name="calendar-outline" size={16} color={lux.emerald} />
            <T style={[st.dateTxt, !dueDate && { color: lux.inkSoft }]}>{dueDate || 'Set due date (Optional)'}</T>
          </Pressable>
          <FormField label="NOTES" value={desc} onChangeText={setDesc} placeholder="Optional task details…" multiline />
        </FormSectionCard>
      </MasterFormSheet>

      <DobPickerSheet
        visible={datePickerOpen}
        value={dueDate}
        onSelect={setDueDate}
        onClear={() => setDueDate('')}
        onClose={() => setDatePickerOpen(false)}
      />
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    flexDirection: 'row', alignItems: 'center', gap: 11,
    backgroundColor: lux.white, borderRadius: 16, padding: 13,
    borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  chk: {
    width: 24, height: 24, borderRadius: 8,
    borderWidth: 1.8, borderColor: '#B8C6BD',
    alignItems: 'center', justifyContent: 'center',
  },
  chkOn: { backgroundColor: lux.emerald, borderColor: lux.emerald },
  title: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  titleDone: { textDecorationLine: 'line-through', color: lux.inkMuted },
  pill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  pillTxt: { fontFamily: font.bold, fontSize: 9.5 },
  due: { fontFamily: font.med, fontSize: 11, color: lux.inkMuted },
  segBtn: { flex: 1, height: 38, borderRadius: 11, borderWidth: 1, borderColor: '#DCE5DE', backgroundColor: lux.white, alignItems: 'center', justifyContent: 'center' },
  segBtnOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  segTxt: { fontFamily: font.semi, fontSize: 12.5, color: lux.inkSoft },
  segTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  dateBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, paddingHorizontal: 12,
    borderRadius: 11, backgroundColor: '#F7F9F7', borderWidth: 1, borderColor: '#DCE5DE',
  },
  dateTxt: { fontFamily: font.semi, fontSize: 13, color: lux.ink },
});
