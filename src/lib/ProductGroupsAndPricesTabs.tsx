/**
 * Products sub-tabs: Groups (Combos / Bundles) and Price Lists.
 * Reuses `FilterSheet`, `DetailSheet`, `DetailStatusToggle`, `MasterFormSheet`,
 * `FormSectionCard`, `BrandLoader`, and `Toast`.
 */
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, TextInput, View,
} from 'react-native';

import {
  ApiError, ProductDropdowns, Session, deletePriceList, deleteProduct, getComboDetail,
  getPriceListForEdit, getProductDropdowns, getProductGroupsPage, getProductPriceListsPage,
  saveComboItem, savePriceList, searchItemsForBOM, toggleProductStatus,
} from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { BrandLoader } from '@/lib/BrandLoader';
import {
  DetailHeroCard, DetailInfoRow, DetailSection, DetailSheet, DetailStatusToggle,
  detailFooterStyles as df,
} from '@/lib/DetailSheet';
import { FormField, FormRow, FormSectionCard, MasterFormSheet } from '@/lib/MasterFormSheet';
import {
  FilterPill, FilterSectionLabel, FilterSheet, ModuleEmptyState, SearchFilterRow,
  moduleStyles as ms,
} from '@/lib/ModuleUI';
import { T } from '@/lib/T';
import { useToast } from '@/lib/Toast';

type TabProps = {
  session: Session;
  createTick: number;
  canEdit: boolean;
  canDelete: boolean;
  onTotalChange?: (total: number) => void;
};

const ROW_LIMIT = 25;

