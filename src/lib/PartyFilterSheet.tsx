/**
 * Filter wrapper for Customers, Vendors, and Groups.
 * Reuses the app's single common `FilterSheet` shell (sage header/footer bands,
 * swipe-to-dismiss animation, ivory body, and emerald active pills).
 */
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
} from 'react-native';

import { FilterPill, FilterSectionLabel, FilterSheet } from '@/lib/ModuleUI';
import { View } from '@/lib/ThemeUI';

export type PartyFilterState = {
  IsActive?: 0 | 1;
  BalanceType?: 'Debit' | 'Credit';
  CustomerTypeUIDs: number[];
  Tags: string[];
  GroupType: string[];
  SortKey: 'default' | 'name_asc' | 'name_desc' | 'bal_desc' | 'bal_asc';
};

export const EMPTY_PARTY_FILTER: PartyFilterState = {
  IsActive: undefined,
  BalanceType: undefined,
  CustomerTypeUIDs: [],
  Tags: [],
  GroupType: [],
  SortKey: 'default',
};

export function countPartyFilters(f: PartyFilterState): number {
  let n = 0;
  if (f.IsActive === 0 || f.IsActive === 1) n++;
  if (f.BalanceType) n++;
  if (f.CustomerTypeUIDs.length > 0) n++;
  if (f.Tags.length > 0) n++;
  if (f.GroupType.length > 0) n++;
  if (f.SortKey !== 'default') n++;
  return n;
}

export function PartyFilterSheet({
  visible,
  title,
  subtitle = 'Refine by status, balance, or attributes',
  mode,
  value,
  customerTypes = [],
  tags = [],
  groupTypes = [],
  onApply,
  onClose,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  mode: 'customer' | 'vendor' | 'group';
  value: PartyFilterState;
  customerTypes?: Array<{ CustomerTypeUID: number; TypeName: string }>;
  tags?: string[];
  groupTypes?: string[];
  onApply: (next: PartyFilterState) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<PartyFilterState>(value);

  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);

  const toggleNum = (arr: number[], id: number) =>
    arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id];
  const toggleStr = (arr: string[], s: string) =>
    arr.includes(s) ? arr.filter((x) => x !== s) : [...arr, s];

  return (
    <FilterSheet
      visible={visible}
      title={title}
      subtitle={subtitle}
      onClose={onClose}
      onReset={() => {
        setDraft(EMPTY_PARTY_FILTER);
        onApply(EMPTY_PARTY_FILTER);
        onClose();
      }}
      onApply={() => {
        onApply(draft);
        onClose();
      }}
    >
      <FilterSectionLabel title="STATUS" />
      <View style={st.pills}>
        {([
          { label: 'Any', val: undefined },
          { label: 'Active', val: 1 },
          { label: 'Inactive', val: 0 },
        ] as Array<{ label: string; val: 0 | 1 | undefined }>).map((opt) => (
          <FilterPill
            key={opt.label}
            label={opt.label}
            active={draft.IsActive === opt.val}
            onPress={() => setDraft((d) => ({ ...d, IsActive: opt.val }))}
          />
        ))}
      </View>

      {mode !== 'group' && (
        <>
          <FilterSectionLabel title="BALANCE" />
          <View style={st.pills}>
            {([
              { label: 'Any', val: undefined },
              { label: mode === 'customer' ? 'To Collect' : 'Advance', val: 'Debit' },
              { label: 'To Pay', val: 'Credit' },
            ] as Array<{ label: string; val: 'Debit' | 'Credit' | undefined }>).map((opt) => (
              <FilterPill
                key={opt.label}
                label={opt.label}
                active={draft.BalanceType === opt.val}
                onPress={() => setDraft((d) => ({ ...d, BalanceType: opt.val }))}
              />
            ))}
          </View>
        </>
      )}

      {mode === 'customer' && customerTypes.length > 0 && (
        <>
          <FilterSectionLabel title="CUSTOMER TYPE" />
          <View style={st.pills}>
            {customerTypes.map((ct) => (
              <FilterPill
                key={ct.CustomerTypeUID}
                label={ct.TypeName}
                active={draft.CustomerTypeUIDs.includes(ct.CustomerTypeUID)}
                onPress={() => setDraft((d) => ({ ...d, CustomerTypeUIDs: toggleNum(d.CustomerTypeUIDs, ct.CustomerTypeUID) }))}
              />
            ))}
          </View>
        </>
      )}

      {mode === 'customer' && tags.length > 0 && (
        <>
          <FilterSectionLabel title="TAGS" />
          <View style={st.pills}>
            {tags.map((tg) => (
              <FilterPill
                key={tg}
                label={tg}
                active={draft.Tags.includes(tg)}
                onPress={() => setDraft((d) => ({ ...d, Tags: toggleStr(d.Tags, tg) }))}
              />
            ))}
          </View>
        </>
      )}

      {mode === 'group' && groupTypes.length > 0 && (
        <>
          <FilterSectionLabel title="GROUP TYPE" />
          <View style={st.pills}>
            {groupTypes.map((gt) => (
              <FilterPill
                key={gt}
                label={gt}
                active={draft.GroupType.includes(gt)}
                onPress={() => setDraft((d) => ({ ...d, GroupType: toggleStr(d.GroupType, gt) }))}
              />
            ))}
          </View>
        </>
      )}

      {mode !== 'group' && (
        <>
          <FilterSectionLabel title="SORT BY" />
          <View style={st.pills}>
            {([
              { label: 'Default', val: 'default' },
              { label: 'Name A → Z', val: 'name_asc' },
              { label: 'Name Z → A', val: 'name_desc' },
              { label: 'Balance High → Low', val: 'bal_desc' },
              { label: 'Balance Low → High', val: 'bal_asc' },
            ] as Array<{ label: string; val: PartyFilterState['SortKey'] }>).map((opt) => (
              <FilterPill
                key={opt.val}
                label={opt.label}
                active={draft.SortKey === opt.val}
                onPress={() => setDraft((d) => ({ ...d, SortKey: opt.val }))}
              />
            ))}
          </View>
        </>
      )}
    </FilterSheet>
  );
}

const st = StyleSheet.create({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
