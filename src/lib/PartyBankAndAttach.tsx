/**
 * Shared Bank / UPI CRUD section and Image Attachments picker section
 * for Customer & Vendor forms (aligned with CI3 & NestJS limits:
 * max 3 images, 3 MB total, JPEG / PNG / GIF).
 */
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  Alert, Image, Modal, Pressable, ScrollView, StyleSheet, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LocalUploadFile } from '@/lib/api';
import { font, lux, luxShadow } from '@/lib/appTheme';
import { FormField, FormSectionCard } from '@/lib/MasterFormSheet';
import { T } from '@/lib/T';

/* ── Types ── */
export type BankRow = {
  id: string | number; // "New-1" or numeric CustBankDetUID / VendBankDetUID
  type: 'Bank' | 'UPI';
  accNumber: string;
  ifsc: string;
  branch: string;
  holder: string;
  upiId: string;
};

export type ExistingAttachment = {
  uid: number;
  url: string;
  name: string;
  size: number;
};

const MAX_ATTACH_COUNT = 3;
const MAX_ATTACH_BYTES = 3 * 1024 * 1024; // 3 MB

function fmtBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* ── 1. Bank & UPI Section + Editor Modal ── */
export function PartyBankSection({
  rows,
  onChange,
  onDeleteExisting,
}: {
  rows: BankRow[];
  onChange: (next: BankRow[]) => void;
  onDeleteExisting: (uid: number) => void;
}) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [type, setType] = useState<'Bank' | 'UPI'>('Bank');
  const [holder, setHolder] = useState('');
  const [accNumber, setAccNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [branch, setBranch] = useState('');
  const [upiId, setUpiId] = useState('');
  const [err, setErr] = useState('');

  const openAdd = () => {
    setEditIdx(null);
    setType('Bank');
    setHolder('');
    setAccNumber('');
    setIfsc('');
    setBranch('');
    setUpiId('');
    setErr('');
    setEditorOpen(true);
  };

  const openEdit = (idx: number) => {
    const r = rows[idx];
    setEditIdx(idx);
    setType(r.type === 'UPI' ? 'UPI' : 'Bank');
    setHolder(r.holder ?? '');
    setAccNumber(r.accNumber ?? '');
    setIfsc(r.ifsc ?? '');
    setBranch(r.branch ?? '');
    setUpiId(r.upiId ?? '');
    setErr('');
    setEditorOpen(true);
  };

  const handleSaveRow = () => {
    setErr('');
    if (type === 'Bank') {
      const a = accNumber.trim();
      const i = ifsc.trim().toUpperCase();
      if (!a) { setErr('Account number is required.'); return; }
      if (!i) { setErr('IFSC code is required.'); return; }
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(i)) {
        setErr('Enter a valid 11-character IFSC code (e.g. SBIN0001234).');
        return;
      }
      const nextItem: BankRow = {
        id: editIdx !== null ? rows[editIdx].id : `New-${Date.now()}`,
        type: 'Bank',
        accNumber: a,
        ifsc: i,
        branch: branch.trim(),
        holder: holder.trim(),
        upiId: '',
      };
      onChange(editIdx !== null ? rows.map((x, idx) => (idx === editIdx ? nextItem : x)) : [...rows, nextItem]);
    } else {
      const u = upiId.trim();
      if (!u) { setErr('UPI ID is required.'); return; }
      if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(u)) {
        setErr('Enter a valid UPI ID (e.g. name@upi).');
        return;
      }
      const nextItem: BankRow = {
        id: editIdx !== null ? rows[editIdx].id : `New-${Date.now()}`,
        type: 'UPI',
        accNumber: '',
        ifsc: '',
        branch: '',
        holder: holder.trim(),
        upiId: u,
      };
      onChange(editIdx !== null ? rows.map((x, idx) => (idx === editIdx ? nextItem : x)) : [...rows, nextItem]);
    }
    setEditorOpen(false);
  };

  const handleRemove = (idx: number) => {
    const item = rows[idx];
    const numericId = typeof item.id === 'number' ? item.id : (/^\d+$/.test(String(item.id)) ? Number(item.id) : 0);
    if (numericId > 0) onDeleteExisting(numericId);
    onChange(rows.filter((_, i) => i !== idx));
  };

  return (
    <>
      <FormSectionCard
        title="Bank & UPI Details"
        subtitle={rows.length > 0 ? `${rows.length} account${rows.length === 1 ? '' : 's'} added` : 'Optional payment accounts'}
        icon="card-outline"
        iconBg={lux.slateTint}
        iconColor={lux.slate}
        collapsible
        defaultExpanded={rows.length > 0}
        right={
          <Pressable
            onPress={openAdd}
            style={({ pressed }) => [st.addPill, pressed && { opacity: 0.75 }]}
            accessibilityRole="button"
            accessibilityLabel="Add bank or UPI account"
          >
            <Ionicons name="add" size={14} color={lux.emeraldDeep} />
            <T style={st.addPillTxt}>Add</T>
          </Pressable>
        }
      >
        {rows.length === 0 ? (
          <Pressable onPress={openAdd} style={st.emptyDash}>
            <Ionicons name="wallet-outline" size={20} color={lux.inkSoft} />
            <T style={st.emptyDashTxt}>Tap + Add to save a bank account or UPI ID</T>
          </Pressable>
        ) : (
          <View style={st.listGap}>
            {rows.map((r, idx) => (
              <View key={String(r.id)} style={st.bankCard}>
                <View style={[st.bankIcon, { backgroundColor: r.type === 'UPI' ? lux.tealTint : lux.sageTint }]}>
                  <Ionicons
                    name={r.type === 'UPI' ? 'qr-code-outline' : 'business-outline'}
                    size={16}
                    color={r.type === 'UPI' ? lux.teal : lux.emeraldDeep}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                  <T style={st.bankTitle} numberOfLines={1}>
                    {r.type === 'UPI' ? r.upiId : r.accNumber}
                  </T>
                  <T style={st.bankSub} numberOfLines={1}>
                    {r.type === 'UPI'
                      ? (r.holder || 'UPI Account')
                      : [r.ifsc, r.holder || r.branch].filter(Boolean).join(' · ')}
                  </T>
                </View>
                <Pressable onPress={() => openEdit(idx)} style={st.iconAct} hitSlop={6}>
                  <Ionicons name="create-outline" size={16} color={lux.ink} />
                </Pressable>
                <Pressable onPress={() => handleRemove(idx)} style={st.iconAct} hitSlop={6}>
                  <Ionicons name="trash-outline" size={16} color={lux.red} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </FormSectionCard>

      <Modal visible={editorOpen} transparent animationType="fade" onRequestClose={() => setEditorOpen(false)}>
        <Pressable style={st.backdrop} onPress={() => setEditorOpen(false)}>
          <Pressable style={st.modalCard} onPress={(e) => e.stopPropagation()}>
            <SafeAreaView edges={['bottom']} style={{ gap: 12 }}>
              <View style={st.modalHead}>
                <T style={st.modalTitle}>{editIdx !== null ? 'Edit Account' : 'Add Bank / UPI'}</T>
                <Pressable onPress={() => setEditorOpen(false)} style={st.closeBtn}>
                  <Ionicons name="close" size={18} color={lux.ink} />
                </Pressable>
              </View>

              <View style={st.typeSeg}>
                {(['Bank', 'UPI'] as const).map((t) => {
                  const on = type === t;
                  return (
                    <Pressable key={t} onPress={() => { setType(t); setErr(''); }} style={[st.typeBtn, on && st.typeBtnOn]}>
                      <Ionicons name={t === 'UPI' ? 'qr-code-outline' : 'business-outline'} size={14} color={on ? '#FFFFFF' : lux.inkMuted} />
                      <T style={[st.typeTxt, on && st.typeTxtOn]}>{t === 'Bank' ? 'Bank Account' : 'UPI ID'}</T>
                    </Pressable>
                  );
                })}
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 340 }} contentContainerStyle={{ gap: 10 }}>
                {!!err && (
                  <View style={st.errBox}>
                    <Ionicons name="alert-circle" size={14} color={lux.red} />
                    <T style={st.errTxt}>{err}</T>
                  </View>
                )}

                <FormField label="ACCOUNT HOLDER NAME" value={holder} onChangeText={setHolder} placeholder="e.g. Rajesh Kumar" />
                {type === 'Bank' ? (
                  <>
                    <FormField label="ACCOUNT NUMBER" required value={accNumber} onChangeText={setAccNumber} placeholder="Enter account number" keyboardType="number-pad" />
                    <FormField label="IFSC CODE" required value={ifsc} onChangeText={(v) => setIfsc(v.toUpperCase())} placeholder="SBIN0001234" autoCapitalize="characters" maxLength={11} />
                    <FormField label="BRANCH NAME" value={branch} onChangeText={setBranch} placeholder="e.g. Anna Nagar" />
                  </>
                ) : (
                  <FormField label="UPI ID" required value={upiId} onChangeText={setUpiId} placeholder="name@upi" autoCapitalize="none" />
                )}
              </ScrollView>

              <View style={st.modalFoot}>
                <Pressable onPress={() => setEditorOpen(false)} style={st.cancelBtn}>
                  <T style={st.cancelTxt}>Cancel</T>
                </Pressable>
                <Pressable onPress={handleSaveRow} style={st.saveBtn}>
                  <T style={st.saveTxt}>{editIdx !== null ? 'Update' : 'Add Account'}</T>
                </Pressable>
              </View>
            </SafeAreaView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

/* ── 2. Image Attachments Section (max 3 images, 3 MB total) ── */
export function PartyAttachmentsSection({
  existing,
  pending,
  onRemoveExisting,
  onAddPending,
  onRemovePending,
}: {
  existing: ExistingAttachment[];
  pending: LocalUploadFile[];
  onRemoveExisting: (uid: number) => void;
  onAddPending: (files: LocalUploadFile[]) => void;
  onRemovePending: (idx: number) => void;
}) {
  const totalCount = existing.length + pending.length;
  const totalBytes = existing.reduce((s, x) => s + (x.size || 0), 0) + pending.reduce((s, x) => s + (x.size || 0), 0);
  const slotsLeft = Math.max(0, MAX_ATTACH_COUNT - totalCount);

  const pickImages = async (fromCamera: boolean) => {
    if (slotsLeft <= 0) {
      Alert.alert('Limit reached', `Maximum ${MAX_ATTACH_COUNT} images allowed.`);
      return;
    }
    try {
      const perm = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Permission needed', `Allow ${fromCamera ? 'camera' : 'photo library'} access to attach images.`);
        return;
      }

      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.72 })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            selectionLimit: slotsLeft,
            quality: 0.72,
          });

      if (res.canceled || !res.assets?.length) return;

      const accepted: LocalUploadFile[] = [];
      let runningBytes = totalBytes;
      for (const a of res.assets) {
        if (accepted.length >= slotsLeft) break;
        const size = Number(a.fileSize ?? 0);
        if (size > 0 && runningBytes + size > MAX_ATTACH_BYTES) {
          Alert.alert('Size limit', 'Total image size cannot exceed 3 MB.');
          break;
        }
        const rawMime = String(a.mimeType ?? '').toLowerCase();
        const ext = rawMime.includes('png') ? 'png' : rawMime.includes('gif') ? 'gif' : 'jpg';
        const mime = ext === 'png' ? 'image/png' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
        const name = a.fileName?.trim() || `photo_${Date.now()}_${accepted.length}.${ext}`;
        accepted.push({ uri: a.uri, name, mime, size });
        runningBytes += size;
      }
      if (accepted.length > 0) onAddPending(accepted);
    } catch (e: any) {
      Alert.alert('Image error', e?.message ?? 'Could not select image.');
    }
  };

  const openPickerMenu = () => {
    Alert.alert('Add Image', 'Choose image source', [
      { text: 'Take Photo', onPress: () => pickImages(true) },
      { text: 'Choose from Gallery', onPress: () => pickImages(false) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  return (
    <FormSectionCard
      title="Photos & Attachments"
      subtitle={`${totalCount}/${MAX_ATTACH_COUNT} images · ${fmtBytes(totalBytes)} / 3 MB`}
      icon="images-outline"
      iconBg={lux.violetTint}
      iconColor={lux.violet}
      collapsible
      defaultExpanded={totalCount > 0}
      right={
        slotsLeft > 0 ? (
          <Pressable
            onPress={openPickerMenu}
            style={({ pressed }) => [st.addPill, pressed && { opacity: 0.75 }]}
            accessibilityRole="button"
            accessibilityLabel="Add image attachment"
          >
            <Ionicons name="camera-outline" size={14} color={lux.emeraldDeep} />
            <T style={st.addPillTxt}>Upload</T>
          </Pressable>
        ) : undefined
      }
    >
      {totalCount === 0 ? (
        <Pressable onPress={openPickerMenu} style={st.emptyDash}>
          <Ionicons name="cloud-upload-outline" size={22} color={lux.inkSoft} />
          <T style={st.emptyDashTxt}>Tap to attach shop photo, visiting card or document (max 3)</T>
        </Pressable>
      ) : (
        <View style={st.grid}>
          {existing.map((img) => (
            <View key={`e-${img.uid}`} style={st.thumbWrap}>
              <Image source={{ uri: img.url }} style={st.thumb} resizeMode="cover" />
              <Pressable onPress={() => onRemoveExisting(img.uid)} style={st.thumbDel} hitSlop={6}>
                <Ionicons name="close" size={12} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {pending.map((img, i) => (
            <View key={`p-${i}-${img.uri}`} style={st.thumbWrap}>
              <Image source={{ uri: img.uri }} style={st.thumb} resizeMode="cover" />
              <View style={st.newTag}><T style={st.newTagTxt}>New</T></View>
              <Pressable onPress={() => onRemovePending(i)} style={st.thumbDel} hitSlop={6}>
                <Ionicons name="close" size={12} color="#FFFFFF" />
              </Pressable>
            </View>
          ))}
          {slotsLeft > 0 && (
            <Pressable onPress={openPickerMenu} style={st.addTile}>
              <Ionicons name="add" size={22} color={lux.emeraldDeep} />
              <T style={st.addTileTxt}>Add</T>
            </Pressable>
          )}
        </View>
      )}
    </FormSectionCard>
  );
}

const st = StyleSheet.create({
  addPill: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 99,
    backgroundColor: lux.sageTint, borderWidth: 1, borderColor: '#CBE0D5',
  },
  addPillTxt: { fontFamily: font.bold, fontSize: 11.5, color: lux.emeraldDeep },

  emptyDash: {
    borderWidth: 1, borderStyle: 'dashed', borderColor: lux.sageLine, borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 12,
    alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: '#FAFBF9',
  },
  emptyDashTxt: { fontFamily: font.med, fontSize: 12, color: lux.inkMuted, textAlign: 'center' },

  listGap: { gap: 8 },
  bankCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: '#F8FAF8', borderRadius: 12, padding: 10,
    borderWidth: 1, borderColor: lux.line,
  },
  bankIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  bankTitle: { fontFamily: font.bold, fontSize: 13, color: lux.ink },
  bankSub: { fontFamily: font.med, fontSize: 11, color: lux.inkMuted },
  iconAct: {
    width: 30, height: 30, borderRadius: 9,
    backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: lux.line,
    alignItems: 'center', justifyContent: 'center',
  },

  backdrop: {
    flex: 1, backgroundColor: 'rgba(13,27,21,0.45)',
    justifyContent: 'center', padding: 18,
  },
  modalCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, padding: 16,
    ...luxShadow,
  },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  modalTitle: { fontFamily: font.serif, fontSize: 20, color: lux.ink },
  closeBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: lux.surfaceSoft, alignItems: 'center', justifyContent: 'center' },

  typeSeg: { flexDirection: 'row', gap: 8 },
  typeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    height: 38, borderRadius: 11, borderWidth: 1, borderColor: lux.sageLine, backgroundColor: lux.surfaceSoft,
  },
  typeBtnOn: { backgroundColor: lux.heroMid, borderColor: lux.heroMid },
  typeTxt: { fontFamily: font.bold, fontSize: 12.5, color: lux.inkMuted },
  typeTxtOn: { color: '#FFFFFF' },

  errBox: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: lux.redTint,
  },
  errTxt: { flex: 1, fontFamily: font.med, fontSize: 12, color: lux.red },

  modalFoot: { flexDirection: 'row', gap: 10, paddingTop: 4 },
  cancelBtn: {
    flex: 0.42, height: 44, borderRadius: 12,
    borderWidth: 1, borderColor: lux.sageLine, alignItems: 'center', justifyContent: 'center',
  },
  cancelTxt: { fontFamily: font.bold, fontSize: 13.5, color: lux.inkMuted },
  saveBtn: {
    flex: 0.58, height: 44, borderRadius: 12,
    backgroundColor: lux.heroMid, alignItems: 'center', justifyContent: 'center',
  },
  saveTxt: { fontFamily: font.bold, fontSize: 13.5, color: '#FFFFFF' },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  thumbWrap: {
    width: 82, height: 82, borderRadius: 12, overflow: 'hidden',
    borderWidth: 1, borderColor: lux.line, backgroundColor: lux.surfaceSoft,
  },
  thumb: { width: '100%', height: '100%' },
  thumbDel: {
    position: 'absolute', top: 4, right: 4,
    width: 20, height: 20, borderRadius: 10,
    backgroundColor: 'rgba(15,23,42,0.72)', alignItems: 'center', justifyContent: 'center',
  },
  newTag: {
    position: 'absolute', bottom: 4, left: 4,
    paddingHorizontal: 5, paddingVertical: 1.5, borderRadius: 6,
    backgroundColor: lux.emerald,
  },
  newTagTxt: { fontFamily: font.bold, fontSize: 8.5, color: '#FFFFFF' },
  addTile: {
    width: 82, height: 82, borderRadius: 12,
    borderWidth: 1, borderStyle: 'dashed', borderColor: '#B5CEBF',
    backgroundColor: '#F3F8F5', alignItems: 'center', justifyContent: 'center', gap: 2,
  },
  addTileTxt: { fontFamily: font.bold, fontSize: 11, color: lux.emeraldDeep },
});