/* ── 1. Groups (Combo Items) Tab ── */
export function ProductGroupsTab({ session, createTick, canEdit, canDelete, onTotalChange }: TabProps) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [statusFilter, setStatusFilter] = useState<undefined | 0 | 1>(undefined);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<undefined | 0 | 1>(undefined);

  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  const [selected, setSelected] = useState<Record<string, any> | null>(null);
  const [selComponents, setSelComponents] = useState<Array<Record<string, any>>>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  /* Form */
  const [formOpen, setFormOpen] = useState(false);
  const [editUID, setEditUID] = useState<number | undefined>(undefined);
  const [drops, setDrops] = useState<ProductDropdowns | null>(null);
  const [comboName, setComboName] = useState('');
  const [sellPrice, setSellPrice] = useState('');
  const [buyPrice, setBuyPrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [taxUID, setTaxUID] = useState(0);
  const [unitUID, setUnitUID] = useState(0);
  const [desc, setDesc] = useState('');
  const [components, setComponents] = useState<Array<{ ItemUID: number; Name: string; Qty: number }>>([]);
  const [bomQuery, setBomQuery] = useState('');
  const [bomOpts, setBomOpts] = useState<Array<Record<string, any>>>([]);
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (createTick > 0) openForm(null);
  }, [createTick]);

  const fetchPage = useCallback(async (pg: number, replace: boolean) => {
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setLoadingMore(true);
    try {
      const extra: Record<string, unknown> = {};
      if (statusFilter === 0 || statusFilter === 1) extra.StatusFilter = [statusFilter];
      const res = await getProductGroupsPage(session, pg, debounced, ROW_LIMIT, extra);
      if (id !== reqId.current) return;
      setRows((p) => (replace ? res.rows : [...p, ...res.rows]));
      setTotal(res.total);
      setPageNo(res.pageNo);
      onTotalChange?.(res.total);
    } catch (e: any) {
      if (id === reqId.current && replace) setError(e?.message ?? 'Failed to load combo groups.');
    } finally {
      if (id === reqId.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [session, debounced, statusFilter, onTotalChange]);

  useEffect(() => { fetchPage(1, true); }, [fetchPage]);

  useEffect(() => {
    if (!formOpen) return;
    const t = setTimeout(() => {
      searchItemsForBOM(session, bomQuery).then(setBomOpts).catch(() => setBomOpts([]));
    }, 240);
    return () => clearTimeout(t);
  }, [formOpen, bomQuery, session]);

  const openDetail = async (row: Record<string, any>) => {
    setSelected(row);
    setSelComponents([]);
    setDetailLoading(true);
    try {
      const res = await getComboDetail(session, Number(row.ProductUID));
      setSelected(res.Data && Object.keys(res.Data).length > 0 ? { ...row, ...res.Data } : row);
      setSelComponents(res.Components);
    } catch { /* keep list row */ } finally {
      setDetailLoading(false);
    }
  };

  const openForm = (row: Record<string, any> | null, comps: Array<Record<string, any>> = []) => {
    setFormErr('');
    setEditUID(row ? Number(row.ProductUID) : undefined);
    setComboName(row ? String(row.ItemName ?? '') : '');
    setSellPrice(row?.SellingPrice != null ? String(row.SellingPrice) : '');
    setBuyPrice(row?.PurchasePrice != null ? String(row.PurchasePrice) : '');
    setMrp(row?.MRP != null ? String(row.MRP) : '');
    setDesc(row ? String(row.Description ?? '') : '');
    setComponents(
      comps.map((c) => ({
        ItemUID: Number(c.ComponentProductUID ?? c.ItemUID ?? c.ProductUID ?? 0),
        Name: String(c.ItemName ?? c.Name ?? ''),
        Qty: Number(c.Qty ?? c.Quantity ?? 1) || 1,
      })).filter((c) => c.ItemUID > 0),
    );
    setBomQuery('');
    getProductDropdowns(session).then((d) => {
      setDrops(d);
      setTaxUID(Number(row?.TaxDetailsUID ?? d.taxDetails[0]?.TaxDetailsUID ?? 0));
      setUnitUID(Number(row?.PrimaryUnitUID ?? d.primaryUnit[0]?.PrimaryUnitUID ?? 0));
    }).catch(() => {});
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setFormErr('');
    if (!comboName.trim()) { setFormErr('Group / combo name is required.'); return; }
    if (!Number(sellPrice) || Number(sellPrice) <= 0) { setFormErr('Enter a valid selling price.'); return; }
    if (components.length < 2) { setFormErr('Add at least 2 component items to create a combo group.'); return; }
    setSaving(true);
    try {
      await saveComboItem(session, {
        ComboName: comboName.trim(),
        ComboSellingPrice: Number(sellPrice),
        ComboPurchasePrice: Number(buyPrice) || 0,
        ComboMRP: Number(mrp) || 0,
        ComboTaxPercentage: taxUID || 1,
        ComboSellingTaxOption: 1,
        ComboPurchaseTaxOption: 1,
        ComboPrimaryUnit: unitUID || 1,
        ComboDescription: desc.trim(),
        ComboComponentsData: JSON.stringify(components.map((c) => ({ ItemUID: c.ItemUID, Qty: c.Qty }))),
      }, editUID);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.success(`Combo "${comboName.trim()}" ${editUID ? 'updated' : 'created'}.`);
      setFormOpen(false);
      fetchPage(1, true);
    } catch (e: any) {
      setFormErr(e instanceof ApiError ? e.message : 'Could not save combo group.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search combo groups…"
          activeCount={statusFilter !== undefined ? 1 : 0}
          onOpenFilter={() => { setDraftStatus(statusFilter); setFilterOpen(true); }}
        />
      </View>
      <View style={{ flex: 1, marginTop: 10 }}>
        {loading && rows.length === 0 ? (
          <View style={ms.center}><BrandLoader size={22} /></View>
        ) : error && rows.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => fetchPage(1, true)} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r) => String(r.ProductUID)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPage(1, true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            onEndReached={() => { if (!loading && !loadingMore && rows.length < total) fetchPage(pageNo + 1, false); }}
            onEndReachedThreshold={0.35}
            renderItem={({ item }) => {
              const active = Number(item.IsActive ?? 1) === 1;
              return (
                <Pressable onPress={() => openDetail(item)} style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: lux.violetTint }]}>
                    <Ionicons name="git-merge-outline" size={18} color={lux.violet} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={st.name} numberOfLines={1}>{String(item.ItemName ?? '')}</T>
                    <T style={st.meta} numberOfLines={1}>
                      {Number(item.SellingPrice ?? 0) > 0 ? `Sell ₹${fmtIndian(Number(item.SellingPrice))}` : 'Bundle item'}
                    </T>
                  </View>
                  <View style={[st.pill, { backgroundColor: active ? lux.sageTint : '#EEF0F2' }]}>
                    <T style={[st.pillTxt, { color: active ? lux.emeraldDeep : lux.inkMuted }]}>{active ? 'Active' : 'Inactive'}</T>
                  </View>
                </Pressable>
              );
            }}
            ListFooterComponent={loadingMore ? <View style={ms.footerLoader}><ActivityIndicator size="small" color={lux.emerald} /></View> : undefined}
            ListEmptyComponent={
              <ModuleEmptyState
                icon="git-merge-outline"
                title="No combo groups yet"
                subtitle="Bundle 2 or more items into a single selling package."
                actionLabel={debounced || statusFilter !== undefined ? 'Clear filters' : undefined}
                onAction={debounced || statusFilter !== undefined ? () => { setSearch(''); setDebounced(''); setStatusFilter(undefined); } : undefined}
              />
            }
          />
        )}
      </View>

      <FilterSheet
        visible={filterOpen}
        title="Filter Combo Groups"
        subtitle="Filter by active status"
        onClose={() => setFilterOpen(false)}
        onReset={() => { setStatusFilter(undefined); setDraftStatus(undefined); setFilterOpen(false); }}
        onApply={() => { setStatusFilter(draftStatus); setFilterOpen(false); }}
      >
        <FilterSectionLabel title="STATUS" />
        <View style={st.pills}>
          <FilterPill label="Any" active={draftStatus === undefined} onPress={() => setDraftStatus(undefined)} />
          <FilterPill label="Active" active={draftStatus === 1} onPress={() => setDraftStatus(1)} />
          <FilterPill label="Inactive" active={draftStatus === 0} onPress={() => setDraftStatus(0)} />
        </View>
      </FilterSheet>

      <DetailSheet
        visible={!!selected}
        title={String(selected?.ItemName ?? 'Combo Group')}
        subtitle={`${selComponents.length} component${selComponents.length === 1 ? '' : 's'}`}
        icon="git-merge-outline"
        loading={detailLoading}
        onClose={() => setSelected(null)}
        footer={
          selected ? (
            <>
              {canDelete && (
                <Pressable
                  onPress={() => {
                    const uid = Number(selected.ProductUID);
                    const nm = String(selected.ItemName ?? '');
                    Alert.alert('Delete Combo', `Delete "${nm}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete', style: 'destructive',
                        onPress: async () => {
                          try {
                            await deleteProduct(session, uid);
                            setSelected(null);
                            toast.success(`Combo "${nm}" deleted.`);
                            fetchPage(1, true);
                          } catch (e: any) { toast.error(e instanceof ApiError ? e.message : 'Delete failed.'); }
                        },
                      },
                    ]);
                  }}
                  style={st.delBtn}
                >
                  <Ionicons name="trash-outline" size={17} color={lux.red} />
                </Pressable>
              )}
              {canEdit && (
                <Pressable
                  onPress={() => {
                    const r = selected;
                    const comps = selComponents;
                    setSelected(null);
                    setTimeout(() => openForm(r, comps), 180);
                  }}
                  style={df.btnPrimary}
                >
                  <Ionicons name="create-outline" size={15} color="#FFFFFF" />
                  <T style={df.btnPrimaryTxt}>Edit</T>
                </Pressable>
              )}
            </>
          ) : undefined
        }
      >
        <DetailHeroCard
          label="SELLING PRICE"
          value={Number(selected?.SellingPrice ?? 0) > 0 ? `₹${fmtIndian(Number(selected?.SellingPrice))}` : '—'}
          valueColor={lux.emeraldDeep}
          statusText={Number(selected?.IsActive ?? 1) === 1 ? 'Active' : 'Inactive'}
          statusBg={Number(selected?.IsActive ?? 1) === 1 ? lux.sageTint : '#EEF0F2'}
          statusFg={Number(selected?.IsActive ?? 1) === 1 ? lux.emeraldDeep : lux.inkMuted}
          kpis={[
            { label: 'Purchase', value: Number(selected?.PurchasePrice ?? 0) > 0 ? `₹${fmtIndian(Number(selected?.PurchasePrice))}` : '—' },
            { label: 'MRP', value: Number(selected?.MRP ?? 0) > 0 ? `₹${fmtIndian(Number(selected?.MRP))}` : '—' },
            { label: 'Items', value: String(selComponents.length) },
          ]}
        />
        <DetailStatusToggle
          active={Number(selected?.IsActive ?? 1) === 1}
          busy={statusBusy}
          disabled={!canEdit}
          entityLabel="Combo"
          onToggle={async (next) => {
            if (!selected || statusBusy) return;
            const flag: 0 | 1 = next ? 1 : 0;
            const uid = Number(selected.ProductUID);
            setStatusBusy(true);
            try {
              await toggleProductStatus(session, uid, flag);
              setSelected((p) => (p ? { ...p, IsActive: flag } : p));
              setRows((p) => p.map((r) => (Number(r.ProductUID) === uid ? { ...r, IsActive: flag } : r)));
              toast.success(`Combo marked ${next ? 'Active' : 'Inactive'}.`);
            } catch (e: any) { toast.error(e instanceof ApiError ? e.message : 'Status update failed.'); }
            finally { setStatusBusy(false); }
          }}
        />
        <DetailSection title="COMPONENTS" rightBadge={`${selComponents.length}`}>
          {selComponents.map((c, i) => (
            <DetailInfoRow
              key={String(c.ComponentProductUID ?? c.ItemUID ?? i)}
              label={String(c.ItemName ?? c.Name ?? 'Item')}
              value={`× ${Number(c.Qty ?? c.Quantity ?? 1)}`}
              divided={i > 0}
            />
          ))}
        </DetailSection>
      </DetailSheet>

      <MasterFormSheet
        visible={formOpen}
        title={editUID ? 'Edit Combo Group' : 'New Combo Group'}
        subtitle="Combine at least 2 items into a bundle"
        icon="git-merge-outline"
        saving={saving}
        saveLabel={editUID ? 'Update' : 'Save Combo'}
        error={formErr}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      >
        <FormSectionCard title="Bundle Details" subtitle="Pricing & tax" icon="git-merge-outline" iconBg={lux.violetTint} iconColor={lux.violet}>
          <FormField label="COMBO NAME" value={comboName} onChangeText={setComboName} placeholder="e.g. Starter Service Kit" required />
          <FormRow>
            <FormField label="SELLING PRICE" value={sellPrice} onChangeText={setSellPrice} placeholder="0.00" keyboardType="decimal-pad" prefix="₹" required flex={1} />
            <FormField label="PURCHASE" value={buyPrice} onChangeText={setBuyPrice} placeholder="0.00" keyboardType="decimal-pad" prefix="₹" flex={1} />
            <FormField label="MRP" value={mrp} onChangeText={setMrp} placeholder="0.00" keyboardType="decimal-pad" prefix="₹" flex={1} />
          </FormRow>
          {(drops?.taxDetails ?? []).length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
              {(drops?.taxDetails ?? []).map((tx) => {
                const id = Number(tx.TaxDetailsUID ?? 0);
                return (
                  <Pressable key={id} onPress={() => setTaxUID(id)} style={[st.chip, taxUID === id && st.chipOn]}>
                    <T style={[st.chipTxt, taxUID === id && st.chipTxtOn]}>{tx.TaxName || `${tx.Percentage ?? 0}%`}</T>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
          <FormField label="DESCRIPTION" value={desc} onChangeText={setDesc} placeholder="Optional bundle description…" multiline />
        </FormSectionCard>

        <FormSectionCard title="Component Items" subtitle={`${components.length} selected (min 2)`} icon="cube-outline" iconBg={lux.sageTint} iconColor={lux.emerald}>
          {components.map((c, idx) => (
            <View key={c.ItemUID} style={st.compRow}>
              <T style={[st.name, { flex: 1 }]} numberOfLines={1}>{c.Name}</T>
              <Pressable onPress={() => setComponents((p) => p.map((x, i) => (i === idx ? { ...x, Qty: Math.max(1, x.Qty - 1) } : x)))} style={st.qtyBtn}>
                <Ionicons name="remove" size={14} color={lux.ink} />
              </Pressable>
              <T style={st.qtyNum}>{c.Qty}</T>
              <Pressable onPress={() => setComponents((p) => p.map((x, i) => (i === idx ? { ...x, Qty: x.Qty + 1 } : x)))} style={st.qtyBtn}>
                <Ionicons name="add" size={14} color={lux.ink} />
              </Pressable>
              <Pressable onPress={() => setComponents((p) => p.filter((_, i) => i !== idx))} hitSlop={6}>
                <Ionicons name="trash-outline" size={16} color={lux.red} />
              </Pressable>
            </View>
          ))}
          <TextInput
            value={bomQuery}
            onChangeText={setBomQuery}
            placeholder="Search item to add…"
            placeholderTextColor={lux.inkSoft}
            style={st.searchInp}
          />
          <View style={{ gap: 6 }}>
            {bomOpts.slice(0, 6).map((it) => {
              const uid = Number(it.ProductUID ?? it.id ?? 0);
              const nm = String(it.ItemName ?? it.text ?? it.Name ?? '');
              const already = components.some((c) => c.ItemUID === uid);
              return (
                <Pressable
                  key={uid}
                  disabled={already}
                  onPress={() => setComponents((p) => [...p, { ItemUID: uid, Name: nm, Qty: 1 }])}
                  style={[st.optRow, already && { opacity: 0.45 }]}
                >
                  <T style={st.optTxt} numberOfLines={1}>{nm}</T>
                  <Ionicons name={already ? 'checkmark-circle' : 'add-circle-outline'} size={18} color={already ? lux.emerald : lux.inkSoft} />
                </Pressable>
              );
            })}
          </View>
        </FormSectionCard>
      </MasterFormSheet>
    </View>
  );
}

/* ── 2. Price Lists Tab ── */
export function ProductPriceListsTab({ session, createTick, canEdit, canDelete, onTotalChange }: TabProps) {
  const toast = useToast();
  const [search, setSearch] = useState('');
  const [debounced, setDebounced] = useState('');
  const [statusFilter, setStatusFilter] = useState<undefined | 0 | 1>(undefined);
  const [assignedFilter, setAssignedFilter] = useState<string[]>([]);
  const [scopeFilter, setScopeFilter] = useState<string[]>([]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState<undefined | 0 | 1>(undefined);
  const [draftAssigned, setDraftAssigned] = useState<string[]>([]);
  const [draftScope, setDraftScope] = useState<string[]>([]);

  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [total, setTotal] = useState(0);
  const [pageNo, setPageNo] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const reqId = useRef(0);

  const [selected, setSelected] = useState<Record<string, any> | null>(null);
  const [selDetail, setSelDetail] = useState<Record<string, any> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [formOpen, setFormOpen] = useState(false);
  const [editUID, setEditUID] = useState(0);
  const [plName, setPlName] = useState('');
  const [plDesc, setPlDesc] = useState('');
  const [plStatus, setPlStatus] = useState<0 | 1>(1);
  const [priority, setPriority] = useState('1');
  const [assignedTo, setAssignedTo] = useState<'All' | 'Groups' | 'Customers'>('All');
  const [scope, setScope] = useState<'All' | 'Specific'>('All');
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 280);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    if (createTick > 0) openForm(null);
  }, [createTick]);

  const activeCount = (statusFilter !== undefined ? 1 : 0) + (assignedFilter.length > 0 ? 1 : 0) + (scopeFilter.length > 0 ? 1 : 0);

  const fetchPage = useCallback(async (pg: number, replace: boolean) => {
    const id = ++reqId.current;
    if (replace) { setLoading(true); setError(''); } else setLoadingMore(true);
    try {
      const extra: Record<string, unknown> = {};
      if (statusFilter === 0 || statusFilter === 1) extra.StatusFilter = [statusFilter];
      if (assignedFilter.length > 0) extra.AssignedToFilter = assignedFilter;
      if (scopeFilter.length > 0) extra.ScopeFilter = scopeFilter;
      const res = await getProductPriceListsPage(session, pg, debounced, ROW_LIMIT, extra);
      if (id !== reqId.current) return;
      setRows((p) => (replace ? res.rows : [...p, ...res.rows]));
      setTotal(res.total);
      setPageNo(res.pageNo);
      onTotalChange?.(res.total);
    } catch (e: any) {
      if (id === reqId.current && replace) setError(e?.message ?? 'Failed to load price lists.');
    } finally {
      if (id === reqId.current) { setLoading(false); setLoadingMore(false); setRefreshing(false); }
    }
  }, [session, debounced, statusFilter, assignedFilter, scopeFilter, onTotalChange]);

  useEffect(() => { fetchPage(1, true); }, [fetchPage]);

  const openDetail = async (row: Record<string, any>) => {
    setSelected(row);
    setSelDetail(null);
    setDetailLoading(true);
    try {
      const det = await getPriceListForEdit(session, Number(row.PriceListUID));
      setSelDetail(det);
    } catch { /* keep summary row */ } finally {
      setDetailLoading(false);
    }
  };

  const openForm = (row: Record<string, any> | null) => {
    setFormErr('');
    setEditUID(row ? Number(row.PriceListUID ?? 0) : 0);
    setPlName(row ? String(row.Name ?? '') : '');
    setPlDesc(row ? String(row.Description ?? '') : '');
    setPlStatus(Number(row?.Status ?? 1) === 0 ? 0 : 1);
    setPriority(row?.Priority != null ? String(row.Priority) : '1');
    setAssignedTo((row?.AssignedToType as any) || 'All');
    setScope((row?.Scope as any) || 'All');
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setFormErr('');
    if (!plName.trim()) { setFormErr('Price list name is required.'); return; }
    setSaving(true);
    try {
      await savePriceList(session, {
        PLUID: editUID,
        Name: plName.trim(),
        Description: plDesc.trim(),
        Status: plStatus,
        Priority: Number(priority) || 1,
        AssignedToType: assignedTo,
        Scope: scope,
        GlobalBasedOn: 'SellingPrice',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.success(`Price list "${plName.trim()}" ${editUID > 0 ? 'updated' : 'created'}.`);
      setFormOpen(false);
      fetchPage(1, true);
    } catch (e: any) {
      setFormErr(e instanceof ApiError ? e.message : 'Could not save price list.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <View style={{ flex: 1 }}>
      <View style={ms.pad}>
        <SearchFilterRow
          value={search}
          onChangeText={setSearch}
          placeholder="Search price lists…"
          activeCount={activeCount}
          onOpenFilter={() => {
            setDraftStatus(statusFilter);
            setDraftAssigned(assignedFilter);
            setDraftScope(scopeFilter);
            setFilterOpen(true);
          }}
        />
      </View>
      <View style={{ flex: 1, marginTop: 10 }}>
        {loading && rows.length === 0 ? (
          <View style={ms.center}><BrandLoader size={22} /></View>
        ) : error && rows.length === 0 ? (
          <View style={ms.center}>
            <T style={ms.errTxt}>{error}</T>
            <Pressable onPress={() => fetchPage(1, true)} style={ms.retryBtn}><T style={ms.retryTxt}>Retry</T></Pressable>
          </View>
        ) : (
          <FlatList
            data={rows}
            keyExtractor={(r) => String(r.PriceListUID)}
            ItemSeparatorComponent={() => <View style={{ height: 9 }} />}
            contentContainerStyle={[ms.listBody, rows.length === 0 && { flexGrow: 1 }]}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchPage(1, true); }} tintColor={lux.emerald} colors={[lux.emerald]} />}
            onEndReached={() => { if (!loading && !loadingMore && rows.length < total) fetchPage(pageNo + 1, false); }}
            onEndReachedThreshold={0.35}
            renderItem={({ item }) => {
              const active = Number(item.Status ?? item.IsActive ?? 1) === 1;
              return (
                <Pressable onPress={() => openDetail(item)} style={st.card}>
                  <View style={[st.iconBox, { backgroundColor: lux.tealTint }]}>
                    <Ionicons name="pricetags-outline" size={18} color={lux.teal} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <T style={st.name} numberOfLines={1}>{String(item.Name ?? '')}</T>
                    <T style={st.meta} numberOfLines={1}>
                      {[`Assigned: ${item.AssignedToType ?? 'All'}`, `Scope: ${item.Scope ?? 'All'}`, `P${item.Priority ?? 1}`].join(' · ')}
                    </T>
                  </View>
                  <View style={[st.pill, { backgroundColor: active ? lux.sageTint : '#EEF0F2' }]}>
                    <T style={[st.pillTxt, { color: active ? lux.emeraldDeep : lux.inkMuted }]}>{active ? 'Active' : 'Inactive'}</T>
                  </View>
                </Pressable>
              );
            }}
            ListFooterComponent={loadingMore ? <View style={ms.footerLoader}><ActivityIndicator size="small" color={lux.emerald} /></View> : undefined}
            ListEmptyComponent={
              <ModuleEmptyState
                icon="pricetags-outline"
                title="No price lists found"
                actionLabel={debounced || activeCount > 0 ? 'Clear filters' : undefined}
                onAction={debounced || activeCount > 0 ? () => { setSearch(''); setDebounced(''); setStatusFilter(undefined); setAssignedFilter([]); setScopeFilter([]); } : undefined}
              />
            }
          />
        )}
      </View>

      <FilterSheet
        visible={filterOpen}
        title="Filter Price Lists"
        subtitle="Refine by status, audience, or scope"
        onClose={() => setFilterOpen(false)}
        onReset={() => {
          setStatusFilter(undefined); setAssignedFilter([]); setScopeFilter([]);
          setDraftStatus(undefined); setDraftAssigned([]); setDraftScope([]);
          setFilterOpen(false);
        }}
        onApply={() => {
          setStatusFilter(draftStatus); setAssignedFilter(draftAssigned); setScopeFilter(draftScope);
          setFilterOpen(false);
        }}
      >
        <FilterSectionLabel title="STATUS" />
        <View style={st.pills}>
          <FilterPill label="Any" active={draftStatus === undefined} onPress={() => setDraftStatus(undefined)} />
          <FilterPill label="Active" active={draftStatus === 1} onPress={() => setDraftStatus(1)} />
          <FilterPill label="Inactive" active={draftStatus === 0} onPress={() => setDraftStatus(0)} />
        </View>
        <FilterSectionLabel title="ASSIGNED TO" />
        <View style={st.pills}>
          {(['All', 'Groups', 'Customers'] as const).map((a) => (
            <FilterPill key={a} label={a} active={draftAssigned.includes(a)} onPress={() => setDraftAssigned((p) => toggle(p, a))} />
          ))}
        </View>
        <FilterSectionLabel title="SCOPE" />
        <View style={st.pills}>
          {(['All', 'Specific'] as const).map((sc) => (
            <FilterPill key={sc} label={sc} active={draftScope.includes(sc)} onPress={() => setDraftScope((p) => toggle(p, sc))} />
          ))}
        </View>
      </FilterSheet>

      <DetailSheet
        visible={!!selected}
        title={String(selected?.Name ?? 'Price List')}
        subtitle={`Priority ${selected?.Priority ?? 1} · ${selected?.AssignedToType ?? 'All'}`}
        icon="pricetags-outline"
        loading={detailLoading}
        onClose={() => setSelected(null)}
        footer={
          selected ? (
            <>
              {canDelete && (
                <Pressable
                  onPress={() => {
                    const uid = Number(selected.PriceListUID);
                    const nm = String(selected.Name ?? '');
                    Alert.alert('Delete Price List', `Delete "${nm}"?`, [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Delete', style: 'destructive',
                        onPress: async () => {
                          try {
                            await deletePriceList(session, uid);
                            setSelected(null);
                            toast.success(`Price list "${nm}" deleted.`);
                            fetchPage(1, true);
                          } catch (e: any) { toast.error(e instanceof ApiError ? e.message : 'Delete failed.'); }
                        },
                      },
                    ]);
                  }}
                  style={st.delBtn}
                >
                  <Ionicons name="trash-outline" size={17} color={lux.red} />
                </Pressable>
              )}
              {canEdit && (
                <Pressable
                  onPress={() => { const r = selDetail ?? selected; setSelected(null); setTimeout(() => openForm(r), 180); }}
                  style={df.btnPrimary}
                >
                  <Ionicons name="create-outline" size={15} color="#FFFFFF" />
                  <T style={df.btnPrimaryTxt}>Edit</T>
                </Pressable>
              )}
            </>
          ) : undefined
        }
      >
        <DetailSection title="PRICE LIST CONFIG">
          <DetailInfoRow icon="pricetags-outline" label="Assigned To" value={selDetail?.AssignedToType ?? selected?.AssignedToType} />
          <DetailInfoRow icon="options-outline" label="Scope" value={selDetail?.Scope ?? selected?.Scope} divided />
          <DetailInfoRow icon="flag-outline" label="Priority" value={String(selDetail?.Priority ?? selected?.Priority ?? 1)} divided />
          <DetailInfoRow icon="calendar-outline" label="Valid From" value={selDetail?.ValidFrom ?? selected?.ValidFrom} divided />
          <DetailInfoRow icon="calendar-outline" label="Valid To" value={selDetail?.ValidTo ?? selected?.ValidTo} divided />
          <DetailInfoRow icon="document-text-outline" label="Description" value={selDetail?.Description ?? selected?.Description} divided />
        </DetailSection>
        {Array.isArray(selDetail?.Discounts) && selDetail.Discounts.length > 0 && (
          <DetailSection title="GLOBAL DISCOUNTS" rightBadge={`${selDetail.Discounts.length}`}>
            {selDetail.Discounts.map((dc: any, i: number) => (
              <DetailInfoRow
                key={i}
                label={String(dc.CustomerTypeName ?? `Type #${dc.CustomerTypeUID}`)}
                value={`${dc.DiscountValue}${dc.DiscountType === 'Percent' ? '%' : ' ₹'}`}
                divided={i > 0}
              />
            ))}
          </DetailSection>
        )}
        {Array.isArray(selDetail?.Rules) && selDetail.Rules.length > 0 && (
          <DetailSection title="ITEM RULES" rightBadge={`${selDetail.Rules.length}`}>
            {selDetail.Rules.slice(0, 15).map((rl: any, i: number) => (
              <DetailInfoRow key={i} label={String(rl.ItemName ?? `Product #${rl.ProductUID}`)} value={`₹${fmtIndian(Number(rl.Price ?? 0))}`} divided={i > 0} />
            ))}
          </DetailSection>
        )}
      </DetailSheet>

      <MasterFormSheet
        visible={formOpen}
        title={editUID > 0 ? 'Edit Price List' : 'New Price List'}
        subtitle="Configure custom pricing tiers"
        icon="pricetags-outline"
        saving={saving}
        saveLabel={editUID > 0 ? 'Update' : 'Save Price List'}
        error={formErr}
        onClose={() => setFormOpen(false)}
        onSave={handleSave}
      >
        <FormSectionCard title="Price List Settings" subtitle="Scope, audience & priority" icon="pricetags-outline" iconBg={lux.tealTint} iconColor={lux.teal}>
          <FormField label="NAME" value={plName} onChangeText={setPlName} placeholder="e.g. Wholesale Q1" required />
          <FormRow>
            <FormField label="PRIORITY" value={priority} onChangeText={setPriority} placeholder="1" keyboardType="number-pad" flex={1} />
            <View style={{ flex: 1.4, gap: 4 }}>
              <T style={st.lbl}>STATUS</T>
              <View style={{ flexDirection: 'row', gap: 6, height: 42 }}>
                <Pressable onPress={() => setPlStatus(1)} style={[st.segBtn, plStatus === 1 && st.segBtnOn]}><T style={[st.segTxt, plStatus === 1 && st.segTxtOn]}>Active</T></Pressable>
                <Pressable onPress={() => setPlStatus(0)} style={[st.segBtn, plStatus === 0 && st.segBtnOn]}><T style={[st.segTxt, plStatus === 0 && st.segTxtOn]}>Inactive</T></Pressable>
              </View>
            </View>
          </FormRow>
          <View style={{ gap: 5 }}>
            <T style={st.lbl}>ASSIGNED TO</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['All', 'Groups', 'Customers'] as const).map((a) => (
                <Pressable key={a} onPress={() => setAssignedTo(a)} style={[st.chip, assignedTo === a && st.chipOn]}>
                  <T style={[st.chipTxt, assignedTo === a && st.chipTxtOn]}>{a}</T>
                </Pressable>
              ))}
            </View>
          </View>
          <View style={{ gap: 5 }}>
            <T style={st.lbl}>SCOPE</T>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {(['All', 'Specific'] as const).map((sc) => (
                <Pressable key={sc} onPress={() => setScope(sc)} style={[st.chip, scope === sc && st.chipOn]}>
                  <T style={[st.chipTxt, scope === sc && st.chipTxtOn]}>{sc}</T>
                </Pressable>
              ))}
            </View>
          </View>
          <FormField label="DESCRIPTION" value={plDesc} onChangeText={setPlDesc} placeholder="Optional notes…" multiline />
        </FormSectionCard>
      </MasterFormSheet>
    </View>
  );
}

