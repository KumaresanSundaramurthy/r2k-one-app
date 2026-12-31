/**
 * My Profile screen (`/modules/profile`) — complete CI3 parity with all 9 tabs:
 * Personal | Work Info | Addresses | Emergency | Documents | Signatures | Bank | Expenses | Edu & Exp
 *
 * Uses existing NestJS `api/profile/*` endpoints and preserves `fistName`.
 */
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { Stack } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Image, StyleSheet } from 'react-native';

import {
  ApiError, CountryItem, LocalUploadFile,
  getCountries, getProfileDetails, saveProfileAddress, saveProfileWorkInfo,
  updateProfileDetails,
} from '@/lib/api';
import { fmtIndian, font, lux, luxShadow } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';
import { BrandLoader, ProcessingOverlay } from '@/lib/BrandLoader';
import { FormField, FormRow, FormSectionCard } from '@/lib/MasterFormSheet';
import { ModuleHeader, moduleStyles as ms } from '@/lib/ModuleUI';
import { CountryPickerSheet, DobPickerSheet, LocationPickerSheet } from '@/lib/PartyFormPickers';
import {
  ProfileBankTab, ProfileDocumentsTab, ProfileEduExpTab,
  ProfileEmergencyTab, ProfileExpensesTab, ProfileSignaturesTab,
} from '@/lib/ProfileTabs';
import { T } from '@/lib/T';
import { useToast } from '@/lib/Toast';
import { Ionicons, Pressable, ScrollView, View } from '@/lib/ThemeUI';

type ProfileTab =
  | 'personal' | 'workinfo' | 'addresses' | 'emergency'
  | 'documents' | 'signatures' | 'bankdetails' | 'expenses' | 'education';

const TABS: Array<{ key: ProfileTab; label: string; icon: string }> = [
  { key: 'personal', label: 'Personal', icon: 'person-outline' },
  { key: 'workinfo', label: 'Work Info', icon: 'briefcase-outline' },
  { key: 'addresses', label: 'Addresses', icon: 'location-outline' },
  { key: 'emergency', label: 'Emergency', icon: 'call-outline' },
  { key: 'documents', label: 'Documents', icon: 'folder-outline' },
  { key: 'signatures', label: 'Signatures', icon: 'pencil-outline' },
  { key: 'bankdetails', label: 'Bank', icon: 'card-outline' },
  { key: 'expenses', label: 'Expenses', icon: 'receipt-outline' },
  { key: 'education', label: 'Edu & Exp', icon: 'school-outline' },
];

const WORK_STATUSES = ['Active', 'OnLeave', 'Resigned', 'Terminated'];
const EMPLOYMENT_TYPES = ['Permanent', 'Contract', 'Part-time', 'Intern', 'Consultant'];

function pascalInitials(name: string): string {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return parts[0][0].toUpperCase() + parts[1][0].toLowerCase();
}

