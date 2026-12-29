import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';

import { ApiError, getVariantStock, stockAdjust, type StockRow } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, gap, radius } from '@/lib/theme';

const today = () => new Date().toISOString().slice(0, 10);

export default function ProductDetail() {
  const { uid, name } = useLocalSearchParams<{ uid: string; name?: string }>();
  const { session, refresh } = useAuth();
  const productUID = Number(uid);

  const [variants, setVariants] = useState<Array<Record<string, any>>>([]);
  const [selected, setSelected] = useState<number | undefined>(undefined); // VariantUID
  const [mode, setMode] = useState<'IN' | 'OUT'>('IN');
  const [qty, setQty] = useState('');
  const [price, setPrice] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const totalQty = variants.reduce((sum, v) => sum + Number(v.AvailableQuantity ?? v.Quantity ?? 0), 0);

  const loadVariants = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const v = await getVariantStock(session, productUID);
      setVariants(v);
    } catch {
      setVariants([]);
    } finally {
      setLoading(false);
    }
  }, [session, productUID]);

  useEffect(() => { loadVariants(); }, [loadVariants]);

  const submit = async () => {
    const q = Number(qty);
    if (!q || q <= 0) { Alert.alert('Enter a quantity', 'Quantity must be greater than zero.'); return; }
    const row = variants.find(v => (v.VariantUID ?? undefined) === selected) || variants[0];
    if (mode === 'OUT') {
      const have = Number(row?.AvailableQuantity ?? row?.Quantity ?? totalQty);
      if (q > have) { Alert.alert('Not enough stock', `Only ${have} available.`); return; }
    }
    if (!session) return;
    setSaving(true);
    try {
      await stockAdjust(session, mode, {
        ProductUID: productUID,
        VariantUID: selected,
        Qty: q,
        Price: price ? Number(price) : undefined,
        RecordDate: today(),
        Notes: notes.trim() || undefined,
      });
      setQty(''); setPrice(''); setNotes('');
      await loadVariants();
      await refresh();
      Alert.alert(mode === 'IN' ? 'Stock added' : 'Stock removed', `Recorded ${q} ${mode === 'IN' ? 'in' : 'out'}.`);
    } catch (e) {
      Alert.alert('Could not save', e instanceof ApiError ? e.message : 'Unexpected error.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.flex}>
      <ScrollView contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
        <View style={s.head}>
          <Text style={s.title}>{name || `Item #${productUID}`}</Text>
          <Text style={s.total}>Total available: <Text style={{ color: colors.primary }}>{totalQty.toLocaleString('en-IN')}</Text></Text>
        </View>

        {/* Variants */}
        <Section title={variants.length > 1 ? 'Variants' : 'Stock'}>
          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginVertical: gap.m }} />
          ) : variants.length === 0 ? (
            <Text style={s.muted}>No variant data.</Text>
          ) : (
            variants.map((v, i) => {
              const vu = v.VariantUID ?? undefined;
              const q = Number(v.AvailableQuantity ?? v.Quantity ?? 0);
              const on = variants.length === 1 || selected === vu;
              const label = [v.VariantName, v.SizeName, v.ColourName].filter(Boolean).join(' / ') || `Option ${i + 1}`;
              return (
                <Pressable key={String(vu ?? i)} onPress={() => setSelected(vu as number)} style={[s.variant, on && s.variantOn]}>
                  <Text style={[s.variantName, on && { color: colors.ink }]}>{label}</Text>
                  <Text style={[s.variantQty, { color: q <= 0 ? colors.bad : colors.ok }]}>{q.toLocaleString('en-IN')}</Text>
                </Pressable>
              );
            })
          )}
        </Section>

        {/* Adjustment */}
        <Section title="Stock adjustment">
          <View style={s.seg}>
            <Pressable onPress={() => setMode('IN')} style={[s.segBtn, mode === 'IN' && s.segIn]}>
              <Text style={[s.segTxt, mode === 'IN' && { color: '#fff' }]}>Stock in</Text>
            </Pressable>
            <Pressable onPress={() => setMode('OUT')} style={[s.segBtn, mode === 'OUT' && s.segOut]}>
              <Text style={[s.segTxt, mode === 'OUT' && { color: '#fff' }]}>Stock out</Text>
            </Pressable>
          </View>

          <Field label="Quantity">
            <TextInput
              style={s.input} value={qty} onChangeText={setQty} keyboardType="decimal-pad"
              placeholder="0" placeholderTextColor={colors.faint}
            />
          </Field>
          <Field label={`Unit price (${mode === 'IN' ? 'purchase' : 'selling'})`}>
            <TextInput
              style={s.input} value={price} onChangeText={setPrice} keyboardType="decimal-pad"
              placeholder="optional" placeholderTextColor={colors.faint}
            />
          </Field>
          <Field label="Note">
            <TextInput
              style={s.input} value={notes} onChangeText={setNotes}
              placeholder="reason / reference" placeholderTextColor={colors.faint}
            />
          </Field>

          <Pressable onPress={submit} disabled={saving} style={({ pressed }) => [s.save, mode === 'OUT' && { backgroundColor: colors.bad }, (saving || pressed) && { opacity: 0.75 }]}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.saveTxt}>{mode === 'IN' ? 'Add stock' : 'Remove stock'}</Text>}
          </Pressable>
        </Section>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ marginTop: gap.m }}>
      <Text style={s.fieldLabel}>{label}</Text>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gap.m, paddingBottom: gap.xl, gap: gap.m },
  head: { backgroundColor: colors.card, borderRadius: radius.card, padding: gap.l, borderWidth: 1, borderColor: colors.border },
  title: { fontSize: 19, fontWeight: '800', color: colors.ink },
  total: { fontSize: 13, color: colors.muted, marginTop: 4 },
  section: { backgroundColor: colors.card, borderRadius: radius.card, padding: gap.l, borderWidth: 1, borderColor: colors.border },
  sectionTitle: { fontSize: 12, fontWeight: '700', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: gap.s },
  variant: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  variantOn: { backgroundColor: colors.creamBar, borderRadius: 8, paddingHorizontal: gap.s },
  variantName: { color: colors.text, fontSize: 14, fontWeight: '600' },
  variantQty: { fontSize: 14, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 13 },
  seg: { flexDirection: 'row', gap: 8 },
  segBtn: { flex: 1, paddingVertical: 10, borderRadius: radius.input, borderWidth: 1, borderColor: colors.border, alignItems: 'center', backgroundColor: '#fff' },
  segIn: { backgroundColor: colors.ok, borderColor: colors.ok },
  segOut: { backgroundColor: colors.bad, borderColor: colors.bad },
  segTxt: { color: colors.muted, fontWeight: '700' },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.text },
  input: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.input, paddingHorizontal: gap.m, paddingVertical: 11, fontSize: 15, color: colors.text, marginTop: 6, backgroundColor: '#fff' },
  save: { marginTop: gap.l, borderRadius: radius.input, paddingVertical: 14, alignItems: 'center', backgroundColor: colors.ok },
  saveTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