const st = StyleSheet.create({
  card: {
    backgroundColor: lux.white, borderRadius: 17, paddingVertical: 11, paddingHorizontal: 13,
    flexDirection: 'row', alignItems: 'center', gap: 11, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  iconBox: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },
  meta: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  pillTxt: { fontFamily: font.bold, fontSize: 10 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lbl: { fontFamily: font.bold, fontSize: 10, letterSpacing: 0.65, color: '#566A60' },
  segBtn: { flex: 1, borderRadius: 11, backgroundColor: lux.white, borderWidth: 1, borderColor: '#DCE5DE', alignItems: 'center', justifyContent: 'center' },
  segBtnOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  segTxt: { fontFamily: font.semi, fontSize: 12.5, color: lux.inkSoft },
  segTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#F3F6F4', borderWidth: 1, borderColor: '#DCE5DE' },
  chipOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  chipTxt: { fontFamily: font.semi, fontSize: 12, color: lux.inkSoft },
  chipTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  delBtn: { width: 44, height: 46, borderRadius: 13, backgroundColor: lux.redTint, borderWidth: 1, borderColor: '#F4CBD5', alignItems: 'center', justifyContent: 'center' },
  compRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#EEF2EF' },
  qtyBtn: { width: 26, height: 26, borderRadius: 8, backgroundColor: lux.surfaceSoft, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: lux.line },
  qtyNum: { fontFamily: font.bold, fontSize: 13, color: lux.ink, minWidth: 20, textAlign: 'center' },
  searchInp: { height: 40, borderRadius: 10, borderWidth: 1, borderColor: '#DCE5DE', backgroundColor: '#F7F9F7', paddingHorizontal: 11, fontFamily: font.med, fontSize: 13, color: lux.ink },
  optRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 11, paddingVertical: 9, borderRadius: 10, backgroundColor: '#F8FAF8', borderWidth: 1, borderColor: '#E3EBE5' },
  optTxt: { flex: 1, fontFamily: font.semi, fontSize: 12.5, color: lux.ink },
});
