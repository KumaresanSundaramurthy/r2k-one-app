/**
 * Add / Edit Form Sheet for Products — auto-loads dropdowns via `getProductDropdowns`.
 */
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import {
  ApiError, ProductDetailData, ProductDropdowns, Session, getProductDropdowns, saveProduct,
} from '@/lib/api';
import { font, lux } from '@/lib/appTheme';
import { FormField, FormRow, FormSectionTitle, MasterFormSheet } from '@/lib/MasterFormSheet';
import { T } from '@/lib/T';

export function ProductFormSheet({
  visible,
  session,
  editUID,
  editData,
  onClose,
  onSaved,
}: {
  visible: boolean;
  session: Session;
  editUID?: number;
  editData?: ProductDetailData | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isEdit = !!(editUID && editUID > 0);
  const [drops, setDrops] = useState<ProductDropdowns | null>(null);
  const [loadingDrops, setLoadingDrops] = useState(false);

  const [itemName, setItemName] = useState('');
  const [productType, setProductType] = useState<'Product' | 'Service'>('Product');
  const [sellingPrice, setSellingPrice] = useState('');
  const [sellingTaxOpt, setSellingTaxOpt] = useState<number>(1);
  const [purchasePrice, setPurchasePrice] = useState('');
  const [mrp, setMrp] = useState('');
  const [taxUID, setTaxUID] = useState<number>(0);
  const [unitUID, setUnitUID] = useState<number>(0);
  const [catUID, setCatUID] = useState<number>(0);
  const [discOptUID, setDiscOptUID] = useState<number>(1);
  const [hsn, setHsn] = useState('');
  const [partNo, setPartNo] = useState('');
  const [openingQty, setOpeningQty] = useState('');
  const [lowAlert, setLowAlert] = useState('');
  const [desc, setDesc] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    setError('');
    setLoadingDrops(true);
    getProductDropdowns(session)
      .then((res) => {
        if (!alive) return;
        setDrops(res);
        if (isEdit && editData?.Data) {
          const d = editData.Data;
          setItemName(String(d.ItemName ?? ''));
          setProductType(String(d.ProductType ?? 'Product') === 'Service' ? 'Service' : 'Product');
          setSellingPrice(String(d.SellingPrice ?? ''));
          setSellingTaxOpt(Number(d.SellingPriceProductTaxUID ?? d.ProductTaxUID ?? 1) || 1);
          setPurchasePrice(String(d.PurchasePrice ?? ''));
          setMrp(String(d.MRP ?? ''));
          setTaxUID(Number(d.TaxDetailsUID ?? res.taxDetails[0]?.TaxDetailsUID ?? 0));
          setUnitUID(Number(d.PrimaryUnitUID ?? res.primaryUnit[0]?.PrimaryUnitUID ?? 0));
          setCatUID(Number(d.CategoryUID ?? res.categories[0]?.CategoryUID ?? 0));
          setDiscOptUID(Number(d.DiscountTypeUID ?? res.discType[0]?.DiscountTypeUID ?? 1));
          setHsn(String(d.HSNSACCode ?? d.HSNCode ?? ''));
          setPartNo(String(d.PartNumber ?? ''));
          setLowAlert(String(d.LowStockAlertAt ?? ''));
          setDesc(String(d.Description ?? ''));
          setOpeningQty('');
        } else {
          setItemName(''); setProductType('Product'); setSellingPrice(''); setSellingTaxOpt(1);
          setPurchasePrice(''); setMrp(''); setHsn(''); setPartNo(''); setOpeningQty(''); setLowAlert(''); setDesc('');
          setTaxUID(Number(res.taxDetails[0]?.TaxDetailsUID ?? 0));
          setUnitUID(Number(res.primaryUnit[0]?.PrimaryUnitUID ?? 0));
          setCatUID(Number(res.categories[0]?.CategoryUID ?? 0));
          setDiscOptUID(Number(res.discType[0]?.DiscountTypeUID ?? 1));
        }
      })
      .catch(() => { if (alive) setError('Could not load product dropdown options.'); })
      .finally(() => { if (alive) setLoadingDrops(false); });
    return () => { alive = false; };
  }, [visible, session, isEdit, editData]);

  const handleSave = async () => {
    if (saving) return;
    setError('');
    if (itemName.trim().length < 3) return setError('Item name must be at least 3 characters.');
    const sp = Number(sellingPrice);
    if (!Number.isFinite(sp) || sp <= 0) return setError('Enter a selling price greater than zero.');
    if (!taxUID || !unitUID || !catUID) return setError('Select tax rate, unit, and category.');

    const payload: Record<string, unknown> = {
      ItemName: itemName.trim(),
      ProductType: productType,
      SellingPrice: sp,
      SellingTaxOption: sellingTaxOpt,
      TaxPercentage: taxUID,
      PrimaryUnit: unitUID,
      Category: catUID,
      DiscountOption: discOptUID || 1,
      Discount: 0,
      ...(purchasePrice.trim() && Number(purchasePrice) > 0 ? { PurchasePrice: Number(purchasePrice), PurchaseTaxOption: 1 } : {}),
      ...(mrp.trim() && Number(mrp) > 0 ? { MRP: Number(mrp) } : {}),
      HSNCode: hsn.trim(),
      PartNumber: partNo.trim(),
      LowStockAlert: lowAlert.trim() ? Number(lowAlert) || 0 : 0,
      Description: desc.trim(),
      ...(!isEdit && openingQty.trim() ? { OpeningQuantity: Number(openingQty) || 0 } : {}),
    };

    setSaving(true);
    try {
      await saveProduct(session, payload, isEdit ? editUID : undefined);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onSaved();
      onClose();
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError(e instanceof ApiError ? e.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <MasterFormSheet
      visible={visible}
      title={isEdit ? 'Edit Product' : 'New Product'}
      subtitle={isEdit ? 'Update catalog item details' : 'Add a product or service'}
      icon="pricetag-outline"
      saving={saving}
      saveLabel={isEdit ? 'Update Product' : 'Save Product'}
      error={error}
      onClose={onClose}
      onSave={handleSave}
    >
      {loadingDrops ? (
        <View style={{ paddingVertical: 32, alignItems: 'center' }}><ActivityIndicator color={lux.emerald} /></View>
      ) : (
        <>
          <FormSectionTitle title="BASIC INFO" />
          <FormField label="ITEM NAME" value={itemName} onChangeText={setItemName} placeholder="Min 3 characters" required />
          <View style={st.seg}>
            {(['Product', 'Service'] as const).map((t) => (
              <Pressable key={t} onPress={() => setProductType(t)} style={[st.segBtn, productType === t && st.segBtnOn]}>
                <T style={[st.segTxt, productType === t && st.segTxtOn]}>{t}</T>
              </Pressable>
            ))}
          </View>

          <FormSectionTitle title="PRICING & TAX" />
          <FormRow>
            <FormField label="SELLING PRICE" value={sellingPrice} onChangeText={setSellingPrice} placeholder="0.00" keyboardType="decimal-pad" required flex={1} />
            <FormField label="PURCHASE PRICE" value={purchasePrice} onChangeText={setPurchasePrice} placeholder="0.00" keyboardType="decimal-pad" flex={1} />
          </FormRow>
          <FormRow>
            <FormField label="MRP" value={mrp} onChangeText={setMrp} placeholder="0.00" keyboardType="decimal-pad" flex={1} />
            <View style={{ flex: 1, gap: 4 }}>
              <T style={st.lbl}>SELLING TAX</T>
              <View style={st.seg}>
                <Pressable onPress={() => setSellingTaxOpt(1)} style={[st.segBtn, sellingTaxOpt === 1 && st.segBtnOn]}>
                  <T style={[st.segTxt, sellingTaxOpt === 1 && st.segTxtOn]}>Incl</T>
                </Pressable>
                <Pressable onPress={() => setSellingTaxOpt(2)} style={[st.segBtn, sellingTaxOpt === 2 && st.segBtnOn]}>
                  <T style={[st.segTxt, sellingTaxOpt === 2 && st.segTxtOn]}>Excl</T>
                </Pressable>
              </View>
            </View>
          </FormRow>

          {/* GST Slab */}
          <T style={st.lbl}>GST RATE *</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
            {(drops?.taxDetails ?? []).map((tx) => {
              const id = Number(tx.TaxDetailsUID ?? tx.id ?? 0);
              const on = taxUID === id;
              return (
                <Pressable key={id} onPress={() => setTaxUID(id)} style={[st.chip, on && st.chipOn]}>
                  <T style={[st.chipTxt, on && st.chipTxtOn]}>{tx.TaxName || `${tx.Percentage ?? 0}%`}</T>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Unit */}
          <T style={st.lbl}>PRIMARY UNIT *</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
            {(drops?.primaryUnit ?? []).slice(0, 15).map((u) => {
              const id = Number(u.PrimaryUnitUID ?? u.id ?? 0);
              const on = unitUID === id;
              return (
                <Pressable key={id} onPress={() => setUnitUID(id)} style={[st.chip, on && st.chipOn]}>
                  <T style={[st.chipTxt, on && st.chipTxtOn]}>{String(u.ShortName || u.Name || u.UnitName || id)}</T>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Category */}
          <T style={st.lbl}>CATEGORY *</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
            {(drops?.categories ?? []).slice(0, 20).map((c) => {
              const id = Number(c.CategoryUID ?? c.id ?? 0);
              const on = catUID === id;
              return (
                <Pressable key={id} onPress={() => setCatUID(id)} style={[st.chip, on && st.chipOn]}>
                  <T style={[st.chipTxt, on && st.chipTxtOn]}>{String(c.Name || c.CategoryName || id)}</T>
                </Pressable>
              );
            })}
          </ScrollView>

          <FormSectionTitle title="IDENTIFIERS & STOCK" />
          <FormRow>
            <FormField label="HSN / SAC" value={hsn} onChangeText={setHsn} placeholder="HSN code" flex={1} />
            <FormField label="PART NO. / SKU" value={partNo} onChangeText={setPartNo} placeholder="SKU" flex={1} />
          </FormRow>
          <FormRow>
            {!isEdit && <FormField label="OPENING STOCK" value={openingQty} onChangeText={setOpeningQty} placeholder="0" keyboardType="decimal-pad" flex={1} />}
            <FormField label="LOW STOCK ALERT" value={lowAlert} onChangeText={setLowAlert} placeholder="5" keyboardType="decimal-pad" flex={1} />
          </FormRow>
          <FormField label="DESCRIPTION" value={desc} onChangeText={setDesc} placeholder="Optional item notes…" multiline />
        </>
      )}
    </MasterFormSheet>
  );
}

const st = StyleSheet.create({
  lbl: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.6, color: '#566A60' },
  seg: { flexDirection: 'row', gap: 6, height: 42 },
  segBtn: { flex: 1, borderRadius: 11, backgroundColor: lux.white, borderWidth: 1, borderColor: '#DFE5E0', alignItems: 'center', justifyContent: 'center' },
  segBtnOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  segTxt: { fontFamily: font.semi, fontSize: 12.5, color: lux.inkSoft },
  segTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
  chipRow: { gap: 7, paddingRight: 16 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: lux.white, borderWidth: 1, borderColor: '#DFE5E0' },
  chipOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  chipTxt: { fontFamily: font.semi, fontSize: 12, color: lux.inkSoft },
  chipTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
});
