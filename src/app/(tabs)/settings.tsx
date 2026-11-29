import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, Image, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, SERIF } from '@/components/theme';
import { Icon, Row, Section } from '@/components/ui';
import { imageSource } from '@/lib/files';
import { aiEnabled } from '@/lib/ai';
import { apiEnabled, useAuth } from '@/lib/api';
import { SUPPORT_EMAIL } from '@/lib/legal';
import { useStore } from '@/lib/store';

export default function Settings() {
  const { data, setBrand, resetAll, setAiConsent } = useStore();
  const { user } = useAuth();
  const b = data.brand;
  const hs = imageSource(b.headshot);

  const wipe = () =>
    Alert.alert('Delete all data?', 'This removes your brand kit, listings, photos and posts from this device. This can’t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete everything',
        style: 'destructive',
        onPress: async () => {
          await resetAll();
          router.replace('/onboarding');
        },
      },
    ]);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={st.body}>
        <Text style={st.title}>Settings</Text>

        <Pressable onPress={() => router.push('/brand')} style={st.profile} accessibilityRole="button" accessibilityLabel="Edit brand kit">
          <View style={[st.avatar, { backgroundColor: b.color }]}>
            {hs ? <Image source={hs} style={st.avatar} /> : <Text style={st.initials}>{(b.name || '?').slice(0, 1).toUpperCase()}</Text>}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={st.name}>{b.name || 'Your name'}</Text>
            <Text style={st.sub}>{b.brokerage || 'Add your brokerage'}</Text>
          </View>
          <View style={[st.swatch, { backgroundColor: b.color }]} />
          <Icon name="chevron.right" color={C.ink3} size={13} />
        </Pressable>

        {apiEnabled ? (
          <Section title="Account">
            <View style={st.group}>
              <Row icon="person.crop.circle" title={user ? user.email : 'Sign in or create account'} value={user ? 'Manage' : 'For lead pages'} onPress={() => router.push('/account')} last />
            </View>
          </Section>
        ) : null}

        <Section title="Your voice and results">
          <View style={st.group}>
            <Row icon="sparkles" title="Brand Brain" value={data.brand.brain?.summary || data.brand.brain?.voice?.length ? 'Set up' : 'Teach it your voice'} onPress={() => router.push('/brain')} last={!apiEnabled} />
            {apiEnabled ? <Row icon="paperplane.fill" title="Posting & auto-DMs" onPress={() => router.push('/social')} /> : null}
            {apiEnabled ? <Row icon="chart.bar" title="Instagram insights" onPress={() => router.push('/insights')} last /> : null}
          </View>
        </Section>

        <Section title="Posting">
          <View style={st.group}>
            <View style={[st.toggle, st.line]}>
              <View style={{ flex: 1 }}>
                <Text style={st.tTitle}>Add “Listed by” line</Text>
                <Text style={st.tSub}>Name, brokerage and license on every caption.</Text>
              </View>
              <Switch value={b.brokerageLine} onValueChange={(v) => setBrand({ brokerageLine: v })} trackColor={{ true: C.accent }} />
            </View>
            <View style={st.toggle}>
              <View style={{ flex: 1 }}>
                <Text style={st.tTitle}>Label enhanced photos</Text>
                <Text style={st.tSub}>Small “Enhanced: light & color” tag and caption note.</Text>
              </View>
              <Switch value={b.enhanceLabel} onValueChange={(v) => setBrand({ enhanceLabel: v })} trackColor={{ true: C.accent }} />
            </View>
          </View>
        </Section>

        {aiEnabled ? (
          <Section title="AI (OpenAI)">
            <View style={st.group}>
              <View style={st.toggle}>
                <View style={{ flex: 1 }}>
                  <Text style={st.tTitle}>Allow AI features</Text>
                  <Text style={st.tSub}>Sends the photos and listing details you choose to OpenAI, only when you tap an AI action.</Text>
                </View>
                <Switch value={!!data.aiConsent} onValueChange={setAiConsent} trackColor={{ true: C.accent }} />
              </View>
            </View>
          </Section>
        ) : null}

        <Section title="Support">
          <View style={st.group}>
            <Row icon="envelope" title="Contact support" value={SUPPORT_EMAIL} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=Curbside%20support`)} />
            <Row icon="hand.raised" title="Privacy Policy" onPress={() => router.push('/legal/privacy')} />
            <Row icon="doc.text" title="Terms of Use" onPress={() => router.push('/legal/terms')} last />
          </View>
        </Section>

        <Section title="Data">
          <View style={st.group}>
            <Row icon="trash" title="Delete all data" danger onPress={wipe} last />
          </View>
          <Text style={st.fine}>Your listings, photos and posts are stored only on this device. {user ? 'Your lead pages and leads are stored in your account; delete them from Account.' : ''}</Text>
        </Section>

        <Text style={st.version}>Curbside {Constants.expoConfig?.version ?? '1.0.0'}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 24, paddingBottom: 40 },
  title: { fontFamily: SERIF, fontSize: 36, color: C.ink, letterSpacing: -0.6, paddingTop: 8 },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 20, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  avatar: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initials: { color: '#fff', fontWeight: '700', fontSize: 22 },
  name: { fontSize: 17, fontWeight: '700', color: C.ink },
  sub: { fontSize: 14, color: C.ink2 },
  swatch: { width: 18, height: 18, borderRadius: 9 },
  group: { backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  tTitle: { fontSize: 16, color: C.ink, fontWeight: '500' },
  tSub: { fontSize: 13, color: C.ink2, marginTop: 2 },
  fine: { fontSize: 13, color: C.ink3, lineHeight: 18 },
  version: { textAlign: 'center', color: C.ink3, fontSize: 12 },
});
