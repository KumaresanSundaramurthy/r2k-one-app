/**
 * Filter wrapper for Products (`api/inventory/getPageDetails`).
 * Reuses the app's single common `FilterSheet` shell (sage header/footer bands,
 * swipe-to-dismiss animation, ivory body, emerald active pills) and
 * `FilterPickerRow` (matching the Invoice filter's Customer dropdown).
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
} from 'react-native';

import { FilterPickerRow, FilterPill, FilterSectionLabel, FilterSheet } from '@/lib/ModuleUI';
import { LocationPickerSheet } from '@/lib/PartyFormPickers';
import { View } from '@/lib/ThemeUI';

export type ProductSortKey = 'default' | 'name_asc' | 'name_desc' | 'qty_desc' | 'qty_asc' | 'sell_desc' | 'sell_asc';

export type ProductFilterState = {
  ProductType: string[]; // 'Product' | 'Service'
  CategoryUID: number[];
  SortKey: ProductSortKey;
};

export const EMPTY_PRODUCT_FILTER: ProductFilterState = {
  ProductType: [],
  CategoryUID: [],
  SortKey: 'default',
};

export function countProductFilters(f: ProductFilterState): number {
  let n = 0;
  if (f.ProductType.length > 0) n++;
  if (f.CategoryUID.length > 0) n++;
  if (f.SortKey !== 'default') n++;
  return n;
}

export function productFilterToQuery(f: ProductFilterState): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (f.ProductType.length > 0) out.ProductType = f.ProductType;
  if (f.CategoryUID.length > 0) out.CategoryUID = f.CategoryUID;
  if (f.SortKey === 'name_asc') { out.SortBy = 'ItemName'; out.SortDir = 'ASC'; }
  else if (f.SortKey === 'name_desc') { out.SortBy = 'ItemName'; out.SortDir = 'DESC'; }
  else if (f.SortKey === 'qty_desc') { out.SortBy = 'Qty'; out.SortDir = 'DESC'; }
  else if (f.SortKey === 'qty_asc') { out.SortBy = 'Qty'; out.SortDir = 'ASC'; }
  else if (f.SortKey === 'sell_desc') { out.SortBy = 'SellingPrice'; out.SortDir = 'DESC'; }
  else if (f.SortKey === 'sell_asc') { out.SortBy = 'SellingPrice'; out.SortDir = 'ASC'; }
  return out;
}

export function ProductFilterSheet({
  visible,
  value,
  categories,
  onApply,
  onClose,
}: {
  visible: boolean;
  value: ProductFilterState;
  categories: Array<{ CategoryUID: number; Name: string }>;
  onApply: (next: ProductFilterState) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<ProductFilterState>(value);
  const [catOpen, setCatOpen] = useState(false);
  const wasVisible = useRef(false);

  useEffect(() => {
    if (visible && !wasVisible.current) setDraft(value);
    wasVisible.current = visible;
  }, [visible, value]);

  const toggleStr = (arr: string[], s: string) => (arr.includes(s) ? arr.filter((x) => x !== s) : [...arr, s]);

  const selectedCatId = draft.CategoryUID[0] ?? 0;
  const selectedCatName = selectedCatId > 0
    ? (categories.find((c) => c.CategoryUID === selectedCatId)?.Name ?? '')
    : '';

  return (
    <>
      <FilterSheet
        visible={visible && !catOpen}
        title="Filter Products"
        subtitle="Refine by type, category, or sort order"
        onClose={onClose}
        onReset={() => {
          setDraft(EMPTY_PRODUCT_FILTER);
          onApply(EMPTY_PRODUCT_FILTER);
          onClose();
        }}
        onApply={() => {
          onApply(draft);
          onClose();
        }}
      >
        <FilterSectionLabel title="PRODUCT TYPE" />
        <View style={st.pills}>
          {(['Product', 'Service'] as const).map((t) => (
            <FilterPill
              key={t}
              label={t}
              active={draft.ProductType.includes(t)}
              onPress={() => setDraft((d) => ({ ...d, ProductType: toggleStr(d.ProductType, t) }))}
            />
          ))}
        </View>

        <FilterSectionLabel title="CATEGORY" />
        <FilterPickerRow
          icon="grid-outline"
          value={selectedCatName || null}
          placeholder="All categories"
          onPress={() => setCatOpen(true)}
          onClear={() => setDraft((d) => ({ ...d, CategoryUID: [] }))}
        />

        <FilterSectionLabel title="SORT BY" />
        <View style={st.pills}>
          {([
            { key: 'default', label: 'Default' },
            { key: 'name_asc', label: 'Name A → Z' },
            { key: 'name_desc', label: 'Name Z → A' },
            { key: 'qty_desc', label: 'Stock High → Low' },
            { key: 'qty_asc', label: 'Stock Low → High' },
            { key: 'sell_desc', label: 'Price High → Low' },
            { key: 'sell_asc', label: 'Price Low → High' },
          ] as Array<{ key: ProductSortKey; label: string }>).map((opt) => (
            <FilterPill
              key={opt.key}
              label={opt.label}
              active={draft.SortKey === opt.key}
              onPress={() => setDraft((d) => ({ ...d, SortKey: opt.key }))}
            />
          ))}
        </View>
      </FilterSheet>

      <LocationPickerSheet
        visible={catOpen}
        title="Category"
        placeholder="Search category…"
        items={[
          { id: 0, name: 'All categories' },
          ...categories.map((c) => ({ id: c.CategoryUID, name: c.Name })),
        ]}
        selectedName={selectedCatName || 'All categories'}
        loading={false}
        onSelect={(item) => {
          const id = Number(item.id) || 0;
          setDraft((d) => ({ ...d, CategoryUID: id > 0 ? [id] : [] }));
        }}
        onClose={() => setCatOpen(false)}
      />
    </>
  );
}

const st = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
