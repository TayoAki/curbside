import { router, useLocalSearchParams } from 'expo-router';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthForm } from '@/components/AuthForm';
import { C, SERIF } from '@/components/theme';
import { Icon } from '@/components/ui';

const POINTS = [
  'A week of listing posts, carousels and Reels from one address',
  'Lead pages and a link-in-bio that turn followers into leads',
  'Post to Instagram and auto-DM people who comment',
  'An AI strategist that learns what works for your audience',
];

/** Sign up / sign in. Required on the web; optional on phones (the app works on-device until you sign in). */
export default function Welcome() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const done = () => router.replace('/');

  const form = (
    <View style={[st.formCol, wide && { maxWidth: 420 }]}>
      {!wide ? <Text style={st.logo}>Curbside</Text> : null}
      <Text style={st.title}>{mode === 'in' ? 'Welcome back' : 'Your listings, marketed for you'}</Text>
      <Text style={st.lead}>Free for agents. No credit card.</Text>
      <AuthForm initialMode={mode === 'in' ? 'in' : 'up'} onDone={done} />
      {Platform.OS !== 'web' ? (
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))} style={{ alignSelf: 'center', padding: 10 }} accessibilityRole="button">
          <Text style={st.skip}>Not now</Text>
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {wide ? (
          <View style={st.split}>
            <View style={st.hero}>
              <Image source={require('@/assets/sample/home-1.jpg')} style={st.heroImg} resizeMode="cover" />
              <View style={st.heroShade} />
              <View style={st.heroBody}>
                <Text style={st.heroLogo}>Curbside</Text>
                <View style={{ gap: 14 }}>
                  <Text style={st.heroTitle}>Done-for-you marketing for real estate agents</Text>
                  {POINTS.map((p) => (
                    <View key={p} style={st.point}>
                      <Icon name="checkmark" color="#fff" size={14} />
                      <Text style={st.pointText}>{p}</Text>
                    </View>
                  ))}
                </View>
                <Text style={st.heroFine}>Sample photo. AI-edited images are always labeled.</Text>
              </View>
            </View>
            <ScrollView contentContainerStyle={st.formWrap} keyboardShouldPersistTaps="handled">{form}</ScrollView>
          </View>
        ) : (
          <ScrollView contentContainerStyle={st.mobile} keyboardShouldPersistTaps="handled">
            {form}
            <View style={{ gap: 10, marginTop: 8 }}>
              {POINTS.map((p) => (
                <View key={p} style={st.point}>
                  <Icon name="checkmark" color={C.accent} size={14} />
                  <Text style={[st.pointText, { color: C.ink2 }]}>{p}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  split: { flex: 1, flexDirection: 'row' },
  hero: { flex: 1.1, overflow: 'hidden', backgroundColor: C.accent },
  heroImg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  heroShade: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(15,32,24,0.55)' },
  heroBody: { flex: 1, padding: 48, justifyContent: 'space-between' },
  heroLogo: { fontFamily: SERIF, fontSize: 28, color: '#fff' },
  heroTitle: { fontFamily: SERIF, fontSize: 40, lineHeight: 48, color: '#fff', maxWidth: 520, marginBottom: 8 },
  heroFine: { color: 'rgba(255,255,255,0.7)', fontSize: 12 },
  point: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  pointText: { color: '#fff', fontSize: 16, flexShrink: 1 },
  formWrap: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
  formCol: { width: '100%', gap: 10 },
  mobile: { padding: 24, paddingTop: 32, gap: 10 },
  logo: { fontFamily: SERIF, fontSize: 24, color: C.accent, marginBottom: 12 },
  title: { fontFamily: SERIF, fontSize: 32, lineHeight: 38, color: C.ink },
  lead: { fontSize: 15, color: C.ink2, marginBottom: 10 },
  skip: { color: C.ink2, fontSize: 15, fontWeight: '600' },
});
