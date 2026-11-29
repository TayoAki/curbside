import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { C } from '@/components/theme';
import { Button, Field } from '@/components/ui';
import { useAuth } from '@/lib/api';

/** Email + password sign up / sign in (Better Auth on the Curbside server). */
export function AuthForm({ initialMode = 'up', defaultName = '', defaultEmail = '', onDone }: { initialMode?: 'up' | 'in'; defaultName?: string; defaultEmail?: string; onDone?: () => void }) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<'up' | 'in'>(initialMode);
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const go = async () => {
    setErr('');
    if (mode === 'up' && !name.trim()) return setErr('Add your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErr('Enter a valid email.');
    if (password.length < 8) return setErr('Use at least 8 characters for your password.');
    setBusy(true);
    try {
      if (mode === 'up') await signUp(name, email, password);
      else await signIn(email, password);
      onDone?.();
    } catch (e: any) {
      const m = String(e.message || '');
      setErr(/exist/i.test(m) ? 'An account with that email already exists. Sign in instead.' : /invalid|incorrect/i.test(m) ? 'Wrong email or password.' : /too many/i.test(m) ? 'Too many tries. Wait a minute and try again.' : m);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 14 }}>
      <View style={st.switch} accessibilityRole="tablist">
        {(['up', 'in'] as const).map((m) => (
          <Pressable key={m} onPress={() => { setErr(''); setMode(m); }} style={[st.seg, mode === m && st.segOn]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
            <Text style={[st.segText, mode === m && st.segTextOn]}>{m === 'up' ? 'Create account' : 'Sign in'}</Text>
          </Pressable>
        ))}
      </View>
      {mode === 'up' ? <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" placeholder="Jamie Rivera" /> : null}
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" placeholder="you@brokerage.com" />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
        textContentType={mode === 'up' ? 'newPassword' : 'password'}
        hint={mode === 'up' ? 'At least 8 characters' : undefined}
        onSubmitEditing={go}
      />
      {err ? <Text style={st.err} accessibilityLiveRegion="polite">{err}</Text> : null}
      <Button title={mode === 'up' ? 'Create free account' : 'Sign in'} onPress={go} loading={busy} />
      <Text style={st.fine}>
        Your brand kit, listings, posts, designs and reels are saved to your account, so they’re on every device you sign in on. By continuing you agree to the{' '}
        <Text style={st.inline} onPress={() => router.push('/legal/terms')}>Terms</Text> and <Text style={st.inline} onPress={() => router.push('/legal/privacy')}>Privacy Policy</Text>.
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  switch: { flexDirection: 'row', backgroundColor: C.fill, borderRadius: 12, padding: 4 },
  seg: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segOn: { backgroundColor: C.card, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 4, shadowOffset: { width: 0, height: 1 } },
  segText: { fontWeight: '600', color: C.ink2, fontSize: 14 },
  segTextOn: { color: C.ink },
  err: { color: C.danger, fontSize: 14 },
  fine: { fontSize: 12, color: C.ink3, lineHeight: 17 },
  inline: { textDecorationLine: 'underline', color: C.ink2 },
});
