/**
 * Shared animated Form Sheet overlay for Master CRUD forms
 * (Customers, Vendors, Products).
 *
 * Uses `useBottomSheetMotion` from `ModuleUI` for smooth open/close & swipe-down.
 * Backdrop tap does NOT discard unsaved form edits — user closes explicitly via × or Cancel.
 */
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator, Animated, KeyboardAvoidingView, Modal, Platform,
  Pressable, ScrollView, StyleSheet, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { font, lux } from '@/lib/appTheme';
import { useBottomSheetMotion } from '@/lib/ModuleUI';
import { T } from '@/lib/T';

export function MasterFormSheet({
  visible,
  title,
  subtitle,
  icon,
  saving = false,
  saveLabel = 'Save',
  error = '',
  onClose,
  onSave,
  children,
}: {
  visible: boolean;
  title: string;
  subtitle?: string;
  icon: string;
  saving?: boolean;
  saveLabel?: string;
  error?: string;
  onClose: () => void;
  onSave: () => void;
  children: React.ReactNode;
}) {
  const { modalVisible, dismiss, panHandlers, backdropStyle, sheetStyle } = useBottomSheetMotion(visible, onClose);

  return (
    <Modal visible={modalVisible} transparent animationType="none" statusBarTranslucent onRequestClose={dismiss}>
      <KeyboardAvoidingView style={st.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Animated.View style={[StyleSheet.absoluteFill, st.backdrop, backdropStyle]} />
        <Animated.View style={[st.sheet, sheetStyle]}>
          {/* Soft-Sage Header Band */}
          <View style={st.headBand} collapsable={false} {...panHandlers}>
            <View style={st.handleHit}>
              <View style={st.handle} />
            </View>
            <View style={st.headRow}>
              <View style={st.headIcon}>
                <Ionicons name={icon as never} size={19} color={lux.emerald} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={st.title} numberOfLines={1}>{title}</T>
                {!!subtitle && <T style={st.sub} numberOfLines={1}>{subtitle}</T>}
              </View>
              <Pressable onPress={dismiss} disabled={saving} style={st.closeBtn} hitSlop={8}>
                <Ionicons name="close" size={18} color={lux.inkSoft} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={st.scroll} contentContainerStyle={st.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {!!error && (
              <View style={st.errBanner}>
                <Ionicons name="alert-circle" size={16} color={lux.red} />
                <T style={st.errTxt}>{error}</T>
              </View>
            )}
            {children}
          </ScrollView>

          <SafeAreaView edges={['bottom']} style={st.footBand}>
            <View style={st.footRow}>
              <Pressable onPress={dismiss} disabled={saving} style={st.cancelBtn}>
                <T style={st.cancelTxt}>Cancel</T>
              </Pressable>
              <Pressable onPress={onSave} disabled={saving} style={st.saveBtn}>
                {saving ? <ActivityIndicator size="small" color="#FFFFFF" /> : <T style={st.saveTxt}>{saveLabel}</T>}
              </Pressable>
            </View>
          </SafeAreaView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  required,
  keyboardType,
  autoCapitalize = 'sentences',
  multiline,
  flex,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  required?: boolean;
  keyboardType?: any;
  autoCapitalize?: any;
  multiline?: boolean;
  flex?: number;
}) {
  return (
    <View style={[st.field, flex ? { flex } : null]}>
      <T style={st.label}>
        {label}
        {required ? <T style={{ color: lux.red }}> *</T> : null}
      </T>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={lux.inkFaint}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        multiline={multiline}
        style={[st.input, multiline && { minHeight: 72, textAlignVertical: 'top', paddingTop: 10 }]}
      />
    </View>
  );
}

export function FormRow({ children }: { children: React.ReactNode }) {
  return <View style={st.row}>{children}</View>;
}

export function FormSectionTitle({ title }: { title: string }) {
  return <T style={st.secTitle}>{title}</T>;
}

const st = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(17, 29, 23, 0.44)' },
  sheet: { backgroundColor: '#FAF9F6', borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '90%', overflow: 'hidden' },
  headBand: { backgroundColor: lux.sageBand, paddingHorizontal: 18, paddingTop: 4, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: lux.sageLine },
  handleHit: { width: '100%', alignItems: 'center', paddingTop: 8, paddingBottom: 12 },
  handle: { width: 42, height: 4.5, borderRadius: 3, backgroundColor: '#A9BEB1' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  headIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#DCEAE2', borderWidth: 1, borderColor: '#C5D8CD', alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.serif, fontSize: 23, lineHeight: 27, color: lux.ink },
  sub: { fontFamily: font.med, fontSize: 12, color: '#586E62' },
  closeBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: lux.white, borderWidth: 1, borderColor: lux.sageLine, alignItems: 'center', justifyContent: 'center' },
  scroll: { backgroundColor: '#FAF9F6' },
  body: { padding: 16, paddingBottom: 24, gap: 11 },
  errBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 11, borderRadius: 12, backgroundColor: lux.redTint, borderWidth: 1, borderColor: 'rgba(190,18,60,0.2)' },
  errTxt: { flex: 1, fontFamily: font.semi, fontSize: 12.5, color: lux.red },
  footBand: { backgroundColor: lux.sageBand, borderTopWidth: 1, borderTopColor: lux.sageLine },
  footRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 14 },
  cancelBtn: { height: 46, paddingHorizontal: 20, borderRadius: 13, backgroundColor: lux.white, borderWidth: 1, borderColor: '#C6D4CB', alignItems: 'center', justifyContent: 'center' },
  cancelTxt: { fontFamily: font.bold, fontSize: 14, color: lux.inkSoft },
  saveBtn: { flex: 1, height: 46, borderRadius: 13, backgroundColor: lux.emerald, alignItems: 'center', justifyContent: 'center' },
  saveTxt: { fontFamily: font.bold, fontSize: 14, color: '#FFFFFF' },
  field: { gap: 4 },
  label: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.6, color: '#566A60' },
  input: {
    backgroundColor: lux.white, borderRadius: 12, borderWidth: 1, borderColor: '#DFE5E0',
    paddingHorizontal: 12, height: 44, fontFamily: font.med, fontSize: 13.5, color: lux.ink,
  },
  row: { flexDirection: 'row', gap: 10 },
  secTitle: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.9, color: lux.emeraldDeep, marginTop: 6 },
});
