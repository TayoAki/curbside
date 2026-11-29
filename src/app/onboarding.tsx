import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

import { apiEnabled } from '@/lib/api';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BRAND_COLORS, C, SERIF } from '@/components/theme';
import { Button, Field, H1, Icon, tap } from '@/components/ui';
import { persistPhoto } from '@/lib/files';
import { DEFAULT_BRAND, useStore } from '@/lib/store';
import type { Brand } from '@/lib/types';

const STEPS = 5;

export default function Onboarding() {
  const { finishOnboarding, data } = useStore();
  const [step, setStep] = useState(0);
  const [b, setB] = useState<Brand>({ ...DEFAULT_BRAND, ...data.brand });
  const set = (p: Partial<Brand>) => setB((x) => ({ ...x, ...p }));

  const next = () => (step < STEPS - 1 ? setStep(step + 1) : done());
  const done = () => {
    finishOnboarding(b);
    router.replace('/');
  };

  const pickHeadshot = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    if (!r.canceled && r.assets[0]) set({ headshot: persistPhoto(r.assets[0].uri) });
  };

  const canContinue = step !== 1 || b.name.trim().length > 1;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView style={{ flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center' }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {step > 0 ? (
          <View style={st.top}>
            <Pressable accessibilityLabel="Back" hitSlop={12} onPress={() => setStep(step - 1)}>
              <Icon name="chevron.left" size={20} />
            </Pressable>
            <View style={st.track}>
              <View style={[st.progress, { width: `${(step / (STEPS - 1)) * 100}%` }]} />
            </View>
            <View style={{ width: 20 }} />
          </View>
        ) : null}

        <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
          {step === 0 && (
            <View style={{ gap: 28, paddingTop: 40 }}>
              <View style={st.logo}>
                <Icon name="house.fill" color="#fff" size={26} />
              </View>
              <Text style={st.hero}>One listing in.{'\n'}A week of posts out.</Text>
              <Text style={st.lede}>Curbside turns your listing photos into polished, on-brand posts and captions, then lines them up so you post consistently.</Text>
              <View style={{ gap: 18 }}>
                {[
                  ['wand.and.stars', 'Enhance photos honestly', 'Light and color only, with a disclosure label built in.'],
                  ['square.grid.2x2', 'A full launch kit in one tap', 'Just Listed, photo tour, spotlights, open house and more.'],
                  ['checkmark.circle.fill', 'Captions that pass a fair-housing check', 'Flags risky phrases before you post.'],
                ].map(([icon, t, d]) => (
                  <View key={t} style={st.benefit}>
                    <View style={st.benefitIcon}>
                      <Icon name={icon as any} color={C.accent} size={18} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={st.benefitTitle}>{t}</Text>
                      <Text style={st.benefitText}>{d}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {step === 1 && (
            <View style={st.stepWrap}>
              <H1>What name goes on your posts?</H1>
              <Text style={st.lede}>This appears on every graphic and caption. You can change it later in Brand kit.</Text>
              <Field label="Your name" value={b.name} onChangeText={(name) => set({ name })} placeholder="Jordan Ellis" autoFocus autoComplete="name" textContentType="name" returnKeyType="next" />
              <Field label="Brokerage" value={b.brokerage} onChangeText={(brokerage) => set({ brokerage })} placeholder="Blue Ridge Realty" textContentType="organizationName" />
              <Field label="Your market (city)" value={b.market ?? ''} onChangeText={(market) => set({ market })} placeholder="Asheville" textContentType="addressCity" hint="Local templates use it: “This weekend in Asheville”." />
            </View>
          )}

          {step === 2 && (
            <View style={st.stepWrap}>
              <H1>How do buyers reach you?</H1>
              <Text style={st.lede}>Optional. Shown on your graphics so a post can turn into a call.</Text>
              <Field label="Phone" value={b.phone} onChangeText={(phone) => set({ phone })} placeholder="(828) 555-0142" keyboardType="phone-pad" textContentType="telephoneNumber" />
              <Field label="Email" value={b.email} onChangeText={(email) => set({ email })} placeholder="jordan@blueridgerealty.com" keyboardType="email-address" autoCapitalize="none" textContentType="emailAddress" />
              <Field label="License number" value={b.license} onChangeText={(license) => set({ license })} placeholder="Optional" hint="Many state ad rules want your name, brokerage and license on listing ads. We add them to captions for you." />
            </View>
          )}

          {step === 3 && (
            <View style={st.stepWrap}>
              <H1>Pick your brand color</H1>
              <Text style={st.lede}>Used for banners and labels on your posts.</Text>
              <View style={st.swatches}>
                {BRAND_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    accessibilityLabel={`Color ${c}`}
                    onPress={() => {
                      tap();
                      set({ color: c });
                    }}
                    style={[st.swatch, { backgroundColor: c }, b.color === c && st.swatchOn]}>
                    {b.color === c ? <Icon name="checkmark" color="#fff" size={18} /> : null}
                  </Pressable>
                ))}
              </View>
              <View style={st.preview}>
                <Image source={require('@/assets/sample/home-1.jpg')} style={{ width: '100%', height: 180 }} />
                <View style={[st.previewBar, { backgroundColor: b.color }]}>
                  <Text style={st.previewName}>{b.name || 'Your name'}</Text>
                  <Text style={st.previewSub}>{b.brokerage || 'Brokerage'}</Text>
                </View>
              </View>
            </View>
          )}

          {step === 4 && (
            <View style={[st.stepWrap, { alignItems: 'center' }]}>
              <H1 style={{ textAlign: 'center' }}>Add a headshot</H1>
              <Text style={[st.lede, { textAlign: 'center' }]}>Posts with a face get remembered. It’s optional and stays on this device.</Text>
              <Pressable onPress={pickHeadshot} style={st.avatar} accessibilityLabel="Choose headshot">
                {b.headshot ? <Image source={{ uri: b.headshot }} style={st.avatarImg} /> : <Icon name="person.crop.circle" color={C.ink3} size={64} weight="regular" />}
              </Pressable>
              <Button title={b.headshot ? 'Choose a different photo' : 'Upload photo'} kind="secondary" onPress={pickHeadshot} small />
            </View>
          )}
        </ScrollView>

        <View style={st.footer}>
          <Button title={step === 0 ? 'Get started' : step === STEPS - 1 ? 'Finish setup' : 'Continue'} onPress={next} disabled={!canContinue} />
          {step >= 2 ? (
            <Pressable onPress={next} style={{ alignSelf: 'center', padding: 8 }} accessibilityRole="button">
              <Text style={{ color: C.ink2, fontWeight: '600' }}>Skip</Text>
            </Pressable>
          ) : step === 0 && Platform.OS !== 'web' && apiEnabled ? (
            <Pressable onPress={() => router.push('/welcome?mode=in')} style={{ alignSelf: 'center', padding: 8 }} accessibilityRole="button">
              <Text style={st.fine}>
                Already have an account? <Text style={{ color: C.accent, fontWeight: '700' }}>Sign in</Text>
              </Text>
            </Pressable>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 8, height: 44 },
  track: { flex: 1, height: 4, borderRadius: 2, backgroundColor: C.line, overflow: 'hidden' },
  progress: { height: 4, backgroundColor: C.ink, borderRadius: 2 },
  body: { padding: 24, paddingBottom: 40, flexGrow: 1 },
  stepWrap: { gap: 18, paddingTop: 16 },
  logo: { width: 56, height: 56, borderRadius: 16, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  hero: { fontFamily: SERIF, fontSize: 36, lineHeight: 42, color: C.ink, letterSpacing: -0.8 },
  lede: { fontSize: 16, lineHeight: 23, color: C.ink2 },
  benefit: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  benefitIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  benefitTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  benefitText: { fontSize: 14, color: C.ink2, lineHeight: 20 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  swatch: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 3, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
  preview: { borderRadius: 18, overflow: 'hidden', backgroundColor: C.card, marginTop: 6 },
  previewBar: { padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  previewName: { color: '#fff', fontWeight: '700', fontSize: 15 },
  previewSub: { color: 'rgba(255,255,255,0.85)', fontSize: 13 },
  avatar: { width: 160, height: 160, borderRadius: 80, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', marginVertical: 12 },
  avatarImg: { width: 160, height: 160 },
  footer: { paddingHorizontal: 24, paddingBottom: 12, gap: 8 },
  fine: { textAlign: 'center', fontSize: 13, color: C.ink3, paddingVertical: 8 },
});