export default function ProfileScreen() {
  const { session } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState<ProfileTab>('personal');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  /* Raw lists from getProfileDetails */
  const [departments, setDepartments] = useState<Record<string, any>[]>([]);
  const [designations, setDesignations] = useState<Record<string, any>[]>([]);
  const [orgUsers, setOrgUsers] = useState<Record<string, any>[]>([]);
  const [attachments, setAttachments] = useState<Record<string, any>[]>([]);
  const [countries, setCountries] = useState<CountryItem[]>([]);

  /* Hero / read-only metadata */
  const [userName, setUserName] = useState('');
  const [roleUID, setRoleUID] = useState(0);
  const [roleName, setRoleName] = useState('');
  const [empCode, setEmpCode] = useState('');
  const [lastLogin, setLastLogin] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoFailed, setPhotoFailed] = useState(false);
  const [pendingPhoto, setPendingPhoto] = useState<LocalUploadFile | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);

  /* Compensation (read-only from userFullData) */
  const [salaryInfo, setSalaryInfo] = useState<Record<string, any> | null>(null);

  /* 1. Personal Details & Password */
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [countryISO2, setCountryISO2] = useState('IN');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');
  const [countryOpen, setCountryOpen] = useState(false);

  const [changePwd, setChangePwd] = useState(false);
  const [oldPwd, setOldPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');

  /* 2. Work Info */
  const [deptUID, setDeptUID] = useState(0);
  const [desigUID, setDesigUID] = useState(0);
  const [empStatus, setEmpStatus] = useState('Active');
  const [empType, setEmpType] = useState('');
  const [dateOfJoining, setDateOfJoining] = useState('');
  const [probationEnd, setProbationEnd] = useState('');
  const [noticeDays, setNoticeDays] = useState('');
  const [workEmail, setWorkEmail] = useState('');
  const [workPhone, setWorkPhone] = useState('');
  const [managerUID, setManagerUID] = useState(0);
  const [lastWorkDate, setLastWorkDate] = useState('');
  const [exitReason, setExitReason] = useState('');
  const [workPicker, setWorkPicker] = useState<null | 'dept' | 'desig' | 'mgr'>(null);
  const [dateTarget, setDateTarget] = useState<null | 'join' | 'probation' | 'last'>(null);

  /* 3. Addresses */
  const [currL1, setCurrL1] = useState('');
  const [currL2, setCurrL2] = useState('');
  const [currCity, setCurrCity] = useState('');
  const [currState, setCurrState] = useState('');
  const [currPin, setCurrPin] = useState('');
  const [currCountry, setCurrCountry] = useState('India');

  const [permL1, setPermL1] = useState('');
  const [permL2, setPermL2] = useState('');
  const [permCity, setPermCity] = useState('');
  const [permState, setPermState] = useState('');
  const [permPin, setPermPin] = useState('');
  const [permCountry, setPermCountry] = useState('India');

  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    if (!session) return;
    setLoading(true);
    try {
      const [r, cList] = await Promise.all([
        getProfileDetails(session),
        getCountries().catch(() => [] as CountryItem[]),
      ]);
      if (Array.isArray(cList)) setCountries(cList);

      const u = (r.userInfo ?? {}) as Record<string, any>;
      const f = (r.userFullData ?? {}) as Record<string, any>;

      setDepartments(Array.isArray(r.DepartmentsList) ? r.DepartmentsList : []);
      setDesignations(Array.isArray(r.DesignationsList) ? r.DesignationsList : []);
      setOrgUsers(Array.isArray(r.OrgUsersList) ? r.OrgUsersList : []);
      setAttachments(Array.isArray(r.userAttachments) ? r.userAttachments : []);

      // Personal (userInfo uses User* prefixes; userFullData uses plain names)
      setFirstName(String(u.UserFirstName ?? f.FirstName ?? session.User.FullName?.split(' ')[0] ?? ''));
      setLastName(String(u.UserLastName ?? f.LastName ?? session.User.FullName?.split(' ').slice(1).join(' ') ?? ''));
      setUserName(String(u.UserName ?? f.UserName ?? session.User.UserName ?? ''));
      setCountryCode(String(u.UserCountryCode || f.CountryCode || '+91'));
      setCountryISO2(String(u.UserCountryISO2 || f.CountryISO2 || 'IN'));
      setMobile(String(u.UserMobileNumber ?? f.MobileNumber ?? ''));
      setEmail(String(u.UserEmailAddress ?? f.EmailAddress ?? session.User.EmailAddress ?? ''));
      setRoleUID(Number(u.UserRoleUID ?? f.RoleUID ?? 0));
      setRoleName(String(u.UserRoleName ?? session.User.RoleName ?? ''));
      setEmpCode(String(f.EmployeeCode ?? ''));
      setLastLogin(String(f.LastLoginOn ?? '').slice(0, 16));

      const rawImg = String(u.UserImage ?? '').trim();
      setPhotoUrl(rawImg && /^https?:\/\//i.test(rawImg) ? rawImg : '');
      setPhotoFailed(false);
      setPendingPhoto(null);
      setImageRemoved(false);

      // Work info
      setDeptUID(Number(f.DepartmentUID ?? 0));
      setDesigUID(Number(f.DesignationUID ?? 0));
      setEmpStatus(String(f.EmployeeStatus || 'Active'));
      setEmpType(String(f.EmploymentType ?? ''));
      setDateOfJoining(String(f.DateOfJoining ?? '').slice(0, 10));
      setProbationEnd(String(f.ProbationEndDate ?? '').slice(0, 10));
      setNoticeDays(f.NoticePeriodDays !== null && f.NoticePeriodDays !== undefined ? String(f.NoticePeriodDays) : '');
      setWorkEmail(String(f.WorkEmail ?? ''));
      setWorkPhone(String(f.WorkPhone ?? ''));
      setManagerUID(Number(f.ReportingManagerUID ?? 0));
      setLastWorkDate(String(f.LastWorkingDate ?? '').slice(0, 10));
      setExitReason(String(f.ExitReason ?? ''));

      // Compensation summary (read-only)
      if (f.SalaryType || Number(f.BasicSalary || 0) > 0 || Number(f.Allowances || 0) > 0) {
        setSalaryInfo({
          SalaryType: f.SalaryType,
          BasicSalary: Number(f.BasicSalary || 0),
          Allowances: Number(f.Allowances || 0),
          Incentives: Number(f.Incentives || 0),
          FixedDeductions: Number(f.FixedDeductions || 0),
        });
      } else {
        setSalaryInfo(null);
      }

      // Addresses
      const cur = (f.Addresses?.Current ?? {}) as Record<string, any>;
      setCurrL1(String(cur.AddressLine1 ?? ''));
      setCurrL2(String(cur.AddressLine2 ?? ''));
      setCurrCity(String(cur.City ?? ''));
      setCurrState(String(cur.State ?? ''));
      setCurrPin(String(cur.PinCode ?? ''));
      setCurrCountry(String(cur.Country || 'India'));

      const perm = (f.Addresses?.Permanent ?? {}) as Record<string, any>;
      setPermL1(String(perm.AddressLine1 ?? ''));
      setPermL2(String(perm.AddressLine2 ?? ''));
      setPermCity(String(perm.City ?? ''));
      setPermState(String(perm.State ?? ''));
      setPermPin(String(perm.PinCode ?? ''));
      setPermCountry(String(perm.Country || 'India'));
    } catch {
      toast.error('Could not load full profile details.');
    } finally { setLoading(false); }
  }, [session, toast]);

  useEffect(() => { load(); }, [load]);

  const fullName = `${firstName} ${lastName}`.trim() || userName || session?.User.FullName || 'User';
  const avatarLabel = pascalInitials(fullName);
  const displayPhoto = pendingPhoto?.uri || (!imageRemoved && !photoFailed ? photoUrl : '');

  const deptName = String(departments.find((d) => Number(d.DepartmentUID) === deptUID)?.DepartmentName ?? '');
  const desigName = String(designations.find((d) => Number(d.DesignationUID) === desigUID)?.DesignationName ?? '');
  const mgrName = String(orgUsers.find((m) => Number(m.UserUID) === managerUID)?.FullName ?? '').trim();

  /* ── Photo Picker ── */
  const handlePickPhoto = () => {
    const buttons: Array<{ text: string; style?: 'default' | 'cancel' | 'destructive'; onPress?: () => void }> = [
      {
        text: 'Choose from Gallery',
        onPress: async () => {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) { Alert.alert('Permission needed', 'Allow photo library access.'); return; }
          const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
          if (!res.canceled && res.assets?.length) {
            const a = res.assets[0];
            const mime = a.mimeType || 'image/jpeg';
            setPendingPhoto({ uri: a.uri, name: a.fileName || `avatar_${Date.now()}.jpg`, mime, size: a.fileSize || 0 });
            setImageRemoved(false);
          }
        },
      },
      {
        text: 'Take Photo',
        onPress: async () => {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) { Alert.alert('Permission needed', 'Allow camera access.'); return; }
          const res = await ImagePicker.launchCameraAsync({ allowsEditing: true, aspect: [1, 1], quality: 0.85 });
          if (!res.canceled && res.assets?.length) {
            const a = res.assets[0];
            const mime = a.mimeType || 'image/jpeg';
            setPendingPhoto({ uri: a.uri, name: a.fileName || `avatar_${Date.now()}.jpg`, mime, size: a.fileSize || 0 });
            setImageRemoved(false);
          }
        },
      },
    ];
    if (displayPhoto) {
      buttons.push({
        text: 'Remove Photo',
        style: 'destructive',
        onPress: () => { setPendingPhoto(null); setImageRemoved(true); },
      });
    }
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Profile Photo', 'Update your account picture (save on Personal tab to apply).', buttons);
  };

  /* ── Save Personal ── */
  const handleSavePersonal = async () => {
    if (!session || saving) return;
    setErr('');
    if (!firstName.trim()) { setErr('First name is required.'); return; }
    if (changePwd) {
      if (!oldPwd || !newPwd) { setErr('Enter current and new password.'); return; }
      if (newPwd.length < 6) { setErr('New password must be at least 6 characters.'); return; }
      if (newPwd !== confirmPwd) { setErr('New password and confirm password do not match.'); return; }
    }
    setSaving(true);
    try {
      await updateProfileDetails(
        session,
        {
          fistName: firstName.trim(),
          lastName: lastName.trim(),
          CountryCode: countryCode,
          CountryISO2: countryISO2,
          MobileNumber: mobile.trim(),
          ...(imageRemoved ? { ImageRemoved: 1 } : {}),
          ...(changePwd ? { IsPasswordUpdate: 1, oldPassword: oldPwd, newPassword: newPwd, confirmPassword: confirmPwd } : {}),
        },
        pendingPhoto,
      );
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.success(changePwd ? 'Profile & password updated.' : 'Profile updated successfully.');
      setOldPwd(''); setNewPwd(''); setConfirmPwd(''); setChangePwd(false);
      await load();
    } catch (e: any) {
      const msg = e instanceof ApiError ? e.message : 'Could not update profile.';
      setErr(msg); toast.error(msg);
    } finally { setSaving(false); }
  };

  /* ── Save Work Info ── */
  const handleSaveWorkInfo = async () => {
    if (!session || saving) return;
    setErr(''); setSaving(true);
    try {
      await saveProfileWorkInfo(session, {
        DepartmentUID: deptUID || undefined,
        DesignationUID: desigUID || undefined,
        EmployeeStatus: roleUID === 1 ? 'Active' : empStatus,
        EmploymentType: empType || undefined,
        DateOfJoining: dateOfJoining || undefined,
        ProbationEndDate: probationEnd || undefined,
        NoticePeriodDays: noticeDays.trim(),
        WorkEmail: workEmail.trim(),
        WorkPhone: workPhone.trim(),
        ReportingManagerUID: managerUID || undefined,
        LastWorkingDate: lastWorkDate || undefined,
        ExitReason: exitReason.trim(),
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.success('Work information saved.');
    } catch (e: any) {
      const msg = e instanceof ApiError ? e.message : 'Could not save work info.';
      setErr(msg); toast.error(msg);
    } finally { setSaving(false); }
  };

  /* ── Save Addresses ── */
  const handleSaveAddresses = async () => {
    if (!session || saving) return;
    setErr(''); setSaving(true);
    try {
      await saveProfileAddress(session, {
        CurrAddressLine1: currL1.trim(), CurrAddressLine2: currL2.trim(),
        CurrCity: currCity.trim(), CurrState: currState.trim(),
        CurrPinCode: currPin.trim(), CurrCountry: currCountry.trim() || 'India',
        PermAddressLine1: permL1.trim(), PermAddressLine2: permL2.trim(),
        PermCity: permCity.trim(), PermState: permState.trim(),
        PermPinCode: permPin.trim(), PermCountry: permCountry.trim() || 'India',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      toast.success('Addresses saved.');
    } catch (e: any) {
      const msg = e instanceof ApiError ? e.message : 'Could not save addresses.';
      setErr(msg); toast.error(msg);
    } finally { setSaving(false); }
  };

  const copyCurrToPerm = () => {
    setPermL1(currL1); setPermL2(currL2); setPermCity(currCity);
    setPermState(currState); setPermPin(currPin); setPermCountry(currCountry);
    toast.success('Copied current address to permanent.');
  };

  return (
    <View style={ms.root}>
      <Stack.Screen options={{ headerShown: false }} />
      <ModuleHeader
        title="My Profile"
        subtitle={roleName || 'Personal & employee details'}
        backFallback="/me"
        badgeIcon="person-circle-outline"
      />

      {loading ? (
        <View style={ms.center}><BrandLoader message="Loading profile…" /></View>
      ) : (
        <ScrollView contentContainerStyle={st.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Profile Identity Hero Card */}
          <View style={st.heroCard}>
            <Pressable onPress={handlePickPhoto} style={st.avatarWrap} accessibilityLabel="Change profile photo">
              {displayPhoto ? (
                <Image
                  source={{ uri: displayPhoto }}
                  style={st.avatarImg}
                  resizeMode="cover"
                  onError={() => setPhotoFailed(true)}
                />
              ) : (
                <T style={st.avatarTxt}>{avatarLabel}</T>
              )}
              <View style={st.camBadge}>
                <Ionicons name="camera" size={12} color="#FFFFFF" />
              </View>
            </Pressable>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <T style={st.heroName} numberOfLines={1}>{fullName}</T>
              <T style={st.heroRole} numberOfLines={1}>
                {[roleName, desigName, deptName].filter(Boolean).join(' · ') || 'Team Member'}
              </T>
              <View style={st.metaChips}>
                {!!empCode && <View style={st.metaChip}><T style={st.metaChipTxt}>ID: {empCode}</T></View>}
                <View style={[st.metaChip, { backgroundColor: empStatus === 'Active' ? lux.sageTint : lux.amberTint }]}>
                  <T style={[st.metaChipTxt, { color: empStatus === 'Active' ? lux.emeraldDeep : lux.amber }]}>
                    {empStatus}
                  </T>
                </View>
              </View>
              {!!lastLogin && <T style={st.lastLogin}>Last login: {lastLogin}</T>}
            </View>
          </View>

          {/* Horizontal 9-Tab Bar (Full CI3 parity) */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.tabBar}>
            {TABS.map((t) => {
              const on = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => { setErr(''); setTab(t.key); }}
                  style={[st.tabPill, on && st.tabPillOn]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                >
                  <Ionicons name={t.icon as never} size={14} color={on ? '#FFFFFF' : lux.inkSoft} />
                  <T style={[st.tabTxt, on && st.tabTxtOn]}>{t.label}</T>
                </Pressable>
              );
            })}
          </ScrollView>

          {!!err && (
            <View style={st.errBox}>
              <Ionicons name="alert-circle" size={16} color={lux.red} />
              <T style={st.errTxt}>{err}</T>
            </View>
          )}

          {/* ── 1. PERSONAL DETAILS ── */}
          {tab === 'personal' && (
            <>
              <FormSectionCard title="Personal Details" subtitle="Name, contact & login identity" icon="person-outline" iconBg={lux.sageTint} iconColor={lux.emerald}>
                <FormRow>
                  <FormField label="FIRST NAME" value={firstName} onChangeText={setFirstName} placeholder="First name" required flex={1} />
                  <FormField label="LAST NAME" value={lastName} onChangeText={setLastName} placeholder="Last name" flex={1} />
                </FormRow>
                <View style={{ gap: 4 }}>
                  <T style={st.lbl}>MOBILE NUMBER</T>
                  <View style={st.phoneRow}>
                    <Pressable onPress={() => setCountryOpen(true)} style={st.ccBtn}>
                      <T style={st.ccTxt}>{countryCode}</T>
                      <Ionicons name="chevron-down" size={12} color={lux.inkSoft} />
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <FormField label="" value={mobile} onChangeText={setMobile} placeholder="98400 00000" keyboardType="phone-pad" />
                    </View>
                  </View>
                </View>
                <FormField label="EMAIL ADDRESS" value={email} onChangeText={() => {}} placeholder="email@example.com" editable={false} />
                <FormField label="USERNAME" value={userName} onChangeText={() => {}} placeholder="username" editable={false} />
              </FormSectionCard>

              <FormSectionCard
                title="Change Password"
                subtitle="Keep your account secure"
                icon="lock-closed-outline"
                iconBg={lux.amberTint}
                iconColor={lux.amber}
                collapsible
                defaultExpanded={changePwd}
                right={
                  <Pressable onPress={() => setChangePwd((v) => !v)} style={st.togglePill}>
                    <T style={st.toggleTxt}>{changePwd ? 'Cancel' : 'Update'}</T>
                  </Pressable>
                }
              >
                {changePwd && (
                  <>
                    <FormField label="CURRENT PASSWORD" value={oldPwd} onChangeText={setOldPwd} placeholder="Enter current password" secureTextEntry />
                    <FormField label="NEW PASSWORD" value={newPwd} onChangeText={setNewPwd} placeholder="Min 6 characters" secureTextEntry />
                    <FormField label="CONFIRM PASSWORD" value={confirmPwd} onChangeText={setConfirmPwd} placeholder="Re-enter new password" secureTextEntry />
                  </>
                )}
              </FormSectionCard>

              <Pressable onPress={handleSavePersonal} style={({ pressed }) => [st.saveBtn, pressed && { opacity: 0.88 }]}>
                <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                <T style={st.saveTxt}>Save Personal Details</T>
              </Pressable>
            </>
          )}

          {/* ── 2. WORK INFO ── */}
          {tab === 'workinfo' && (
            <>
              <FormSectionCard title="Employment & Role" subtitle="Department, designation & status" icon="briefcase-outline" iconBg={lux.slateTint} iconColor={lux.slate}>
                <FormField label="EMPLOYEE CODE" value={empCode} onChangeText={() => {}} placeholder="Not assigned" editable={false} />
                <FormRow>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T style={st.lbl}>DEPARTMENT</T>
                    <Pressable onPress={() => setWorkPicker('dept')} style={st.pickerBtn}>
                      <T style={st.pickerTxt} numberOfLines={1}>{deptName || 'Select'}</T>
                      <Ionicons name="chevron-down" size={14} color={lux.inkMuted} />
                    </Pressable>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T style={st.lbl}>DESIGNATION</T>
                    <Pressable onPress={() => setWorkPicker('desig')} style={st.pickerBtn}>
                      <T style={st.pickerTxt} numberOfLines={1}>{desigName || 'Select'}</T>
                      <Ionicons name="chevron-down" size={14} color={lux.inkMuted} />
                    </Pressable>
                  </View>
                </FormRow>

                <View style={{ gap: 5 }}>
                  <T style={st.lbl}>EMPLOYEE STATUS {roleUID === 1 ? '(Owner stays Active)' : ''}</T>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
                    {WORK_STATUSES.map((ws) => (
                      <Pressable
                        key={ws}
                        disabled={roleUID === 1}
                        onPress={() => setEmpStatus(ws)}
                        style={[st.chip, empStatus === ws && st.chipOn]}
                      >
                        <T style={[st.chipTxt, empStatus === ws && st.chipTxtOn]}>{ws}</T>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>

                <View style={{ gap: 5 }}>
                  <T style={st.lbl}>EMPLOYMENT TYPE</T>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.chipRow}>
                    {EMPLOYMENT_TYPES.map((et) => (
                      <Pressable key={et} onPress={() => setEmpType(et)} style={[st.chip, empType === et && st.chipOn]}>
                        <T style={[st.chipTxt, empType === et && st.chipTxtOn]}>{et}</T>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>

                <View style={{ gap: 4 }}>
                  <T style={st.lbl}>REPORTING MANAGER</T>
                  <Pressable onPress={() => setWorkPicker('mgr')} style={st.pickerBtn}>
                    <T style={st.pickerTxt} numberOfLines={1}>{mgrName || 'None'}</T>
                    <Ionicons name="chevron-down" size={14} color={lux.inkMuted} />
                  </Pressable>
                </View>
              </FormSectionCard>

              <FormSectionCard title="Dates & Work Contact" subtitle="Joining, probation & exit info" icon="calendar-outline" iconBg={lux.emeraldTint} iconColor={lux.emerald}>
                <FormRow>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T style={st.lbl}>DATE OF JOINING</T>
                    <Pressable onPress={() => setDateTarget('join')} style={st.pickerBtn}>
                      <T style={st.pickerTxt}>{dateOfJoining || 'Select'}</T>
                    </Pressable>
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <T style={st.lbl}>PROBATION END</T>
                    <Pressable onPress={() => setDateTarget('probation')} style={st.pickerBtn}>
                      <T style={st.pickerTxt}>{probationEnd || 'Select'}</T>
                    </Pressable>
                  </View>
                </FormRow>
                <FormRow>
                  <FormField label="WORK EMAIL" value={workEmail} onChangeText={setWorkEmail} placeholder="work@company.com" keyboardType="email-address" autoCapitalize="none" flex={1.3} />
                  <FormField label="NOTICE (DAYS)" value={noticeDays} onChangeText={setNoticeDays} placeholder="30" keyboardType="number-pad" flex={0.8} />
                </FormRow>
                <FormRow>
                  <FormField label="WORK PHONE" value={workPhone} onChangeText={setWorkPhone} placeholder="Extension / phone" keyboardType="phone-pad" flex={1} />
                  <View style={{ flex: 1, gap: 4 }}>
                    <T style={st.lbl}>LAST WORKING DATE</T>
                    <Pressable onPress={() => setDateTarget('last')} style={st.pickerBtn}>
                      <T style={st.pickerTxt}>{lastWorkDate || 'Select'}</T>
                    </Pressable>
                  </View>
                </FormRow>
                <FormField label="EXIT REASON" value={exitReason} onChangeText={setExitReason} placeholder="Optional" multiline />
              </FormSectionCard>

              {salaryInfo && (
                <FormSectionCard title="Compensation Summary" subtitle="Read-only payroll structure" icon="cash-outline" iconBg={lux.amberTint} iconColor={lux.amber}>
                  <View style={st.salaryGrid}>
                    <SalaryTile label="Type" value={String(salaryInfo.SalaryType || 'Monthly')} />
                    <SalaryTile label="Basic" value={`₹${fmtIndian(salaryInfo.BasicSalary)}`} />
                    <SalaryTile label="Allowances" value={`₹${fmtIndian(salaryInfo.Allowances)}`} />
                    <SalaryTile label="Incentives" value={`₹${fmtIndian(salaryInfo.Incentives)}`} />
                    <SalaryTile label="Deductions" value={`₹${fmtIndian(salaryInfo.FixedDeductions)}`} />
                  </View>
                </FormSectionCard>
              )}

              <Pressable onPress={handleSaveWorkInfo} style={({ pressed }) => [st.saveBtn, pressed && { opacity: 0.88 }]}>
                <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                <T style={st.saveTxt}>Save Work Information</T>
              </Pressable>
            </>
          )}

          {/* ── 3. ADDRESSES ── */}
          {tab === 'addresses' && (
            <>
              <FormSectionCard title="Current Address" subtitle="Residential address" icon="home-outline" iconBg={lux.sageTint} iconColor={lux.emerald}>
                <FormField label="ADDRESS LINE 1" value={currL1} onChangeText={setCurrL1} placeholder="Door no., street" />
                <FormField label="ADDRESS LINE 2" value={currL2} onChangeText={setCurrL2} placeholder="Area / landmark" />
                <FormRow>
                  <FormField label="CITY" value={currCity} onChangeText={setCurrCity} placeholder="City" flex={1} />
                  <FormField label="STATE" value={currState} onChangeText={setCurrState} placeholder="State" flex={1} />
                </FormRow>
                <FormRow>
                  <FormField label="PIN CODE" value={currPin} onChangeText={setCurrPin} placeholder="600001" keyboardType="number-pad" maxLength={10} flex={1} />
                  <FormField label="COUNTRY" value={currCountry} onChangeText={setCurrCountry} placeholder="India" flex={1} />
                </FormRow>
              </FormSectionCard>

              <FormSectionCard
                title="Permanent Address"
                subtitle="Official home address"
                icon="location-outline"
                iconBg={lux.tealTint}
                iconColor={lux.teal}
                right={
                  <Pressable onPress={copyCurrToPerm} style={st.copyPill}>
                    <T style={st.copyPillTxt}>Same as Current</T>
                  </Pressable>
                }
              >
                <FormField label="ADDRESS LINE 1" value={permL1} onChangeText={setPermL1} placeholder="Door no., street" />
                <FormField label="ADDRESS LINE 2" value={permL2} onChangeText={setPermL2} placeholder="Area / landmark" />
                <FormRow>
                  <FormField label="CITY" value={permCity} onChangeText={setPermCity} placeholder="City" flex={1} />
                  <FormField label="STATE" value={permState} onChangeText={setPermState} placeholder="State" flex={1} />
                </FormRow>
                <FormRow>
                  <FormField label="PIN CODE" value={permPin} onChangeText={setPermPin} placeholder="600001" keyboardType="number-pad" maxLength={10} flex={1} />
                  <FormField label="COUNTRY" value={permCountry} onChangeText={setPermCountry} placeholder="India" flex={1} />
                </FormRow>
              </FormSectionCard>

              <Pressable onPress={handleSaveAddresses} style={({ pressed }) => [st.saveBtn, pressed && { opacity: 0.88 }]}>
                <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
                <T style={st.saveTxt}>Save Addresses</T>
              </Pressable>
            </>
          )}

          {/* ── 4–9. MODULAR CI3 TABS ── */}
          {session && tab === 'emergency' && <ProfileEmergencyTab session={session} />}
          {session && tab === 'documents' && (
            <ProfileDocumentsTab session={session} attachments={attachments} onChange={setAttachments} />
          )}
          {session && tab === 'signatures' && <ProfileSignaturesTab session={session} />}
          {session && tab === 'bankdetails' && <ProfileBankTab session={session} />}
          {session && tab === 'expenses' && <ProfileExpensesTab session={session} />}
          {session && tab === 'education' && <ProfileEduExpTab session={session} />}
        </ScrollView>
      )}

      {/* Pickers */}
      <CountryPickerSheet
        visible={countryOpen}
        countries={countries}
        selectedISO2={countryISO2}
        loading={false}
        onSelect={(c) => { setCountryCode(c.phonecode ? `+${String(c.phonecode).replace(/^\+/, '')}` : '+91'); setCountryISO2(c.iso2 || 'IN'); setCountryOpen(false); }}
        onClose={() => setCountryOpen(false)}
      />
      <LocationPickerSheet
        visible={workPicker === 'dept'}
        title="Select Department"
        placeholder="Search department…"
        items={departments.map((d) => ({ id: Number(d.DepartmentUID), name: String(d.DepartmentName || '') })).filter((x) => x.id > 0 && x.name)}
        selectedName={deptName}
        loading={false}
        onSelect={(it) => setDeptUID(it.id)}
        onClose={() => setWorkPicker(null)}
      />
      <LocationPickerSheet
        visible={workPicker === 'desig'}
        title="Select Designation"
        placeholder="Search designation…"
        items={designations.map((d) => ({ id: Number(d.DesignationUID), name: String(d.DesignationName || '') })).filter((x) => x.id > 0 && x.name)}
        selectedName={desigName}
        loading={false}
        onSelect={(it) => setDesigUID(it.id)}
        onClose={() => setWorkPicker(null)}
      />
      <LocationPickerSheet
        visible={workPicker === 'mgr'}
        title="Reporting Manager"
        placeholder="Search employee…"
        items={[
          { id: 0, name: 'None' },
          ...orgUsers
            .filter((u) => Number(u.UserUID) !== session?.User.UserUID)
            .map((u) => ({ id: Number(u.UserUID), name: String(u.FullName || '').trim() }))
            .filter((x) => x.id > 0 && x.name),
        ]}
        selectedName={managerUID > 0 ? mgrName : 'None'}
        loading={false}
        onSelect={(it) => setManagerUID(it.id)}
        onClose={() => setWorkPicker(null)}
      />
      <DobPickerSheet
        visible={!!dateTarget}
        value={dateTarget === 'join' ? dateOfJoining : dateTarget === 'probation' ? probationEnd : lastWorkDate}
        onSelect={(d) => {
          if (dateTarget === 'join') setDateOfJoining(d);
          else if (dateTarget === 'probation') setProbationEnd(d);
          else if (dateTarget === 'last') setLastWorkDate(d);
          setDateTarget(null);
        }}
        onClear={() => {
          if (dateTarget === 'join') setDateOfJoining('');
          else if (dateTarget === 'probation') setProbationEnd('');
          else if (dateTarget === 'last') setLastWorkDate('');
          setDateTarget(null);
        }}
        onClose={() => setDateTarget(null)}
      />

      <ProcessingOverlay visible={saving} message="Saving profile…" />
    </View>
  );
}

function SalaryTile({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.salaryTile}>
      <T style={st.salaryLbl}>{label}</T>
      <T style={st.salaryVal}>{value}</T>
    </View>
  );
}

const st = StyleSheet.create({
  scroll: { padding: 14, gap: 13, paddingBottom: 118 },
  heroCard: {
    flexDirection: 'row', alignItems: 'center', gap: 13, padding: 14,
    backgroundColor: lux.white, borderRadius: 18, borderWidth: 1, borderColor: lux.line, ...luxShadow,
  },
  avatarWrap: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: lux.emerald,
    borderWidth: 1.5, borderColor: lux.gold, alignItems: 'center', justifyContent: 'center',
    position: 'relative', flexShrink: 0,
  },
  avatarImg: { width: '100%', height: '100%', borderRadius: 18 },
  avatarTxt: { fontFamily: font.serif, fontSize: 28, color: '#FFFFFF', letterSpacing: 0.4 },
  camBadge: {
    position: 'absolute', bottom: -3, right: -3, width: 22, height: 22, borderRadius: 11,
    backgroundColor: lux.emeraldDeep, borderWidth: 2, borderColor: lux.white,
    alignItems: 'center', justifyContent: 'center',
  },
  heroName: { fontFamily: font.serif, fontSize: 22, lineHeight: 26, color: lux.ink },
  heroRole: { fontFamily: font.med, fontSize: 11.5, color: lux.inkMuted },
  metaChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 },
  metaChip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, backgroundColor: '#F3F6F4' },
  metaChipTxt: { fontFamily: font.bold, fontSize: 10, color: lux.inkSoft },
  lastLogin: { fontFamily: font.reg, fontSize: 10, color: lux.inkFaint, marginTop: 2 },

  tabBar: { gap: 7, paddingVertical: 2, paddingRight: 10 },
  tabPill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 13, paddingVertical: 8, borderRadius: 999,
    backgroundColor: lux.white, borderWidth: 1, borderColor: lux.line,
  },
  tabPillOn: { backgroundColor: lux.emerald, borderColor: lux.emerald },
  tabTxt: { fontFamily: font.bold, fontSize: 12, color: lux.inkSoft },
  tabTxtOn: { color: '#FFFFFF' },

  errBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, backgroundColor: lux.redTint },
  errTxt: { flex: 1, fontFamily: font.semi, fontSize: 12.5, color: lux.red },
  lbl: { fontFamily: font.bold, fontSize: 10, letterSpacing: 0.65, color: '#566A60' },
  phoneRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  ccBtn: {
    height: 43, paddingHorizontal: 11, borderRadius: 11,
    backgroundColor: '#F7F9F7', borderWidth: 1, borderColor: '#DCE5DE',
    flexDirection: 'row', alignItems: 'center', gap: 4,
  },
  ccTxt: { fontFamily: font.bold, fontSize: 13, color: lux.ink },
  togglePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99, backgroundColor: lux.amberTint },
  toggleTxt: { fontFamily: font.bold, fontSize: 11.5, color: lux.amber },
  copyPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 99, backgroundColor: lux.tealTint },
  copyPillTxt: { fontFamily: font.bold, fontSize: 10.5, color: lux.teal },
  pickerBtn: {
    height: 43, borderRadius: 11, backgroundColor: '#F7F9F7', borderWidth: 1, borderColor: '#DCE5DE',
    paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6,
  },
  pickerTxt: { flex: 1, fontFamily: font.semi, fontSize: 13, color: lux.ink },
  chipRow: { gap: 7, paddingRight: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 99, backgroundColor: '#F3F6F4', borderWidth: 1, borderColor: '#DCE5DE' },
  chipOn: { backgroundColor: lux.sageTint, borderColor: lux.emerald, borderWidth: 1.5 },
  chipTxt: { fontFamily: font.semi, fontSize: 11.5, color: lux.inkSoft },
  chipTxtOn: { fontFamily: font.bold, color: lux.emeraldDeep },

  salaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  salaryTile: {
    minWidth: '46%', flex: 1, padding: 10, borderRadius: 11,
    backgroundColor: '#F7F9F7', borderWidth: 1, borderColor: '#DCE5DE', gap: 2,
  },
  salaryLbl: { fontFamily: font.med, fontSize: 10.5, color: lux.inkMuted },
  salaryVal: { fontFamily: font.bold, fontSize: 13.5, color: lux.ink },

  saveBtn: {
    height: 48, borderRadius: 14, backgroundColor: lux.emerald,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: 4,
  },
  saveTxt: { fontFamily: font.bold, fontSize: 14.5, color: '#FFFFFF' },
});
