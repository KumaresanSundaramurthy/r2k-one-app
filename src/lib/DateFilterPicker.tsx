/**
 * Shared date filter pill + grouped dropdown for all transaction list screens.
 * Drop it inside a flex row (flex: 1) — the dropdown floats absolutely below the pill.
 */
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { T } from '@/lib/T';
import { app } from '@/lib/appTheme';
import { DatePreset, PRESET_GROUPS, PRESET_MAP, presetDates, fmtDate } from '@/lib/datePresets';

type Props = {
  /** Currently selected preset key */
  preset: DatePreset;
  /**
   * Called when the user picks a preset.
   * @param key - the selected DatePreset key
   */
  onChange: (key: DatePreset) => void;
  /** Module accent colour used for active state */
  accent: string;
  /** Module accent tint for highlight background */
  accentTint: string;
  /** PHP date format from org settings (e.g. 'd M Y'); defaults to 'd M Y' */
  dateFmt?: string;
};

const DEFAULT_FMT = 'd M Y';

/**
 * Formats a date range for a preset into a short human-readable string.
 * @param key - DatePreset key
 * @param fmt - PHP date format
 * @returns formatted range string or empty
 */
function rangePreview(key: DatePreset, fmt: string): string {
  if (key === 'custom') return '';
  const { DateFrom, DateTo } = presetDates(key);
  if (!DateFrom && !DateTo) return '';
  const f = fmtDate(DateFrom ?? '', fmt);
  const t = fmtDate(DateTo ?? '', fmt);
  if (!f) return '';
  if (f === t) return f;
  return `${f} – ${t}`;
}

/**
 * Reusable date-range picker pill + grouped dropdown.
 * Manages its own open/close state; dropdown floats via absolute positioning.
 * @param preset - current date preset key
 * @param onChange - called with new key on selection
 * @param accent - module accent colour
 * @param accentTint - module accent tint
 * @param dateFmt - PHP date format for range preview
 */
export default function DateFilterPicker({ preset, onChange, accent, accentTint, dateFmt = DEFAULT_FMT }: Props) {
  const [open, setOpen] = useState(false);
  const short = PRESET_MAP[preset]?.short ?? 'Filter';

  /**
   * @param key - preset key to select
   * @returns void
   */
  const select = (key: DatePreset) => { onChange(key); setOpen(false); };

  return (
    <View style={[st.wrap, open && st.wrapOpen]}>
      {/* Pill button */}
      <Pressable
        style={[st.pill, open && { borderColor: accent }]}
        onPress={() => setOpen(v => !v)}
      >
        <Ionicons name="calendar-outline" size={13} color={accent} />
        <T style={[st.pillTxt, { color: accent }]} numberOfLines={1}>{short}</T>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={11} color={app.ink3} />
      </Pressable>

      {/* Floating grouped dropdown */}
      {open && (
        <View style={st.panel}>
          <ScrollView
            style={st.scroll}
            bounces={false}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {PRESET_GROUPS.map((group, gi) => (
              <View key={gi}>
                <T style={st.sectionHdr}>{group.section.toUpperCase()}</T>
                {group.items.map(p => {
                  const preview = rangePreview(p.key, dateFmt);
                  const active = preset === p.key;
                  return (
                    <Pressable
                      key={p.key}
                      style={[st.item, active && { backgroundColor: accentTint }]}
                      onPress={() => select(p.key)}
                    >
                      <View style={st.itemLeft}>
                        <T style={[st.itemLabel, active && { color: accent, fontFamily: app.bold }]}>
                          {p.label}
                        </T>
                        {!!preview && (
                          <T style={st.itemPreview} numberOfLines={1}>{preview}</T>
                        )}
                      </View>
                      {active && <Ionicons name="checkmark" size={15} color={accent} />}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </ScrollView>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  wrap: {
    flex: 1,
    zIndex: 1,
  },
  wrapOpen: { zIndex: 200 },

  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 44,
    borderRadius: 13,
    paddingHorizontal: 10,
    backgroundColor: app.surface,
    borderWidth: 1.5,
    borderColor: app.hair,
    ...app.card,
  },
  pillTxt: { fontSize: 12, fontFamily: app.bold, flexShrink: 1 },

  /* Floating panel — anchored to right edge of pill, extends leftward */
  panel: {
    position: 'absolute',
    top: 48,
    right: 0,
    width: 240,
    backgroundColor: app.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: app.hair,
    overflow: 'hidden',
    elevation: 12,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    zIndex: 999,
  },
  scroll: { maxHeight: 340 },

  sectionHdr: {
    fontSize: 10,
    fontFamily: app.bold,
    letterSpacing: 0.7,
    color: app.ink4,
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 3,
    backgroundColor: app.surfaceSunken,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: app.hair,
  },
  itemLeft: { flex: 1, minWidth: 0, gap: 1 },
  itemLabel: { fontSize: 13.5, fontFamily: app.med, color: app.ink2 },
  /* Muted date preview text — point 2 */
  itemPreview: { fontSize: 11, fontFamily: app.med, color: app.ink4 },
});
