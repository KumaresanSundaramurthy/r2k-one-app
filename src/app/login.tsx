import { Ionicons } from '@expo/vector-icons';
import { DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold } from '@expo-google-fonts/dm-sans';
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useFonts } from 'expo-font';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator, Animated, Easing, Image, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ApiError, blockedNextStepMessage, getLoginConfig, identify, loginWithPassword,
  sendOtp, verifyOtp, type IdentifiedUser,
} from '@/lib/api';
import { app } from '@/lib/appTheme';
import { useAuth } from '@/lib/auth';

type Step = 'user' | 'verify';
type Method = 'otp' | 'password';

const DOTS = require('../../assets/images/dots.png');

/**
 * R2K sign-in — the app's own editorial style: warm paper, dot texture,
 * serif display heading with coral brush, floating sheet, spring feedback.
 * Flow mirrors CI3: identify -> (OTP | password) -> session.
 */
export default function Login() {
  const [fontsLoaded] = useFonts({
    InstrumentSerif_400Regular,
    DMSans_400Regular, DMSans_500Medium, DMSans_600SemiBold, DMSans_700Bold,
  });
  return fontsLoaded ? <LoginInner /> : <View style={st.page} />;
}

function LoginInner() {
  const { establish } = useAuth();

  const [step, setStep] = useState<Step>('user');
  const [method, setMethod] = useState<Method>('otp');
  const [twoStepOrg, setTwoStepOrg] = useState(false);
  const [orgLogo, setOrgLogo] = useState('');

  const [identifier, setIdentifier] = useState('');
  const [user, setUser] = useState<IdentifiedUser | null>(null);

  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [cooldown, setCooldown] = useState(0);

  const [busy, setBusy] = useState<'' | 'identify' | 'password' | 'sendOtp' | 'verifyOtp'>('');
  const [error, setError] = useState('');
  const [step2Error, setStep2Error] = useState('');

  const rise = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const progress = useRef(new Animated.Value(0.28)).current;

  useEffect(() => {
    Animated.stagger(90, [
      Animated.timing(rise, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    Animated.timing(progress, { toValue: 0.28, duration: 1, useNativeDriver: false }).start();
  }, [rise, progress]);

  useEffect(() => {
    getLoginConfig().then(c => {
      setTwoStepOrg(c.twoStepLogin);
      setOrgLogo(c.orgLogo);
    }).catch(() => { /* password path works without config */ });
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const swap = (fn: () => void) => {
    Animated.sequence([
      Animated.timing(fade, { toValue: 0.15, duration: 110, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    Animated.timing(progress, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    fn();
  };

  const fail = (setter: (v: string) => void, msg: string) => {
    setter(msg);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  const finish = async (r: { token?: string; nextStep?: string; message?: string }) => {
    if (!r.token) throw new ApiError(blockedNextStepMessage(r.nextStep) ?? r.message ?? 'Login did not produce a session.');
    await establish(r.token);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.replace('/(tabs)');
  };

  const onContinue = async () => {
    const id = identifier.trim();
    if (!id) { fail(setError, 'Enter your username or email.'); return; }
    setBusy('identify'); setError('');
    try {
      const found = await identify(id);
      setUser(found); setPassword(''); setOtp(''); setOtpSent(false); setStep2Error('');
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      swap(() => setStep('verify'));
    } catch (e) {
      fail(setError, e instanceof ApiError ? e.message : 'Could not verify the username.');
    } finally {
      setBusy('');
    }
  };

  const notYou = () => {
    setUser(null); setPassword(''); setOtp(''); setOtpSent(false); setError(''); setStep2Error('');
    Animated.timing(progress, { toValue: 0.28, duration: 320, useNativeDriver: false }).start();
    swap(() => setStep('user'));
  };

  const onPassword = async () => {
    if (!user || !password) { fail(setStep2Error, 'Enter your password.'); return; }
    setBusy('password'); setStep2Error('');
    try {
      await finish(await loginWithPassword(user.loginToken, password));
    } catch (e) {
      fail(setStep2Error, e instanceof ApiError ? e.message : 'Sign in failed.');
    } finally {
      setBusy('');
    }
  };

  const onSendOtp = async () => {
    if (!user) return;
    setBusy('sendOtp'); setStep2Error('');
    try {
      const r = await sendOtp(user.loginToken);
      setOtpSent(true);
      setCooldown(r.cooldown > 0 ? r.cooldown : 60);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (e) {
      fail(setStep2Error, e instanceof ApiError ? e.message : 'Could not send the OTP.');
    } finally {
      setBusy('');
    }
  };

  const onVerifyOtp = async () => {
    if (!user || !/^\d{6}$/.test(otp)) { fail(setStep2Error, 'Enter the 6-digit OTP.'); return; }
    setBusy('verifyOtp'); setStep2Error('');
    try {
      await finish(await verifyOtp(user.loginToken, otp));
    } catch (e) {
      fail(setStep2Error, e instanceof ApiError ? e.message : 'OTP verification failed.');
    } finally {
      setBusy('');
    }
  };

  const riseStyle = {
    opacity: rise,
    transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }],
  };

  return (
    <View style={st.page}>
      <Image source={DOTS} style={st.dots} resizeMode="repeat" accessibilityLabel="Background pattern" />

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={st.kav}>
        <ScrollView contentContainerStyle={st.scroller} keyboardShouldPersistTaps="handled" bounces={false}>
          <SafeAreaView style={{ flex: 1 }}>

            {/* brand line */}
            <Animated.View style={[st.brandRow, riseStyle]}>
              {orgLogo
                ? <Image source={{ uri: orgLogo }} style={st.brandLogo} accessibilityLabel="R2K logo" />
                : <View style={st.brandMark}><Text style={st.brandMarkTxt}>R2K</Text></View>}
              <Text style={st.brandName}>Warehouse</Text>
            </Animated.View>

            {/* editorial heading */}
            <Animated.View style={[st.head, riseStyle]}>
              <Text style={st.title}>{step === 'user' ? 'Sign in.' : step === 'verify' && twoStepOrg ? 'Verify.' : 'Welcome back.'}</Text>
              <View style={st.brushTrack}>
                <Animated.View style={[st.brush, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['18%', '100%'] }) }]} />
              </View>
              <Text style={st.subtitle}>
                {step === 'user'
                  ? 'Your stock, your counters — wherever you are.'
                  : user ? `Hi ${user.displayName.split(' ')[0]}, one more step to get in.` : ''}
              </Text>
            </Animated.View>

            {/* sheet */}
            <Animated.View style={[st.sheet, riseStyle, { opacity: Animated.multiply(rise, fade) }]}>

              {step === 'user' ? (
                <>
                  <FieldLabel text="Username (or) Email" />
                  <Field
                    value={identifier}
                    onChangeText={setIdentifier}
                    placeholder="Enter your username"
                    trailing="person-outline"
                    onSubmit={onContinue}
                  />
                  <AlertText text={error} />
                  <BigBtn label="Continue" icon="arrow-forward" busy={busy === 'identify'} disabled={!identifier.trim()} onPress={onContinue} />
                </>
              ) : user && (
                <>
                  {/* confirmed user chip */}
                  <View style={st.userChip}>
                    <View style={st.userAvatar}>
                      {user.imageUrl
                        ? <Image source={{ uri: user.imageUrl }} style={st.userAvatarImg} accessibilityLabel={`${user.displayName} photo`} />
                        : <Text style={st.userLetter}>{user.avatarLetter}</Text>}
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={st.userName} numberOfLines={1}>{user.displayName}</Text>
                      <Text style={st.userHandle}>@{user.username}</Text>
                    </View>
                    <Pressable onPress={notYou} hitSlop={10} accessibilityRole="button" accessibilityLabel="Change user">
                      <Text style={st.notYou}>Not you?</Text>
                    </Pressable>
                  </View>

                  {twoStepOrg && (
                    <View style={st.tabs}>
                      <Tab label="Email OTP" icon="mail-outline" on={method === 'otp'} onPress={() => { setMethod('otp'); setStep2Error(''); }} />
                      <Tab label="Password" icon="lock-closed-outline" on={method === 'password'} onPress={() => { setMethod('password'); setStep2Error(''); }} />
                    </View>
                  )}

                  {(!twoStepOrg || method === 'password') ? (
                    <>
                      <FieldLabel text="Password" />
                      <Field
                        value={password}
                        onChangeText={setPassword}
                        placeholder="Enter your password"
                        secure={!showPw}
                        trailing={showPw ? 'eye-outline' : 'eye-off-outline'}
                        onTrailing={() => setShowPw(v => !v)}
                        trailingLabel={showPw ? 'Hide password' : 'Show password'}
                        onSubmit={onPassword}
                      />
                      <AlertText text={step2Error} />
                      <BigBtn label="Sign in" icon="log-in-outline" busy={busy === 'password'} disabled={!password} onPress={onPassword} />
                    </>
                  ) : !otpSent ? (
                    <>
                      <Text style={st.otpDesc}>We&apos;ll text a 6-digit code to your registered email. It stays valid for 5 minutes.</Text>
                      <AlertText text={step2Error} />
                      <BigBtn label="Send OTP" icon="paper-plane-outline" busy={busy === 'sendOtp'} onPress={onSendOtp} />
                    </>
                  ) : (
                    <>
                      <Text style={st.otpDescSent}>Code sent! Check your inbox.</Text>
                      <FieldLabel text="Enter OTP" />
                      <OtpRow value={otp} onChange={setOtp} onSubmit={onVerifyOtp} />
                      <View style={st.resendRow}>
                        <Text style={st.countdown}>{cooldown > 0 ? `Resend in ${cooldown}s` : ''}</Text>
                        <Pressable onPress={cooldown === 0 ? onSendOtp : undefined} disabled={cooldown > 0 || busy === 'sendOtp'} hitSlop={8} accessibilityRole="button">
                          <Text style={[st.resend, (cooldown > 0 || busy === 'sendOtp') && st.resendOff]}>Resend OTP</Text>
                        </Pressable>
                      </View>
                      <AlertText text={step2Error} />
                      <BigBtn label="Verify & enter" icon="shield-checkmark-outline" busy={busy === 'verifyOtp'} disabled={otp.length !== 6} onPress={onVerifyOtp} />
                    </>
                  )}
                </>
              )}
            </Animated.View>

            <View style={st.trust}>
              <Ionicons name="lock-closed" size={12} color={app.ink4} />
              <Text style={st.trustTxt}>Secured by R2K encrypted sessions</Text>
            </View>
          </SafeAreaView>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

/* ── pieces ── */

function FieldLabel({ text }: { text: string }) {
  return <Text style={st.label}>{text}</Text>;
}

function Field(p: {
  value: string; onChangeText: (t: string) => void; placeholder: string;
  secure?: boolean; trailing: string; onTrailing?: () => void; trailingLabel?: string;
  onSubmit?: () => void;
}) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[st.field, focus && st.fieldOn]}>
      <TextInput
        style={st.input}
        value={p.value}
        onChangeText={p.onChangeText}
        placeholder={p.placeholder}
        placeholderTextColor={app.ink4}
        secureTextEntry={p.secure}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        onSubmitEditing={p.onSubmit}
        accessibilityLabel={p.placeholder}
      />
      {p.onTrailing ? (
        <Pressable onPress={p.onTrailing} hitSlop={10} accessibilityRole="button" accessibilityLabel={p.trailingLabel}>
          <Ionicons name={p.trailing as never} size={20} color={focus ? app.coral : app.ink4} />
        </Pressable>
      ) : (
        <Ionicons name={p.trailing as never} size={20} color={focus ? app.coral : app.ink4} />
      )}
    </View>
  );
}

/** 6-cell OTP driven by one hidden field. */
function OtpRow({ value, onChange, onSubmit }: { value: string; onChange: (v: string) => void; onSubmit: () => void }) {
  const ref = useRef<React.ComponentRef<typeof TextInput>>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={st.otpWrap} accessibilityRole="none">
      {Array.from({ length: 6 }).map((_, i) => {
        const filled = i < value.length;
        const active = i === value.length;
        return (
          <View key={i} style={[st.otpCell, filled && st.otpFilled, active && st.otpActive]}>
            <Text style={[st.otpDigit, filled && { color: app.ink }]}>{filled ? value[i] : ''}</Text>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        style={st.otpHidden}
        value={value}
        onChangeText={t => onChange(t.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        maxLength={6}
        onSubmitEditing={onSubmit}
        accessibilityLabel="6 digit OTP"
      />
    </Pressable>
  );
}

function Tab({ label, icon, on, onPress }: { label: string; icon: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[st.tab, on && st.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
      <Ionicons name={icon as never} size={15} color={on ? app.ink : app.ink4} />
      <Text style={[st.tabTxt, on && st.tabTxtOn]}>{label}</Text>
    </Pressable>
  );
}

function AlertText({ text }: { text: string }) {
  if (!text) return null;
  return (
    <View style={st.alert} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={16} color={app.red} />
      <Text style={st.alertTxt}>{text}</Text>
    </View>
  );
}

function BigBtn({ label, icon, busy, disabled, onPress }: { label: string; icon: string; busy: boolean; disabled?: boolean; onPress: () => void }) {
  const scale = useRef(new Animated.Value(1)).current;
  const pop = (to: number) => Animated.spring(scale, { toValue: to, friction: 7, tension: 100, useNativeDriver: true }).start();
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => pop(0.97)}
      onPressOut={() => pop(1)}
      disabled={busy || disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled || busy, busy }}
    >
      <Animated.View style={[st.big, disabled && !busy && st.bigOff, { transform: [{ scale }] }]}>
        {busy ? <ActivityIndicator color="#fff" /> : (
          <View style={st.bigRow}>
            <Text style={st.bigTxt}>{label}</Text>
            <Ionicons name={icon as never} size={19} color="#fff" />
          </View>
        )}
      </Animated.View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  page: { flex: 1, backgroundColor: app.canvas },
  dots: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.5 },
  kav: { flex: 1 },
  scroller: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: app.sp5, paddingVertical: app.sp6 },

  brandRow: { flexDirection: 'row', alignItems: 'center', gap: app.sp2, marginBottom: app.sp6 },
  brandMark: { width: 40, height: 40, borderRadius: 12, backgroundColor: app.coral, alignItems: 'center', justifyContent: 'center', ...app.card },
  brandMarkTxt: { color: '#fff', fontWeight: '800', fontSize: 12, fontFamily: app.bold, letterSpacing: 0.5 },
  brandLogo: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: app.hair },
  brandName: { fontSize: 15, fontWeight: '800', color: app.ink2, fontFamily: app.bold, letterSpacing: 0.6 },

  head: { marginBottom: app.sp6 },
  title: { fontSize: 40, fontFamily: app.serif, color: app.ink, letterSpacing: -1, lineHeight: 44 },
  brushTrack: { height: 10, marginTop: -2, marginBottom: app.sp2 },
  brush: { height: 6, borderRadius: 3, backgroundColor: app.coral, opacity: 0.85 },
  subtitle: { fontSize: 14.5, color: app.ink3, fontFamily: app.med, lineHeight: 21 },

  sheet: {
    backgroundColor: app.surface, borderRadius: app.rXl, borderWidth: 1, borderColor: app.hair,
    padding: app.sp5, paddingBottom: app.sp6, ...app.float,
  },

  label: { fontSize: 12.5, fontWeight: '700', color: app.ink2, fontFamily: app.semi, marginBottom: 7, letterSpacing: 0.2 },
  field: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp2,
    height: 54, borderRadius: 15, paddingHorizontal: app.sp4,
    borderWidth: 1.5, borderColor: app.hair, backgroundColor: app.surfaceSunken,
  },
  fieldOn: { borderColor: app.coral, backgroundColor: '#fff' },
  input: { flex: 1, fontSize: 15.5, color: app.ink, fontFamily: app.semi },

  userChip: {
    flexDirection: 'row', alignItems: 'center', gap: app.sp3,
    backgroundColor: app.surfaceSunken, borderRadius: 16, borderWidth: 1, borderColor: app.hair,
    padding: app.sp3, marginBottom: app.sp4,
  },
  userAvatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: app.coralTint, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  userAvatarImg: { width: 42, height: 42 },
  userLetter: { fontSize: 18, fontWeight: '800', color: app.coralDeep, fontFamily: app.bold },
  userName: { fontSize: 14.5, fontWeight: '800', color: app.ink, fontFamily: app.bold },
  userHandle: { fontSize: 12, color: app.ink3, fontFamily: app.med, marginTop: 1 },
  notYou: { fontSize: 12.5, fontWeight: '800', color: app.coral, fontFamily: app.bold },

  tabs: { flexDirection: 'row', gap: 5, padding: 5, backgroundColor: app.surfaceSunken, borderRadius: 14, marginBottom: app.sp4 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 9, borderRadius: 10 },
  tabOn: { backgroundColor: '#fff', ...app.card },
  tabTxt: { fontSize: 13, fontWeight: '700', color: app.ink4, fontFamily: app.bold },
  tabTxtOn: { color: app.ink },

  otpDesc: { fontSize: 13.5, color: app.ink3, fontFamily: app.med, lineHeight: 20, marginBottom: app.sp4 },
  otpDescSent: { fontSize: 13.5, color: app.green, fontWeight: '700', fontFamily: app.bold, marginBottom: app.sp3 },
  otpWrap: { flexDirection: 'row', gap: app.sp2, position: 'relative', marginBottom: app.sp2 },
  otpCell: {
    flex: 1, aspectRatio: 0.85, borderRadius: 14, borderWidth: 1.5, borderColor: app.hair,
    backgroundColor: app.surfaceSunken, alignItems: 'center', justifyContent: 'center',
  },
  otpFilled: { borderColor: app.coral, backgroundColor: app.coralTint },
  otpActive: { borderColor: app.coral, backgroundColor: '#fff' },
  otpDigit: { fontSize: 24, fontFamily: app.serif, color: app.ink4 },
  otpHidden: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  resendRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: app.sp2, marginTop: app.sp1 },
  countdown: { fontSize: 12, color: app.ink4, fontFamily: app.semi },
  resend: { fontSize: 13, fontWeight: '800', color: app.coral, fontFamily: app.bold },
  resendOff: { color: app.ink4 },

  alert: { flexDirection: 'row', alignItems: 'flex-start', gap: app.sp2, backgroundColor: app.redTint, borderRadius: 12, padding: app.sp3, marginTop: app.sp3 },
  alertTxt: { flex: 1, fontSize: 13, lineHeight: 18, color: app.red, fontFamily: app.semi },

  big: {
    height: 56, borderRadius: 17, backgroundColor: app.coral, alignItems: 'center', justifyContent: 'center',
    marginTop: app.sp5, shadowColor: app.coral, shadowOpacity: 0.35, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 7,
  },
  bigOff: { opacity: 0.5 },
  bigRow: { flexDirection: 'row', alignItems: 'center', gap: app.sp2 },
  bigTxt: { color: '#fff', fontSize: 16, fontWeight: '800', fontFamily: app.bold, letterSpacing: 0.4 },

  trust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, marginTop: app.sp5 },
  trustTxt: { fontSize: 11.5, color: app.ink4, fontFamily: app.med },
});
