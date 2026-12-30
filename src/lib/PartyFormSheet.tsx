/**
 * Reusable Add / Edit Form Sheet for both Customers and Vendors.
 */
import * as Haptics from 'expo-haptics';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiError, PartyDetailData, Session, saveCustomer, saveVendor } from '@/lib/api';
import { font, lux } from '@/lib/appTheme';
import { FormField, FormRow, FormSectionTitle, MasterFormSheet } from '@/lib/MasterFormSheet';
import { T } from '@/lib/T';

export function PartyFormSheet({
  visible,
  role,
  session,
  editUID,
  editData,
  onClose,
  onSaved,
}: {
  visible: boolean;
  role: 'customer' | 'vendor';
  session: Session;
  editUID?: number;
  editData?: PartyDetailData | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const isCust = role === 'customer';
  const isEdit = !!(editUID && editUID > 0);

  const [name, setName] = useState('');
  const [area, setArea] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [gstin, setGstin] = useState('');
  const [pan, setPan] = useState('');
  const [openBal, setOpenBal] = useState('');
  const [balType, setBalType] = useState<'Debit' | 'Credit'>(isCust ? 'Debit' : 'Credit');
  const [creditLimit, setCreditLimit] = useState('');
  const [creditDays, setCreditDays] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) return;
    setError('');
    if (isEdit && editData?.Data) {
      const d = editData.Data;
      const b = editData.BillingAddr ?? {};
      setName(String(d.Name ?? ''));
      setArea(String(d.Area ?? ''));
      setMobile(String(d.MobileNumber ?? ''));
      setEmail(String(d.EmailAddress ?? ''));
      setCompany(String(d.CompanyName ?? ''));
      setContactPerson(String(d.ContactPerson ?? ''));
      setGstin(String(d.GSTIN ?? ''));
      setPan(String(d.PANNumber ?? ''));
      setOpenBal(String(d.OpeningBalance ?? d.DebitCreditAmount ?? ''));
      setBalType((d.OpeningBalType ?? d.DebitCreditType ?? (isCust ? 'Debit' : 'Credit')) === 'Credit' ? 'Credit' : 'Debit');
      setCreditLimit(String(d.CreditLimit ?? ''));
      setCreditDays(String(d.CreditPeriod ?? ''));
      setLine1(String(b.Line1 ?? ''));
      setCity(String(b.CityText ?? b.City ?? ''));
      setState(String(b.StateText ?? b.State ?? ''));
      setPincode(String(b.Pincode ?? ''));
      setNotes(String(d.Notes ?? ''));
    } else {
      setName(''); setArea(''); setMobile(''); setEmail(''); setCompany('');
      setContactPerson(''); setGstin(''); setPan(''); setOpenBal('');
      setBalType(isCust ? 'Debit' : 'Credit'); setCreditLimit(''); setCreditDays('');
      setLine1(''); setCity(''); setState(''); setPincode(''); setNotes('');
    }
  }, [visible, isEdit, editData, isCust]);

  const handleSave = async () => {
    if (saving) return;
    setError('');
    if (name.trim().length < 2) {
      setError(`Enter a valid ${role} name.`);
      return;
    }

    const payload: Record<string, unknown> = {
      Name: name.trim(),
      Area: area.trim(),
      CountryCode: '+91',
      CountryISO2: 'IN',
      MobileNumber: mobile.trim(),
      EmailAddress: email.trim(),
      CompanyName: company.trim(),
      ContactPerson: contactPerson.trim(),
      GSTIN: gstin.trim().toUpperCase(),
      PANNumber: pan.trim().toUpperCase(),
      DebitCreditCheck: balType,
      DebitCreditAmount: openBal.trim() ? Number(openBal) || 0 : 0,
      ...(isCust ? {
        CreditLimit: creditLimit.trim() ? Number(creditLimit) || 0 : 0,
        CreditPeriod: creditDays.trim() ? Number(creditDays) || 0 : 0,
      } : {}),
      Notes: notes.trim(),
      BillAddressUID: isEdit ? Number(editData?.BillingAddr?.CustAddressUID ?? editData?.BillingAddr?.VendAddressUID ?? 0) : 0,
      BillAddrLine1: line1.trim(),
      BillAddrCityText: city.trim(),
      BillAddrStateText: state.trim(),
      BillAddrPincode: pincode.trim(),
    };

    setSaving(true);
    try {
      if (isCust) await saveCustomer(session, payload, isEdit ? editUID : undefined);
      else await saveVendor(session, payload, isEdit ? editUID : undefined);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      onSaved();
      onClose();
    } catch (e: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError(e instanceof ApiError ? e.message : `Could not save ${role}.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <MasterFormSheet
      visible={visible}
      title={`${isEdit ? 'Edit' : 'New'} ${isCust ? 'Customer' : 'Vendor'}`}
      subtitle={isEdit ? 'Update profile details' : `Add a ${role} to your directory`}
      icon={isCust ? 'person-outline' : 'storefront-outline'}
      saving={saving}
      saveLabel={isEdit ? 'Update' : `Save ${isCust ? 'Customer' : 'Vendor'}`}
      error={error}
      onClose={onClose}
      onSave={handleSave}
    >
      <FormSectionTitle title="BASIC DETAILS" />
      <FormField label="NAME" value={name} onChangeText={setName} placeholder={`Enter ${role} name`} required />
      <FormRow>
        <FormField label="MOBILE" value={mobile} onChangeText={setMobile} placeholder="10-digit no." keyboardType="phone-pad" flex={1} />
        <FormField label="AREA" value={area} onChangeText={setArea} placeholder="Area / locality" flex={1} />
      </FormRow>
      <FormField label="EMAIL" value={email} onChangeText={setEmail} placeholder="email@example.com" keyboardType="email-address" autoCapitalize="none" />
      <FormRow>
        <FormField label="COMPANY" value={company} onChangeText={setCompany} placeholder="Business name" flex={1} />
        <FormField label="CONTACT PERSON" value={contactPerson} onChangeText={setContactPerson} placeholder="Owner / mgr" flex={1} />
      </FormRow>

      <FormSectionTitle title="TAX & OPENING BALANCE" />
      <FormRow>
        <FormField label="GSTIN" value={gstin} onChangeText={setGstin} placeholder="22AAAAA0000A1Z5" autoCapitalize="characters" flex={1} />
        <FormField label="PAN" value={pan} onChangeText={setPan} placeholder="ABCDE1234F" autoCapitalize="characters" flex={1} />
      </FormRow>
      <FormRow>
        <FormField label="OPENING BALANCE" value={openBal} onChangeText={setOpenBal} placeholder="0.00" keyboardType="decimal-pad" flex={1} />
        <View style={{ flex: 1, gap: 4 }}>
          <T style={st.lbl}>BALANCE TYPE</T>
          <View style={st.seg}>
            <Pressable onPress={() => setBalType('Debit')} style={[st.segBtn, balType === 'Debit' && st.segBtnOn]}>
              <T style={[st.segTxt, balType === 'Debit' && st.segTxtOn]}>Debit</T>
            </Pressable>
            <Pressable onPress={() => setBalType('Credit')} style={[st.segBtn, balType === 'Credit' && st.segBtnOn]}>
              <T style={[st.segTxt, balType === 'Credit' && st.segTxtOn]}>Credit</T>
            </Pressable>
          </View>
        </View>
      </FormRow>
      {isCust && (
        <FormRow>
          <FormField label="CREDIT LIMIT" value={creditLimit} onChangeText={setCreditLimit} placeholder="₹ 0" keyboardType="decimal-pad" flex={1} />
          <FormField label="CREDIT DAYS" value={creditDays} onChangeText={setCreditDays} placeholder="30" keyboardType="number-pad" flex={1} />
        </FormRow>
      )}

      <FormSectionTitle title="BILLING ADDRESS" />
      <FormField label="STREET / LINE 1" value={line1} onChangeText={setLine1} placeholder="Building, street name" />
      <FormRow>
        <FormField label="CITY" value={city} onChangeText={setCity} placeholder="City" flex={1} />
        <FormField label="PINCODE" value={pincode} onChangeText={setPincode} placeholder="600001" keyboardType="number-pad" flex={1} />
      </FormRow>
      <FormField label="STATE" value={state} onChangeText={setState} placeholder="Tamil Nadu" />

      <FormSectionTitle title="NOTES" />
      <FormField label="INTERNAL NOTE" value={notes} onChangeText={setNotes} placeholder="Optional remarks…" multiline />
    </MasterFormSheet>
  );
}

const st = StyleSheet.create({
  lbl: { fontFamily: font.bold, fontSize: 10.5, letterSpacing: 0.6, color: '#566A60' },
  seg: { flexDirection: 'row', gap: 6, height: 44 },
  segBtn: { flex: 1, borderRadius: 11, backgroundColor: lux.white, borderWidth: 1, borderColor: '#DFE5E0', alignItems: 'center', justifyContent: 'center' },
  segBtnOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  segTxt: { fontFamily: font.semi, fontSize: 12.5, color: lux.inkSoft },
  segTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },
});
