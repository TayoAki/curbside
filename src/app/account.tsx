import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { Button, Field, Icon, Row, Section } from '@/components/ui';
import { api, API_BASE, handleFrom, Profile, useAuth } from '@/lib/api';
import { photoSource } from '@/lib/files';
import { photoDataUrl } from '@/lib/render';
import { useStore } from '@/lib/store';
import { useCloud } from '@/lib/sync';

export default function Account() {
  const { user, profile } = useAuth();
  if (!API_BASE) {
    return (
      <View style={st.center}>
        <Text style={st.lead}>Accounts are not set up in this build.</Text>
      </View>
    );
  }
  if (!user) return <SignIn />;
  if (!profile) return <ClaimLink />;
  return <Manage />;
}

function SignIn() {
  const { signIn, signUp } = useAuth();
  const { data } = useStore();
  const [mode, setMode] = useState<'up' | 'in'>('up');
  const [name, setName] = useState(data.brand.name);
  const [email, setEmail] = useState(data.brand.email);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const go = async () => {
    setErr('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErr('Enter a valid email.');
    if (password.length < 8) return setErr('Use at least 8 characters for your password.');
    if (mode === 'up' && !name.trim()) return setErr('Add your name.');
    setBusy(true);
    try {
      if (mode === 'up') await signUp(name, email, password);
      else await signIn(email, password);
    } catch (e: any) {
      setErr(/exist/i.test(e.message) ? 'An account with that email already exists. Sign in instead.' : /invalid/i.test(e.message) ? 'Wrong email or password.' : e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <Text style={st.title}>{mode === 'up' ? 'Turn followers into leads' : 'Welcome back'}</Text>
        <Text style={st.lead}>
          {mode === 'up'
            ? 'A free account gives you a link-in-bio page, done-for-you lead pages (buyer guide, home value, neighborhood quiz) and an inbox for every lead.'
            : 'Sign in to see your lead pages and leads.'}
        </Text>
        {mode === 'up' ? <Field label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" /> : null}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'up' ? 'new-password' : 'current-password'} textContentType={mode === 'up' ? 'newPassword' : 'password'} hint={mode === 'up' ? 'At least 8 characters' : undefined} onSubmitEditing={go} />
        {err ? <Text style={st.err}>{err}</Text> : null}
        <Button title={mode === 'up' ? 'Create free account' : 'Sign in'} onPress={go} loading={busy} />
        <Pressable onPress={() => { setErr(''); setMode(mode === 'up' ? 'in' : 'up'); }} accessibilityRole="button" style={{ alignSelf: 'center', padding: 8 }}>
          <Text style={st.link}>{mode === 'up' ? 'Already have an account? Sign in' : 'New here? Create an account'}</Text>
        </Pressable>
        <Text style={st.fine}>
          Your brand kit, listings, posts, designs and reels are saved to your account, along with your lead pages and leads. By continuing you agree to the{' '}
          <Text style={st.inline} onPress={() => router.push('/legal/terms')}>Terms</Text> and <Text style={st.inline} onPress={() => router.push('/legal/privacy')}>Privacy Policy</Text>.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Pushes the on-device brand kit to the public profile. */
export async function syncProfile(brand: ReturnType<typeof useStore>['data']['brand'], handle: string, extra: Partial<Profile> = {}) {
  let headshot: string | undefined;
  if (brand.headshot) headshot = (await photoDataUrl(photoSource(brand.headshot), 400, 80)) ?? undefined;
  const r = await api<{ profile: Profile }>('/api/profile', {
    method: 'PUT',
    body: { handle, name: brand.name, brokerage: brand.brokerage, phone: brand.phone, email: brand.email, license: brand.license, market: brand.market, color: brand.color, headshot, ...extra },
  });
  return r.profile;
}

function ClaimLink() {
  const { data } = useStore();
  const { setProfile, user, signOut } = useAuth();
  const cloud = useCloud();
  const [handle, setHandle] = useState(handleFrom(data.brand.name || user?.name || ''));
  const [check, setCheck] = useState<{ h: string; ok: boolean } | null>(null);
  const ok = check && check.h === handle ? check.ok : null;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const host = (API_BASE ?? '').replace(/^https?:\/\//, '');

  useEffect(() => {
    if (handle.length < 3) return;
    const t = setTimeout(() => api<{ available: boolean }>(`/api/handle/${encodeURIComponent(handle)}`).then((r) => setCheck({ h: handle, ok: r.available })).catch(() => {}), 350);
    return () => clearTimeout(t);
  }, [handle]);

  const save = async () => {
    setErr('');
    setBusy(true);
    try {
      setProfile(await syncProfile(data.brand, handle));
      router.back();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
      <Text style={st.title}>Pick your link</Text>
      <Text style={st.lead}>This is the one link you put in your Instagram, TikTok and email bios. Every lead page lives under it.</Text>
      <View style={st.handleBox}>
        <Text style={st.host}>{host}/</Text>
        <TextInput
          value={handle}
          onChangeText={(t) => setHandle(t.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 30))}
          autoCapitalize="none"
          autoCorrect={false}
          style={st.handleInput}
          accessibilityLabel="Link name"
        />
        {ok == null ? null : <Icon name={ok ? 'checkmark.circle.fill' : 'xmark'} color={ok ? C.accent : C.danger} size={18} />}
      </View>
      {ok === false ? <Text style={st.err}>That link is taken. Try adding your city or brokerage.</Text> : null}
      {err ? <Text style={st.err}>{err}</Text> : null}
      <Text style={st.fine}>Your public page shows the name, brokerage, license, phone, email, market and headshot from your brand kit. You can change them any time in Brand kit.</Text>
      <Button title="Claim my link" onPress={save} loading={busy} disabled={handle.length < 3 || ok === false} />
      <Text style={st.fine}>Signed in as {user?.email}.</Text>
      <Button small kind="ghost" title="Sign out" onPress={async () => { await cloud.flush().catch(() => {}); await signOut(); }} />
    </ScrollView>
  );
}

function Manage() {
  const { user, profile, signOut, deleteAccount, setProfile } = useAuth();
  const cloud = useCloud();
  const { data } = useStore();
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);

  const sync = async () => {
    try {
      setProfile(await syncProfile(data.brand, profile!.handle));
      Alert.alert('Updated', 'Your public page now matches your brand kit.');
    } catch (e: any) {
      Alert.alert('Couldn’t update', e.message);
    }
  };

  const del = async () => {
    setBusy(true);
    try {
      await deleteAccount(pw);
      router.back();
    } catch (e: any) {
      Alert.alert('Couldn’t delete', /password/i.test(e.message) ? 'That password is not right.' : e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
      <Text style={st.title}>Account</Text>
      <Section title="Signed in">
        <View style={st.group}>
          <Row icon="envelope" title={user!.email} />
          <Row icon="link" title="Your link" value={profile!.url.replace(/^https?:\/\//, '')} last />
        </View>
      </Section>
      <View style={st.group}>
        <Row icon="arrow.clockwise" title="Update public page from Brand kit" onPress={sync} />
        <Row icon="xmark" title="Sign out" onPress={async () => { await cloud.flush().catch(() => {}); await signOut(); if (router.canGoBack()) router.back(); }} last />
      </View>
      <Section title="Delete account">
        {!confirm ? (
          <View style={st.group}>
            <Row icon="trash" title="Delete account" danger onPress={() => setConfirm(true)} last />
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            <Text style={st.lead}>This permanently deletes your account, your public pages and every lead they collected. Listings and posts on this device are not affected.</Text>
            <Field label="Password" value={pw} onChangeText={setPw} secureTextEntry autoComplete="current-password" />
            <Button title="Delete my account" kind="danger" onPress={del} loading={busy} disabled={pw.length < 1} />
            <Button title="Cancel" kind="ghost" onPress={() => setConfirm(false)} />
          </View>
        )}
      </Section>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 16, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontFamily: SERIF, fontSize: 32, color: C.ink, letterSpacing: -0.5 },
  lead: { fontSize: 16, color: C.ink2, lineHeight: 23 },
  err: { color: C.danger, fontSize: 14 },
  link: { color: C.accent, fontWeight: '600', fontSize: 15 },
  fine: { fontSize: 13, color: C.ink3, lineHeight: 19 },
  inline: { color: C.accent, fontWeight: '600' },
  group: { backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  handleBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, gap: 4 },
  host: { color: C.ink3, fontSize: 15 },
  handleInput: { flex: 1, fontSize: 16, color: C.ink, paddingVertical: 14, fontWeight: '600' },
});
