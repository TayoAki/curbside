import * as ImagePicker from 'expo-image-picker';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BRAND_COLORS, C } from '@/components/theme';
import { Button, Field, Icon, Section, tap } from '@/components/ui';
import { imageSource, persistPhoto } from '@/lib/files';
import { useStore } from '@/lib/store';

export default function BrandKit() {
  const { data, setBrand } = useStore();
  const b = data.brand;
  const hs = imageSource(b.headshot);

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.85 });
    if (!r.canceled && r.assets[0]) setBrand({ headshot: persistPhoto(r.assets[0].uri) });
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', gap: 10 }}>
          <Pressable onPress={pick} style={[st.avatar, { backgroundColor: b.color }]} accessibilityLabel="Change headshot">
            {hs ? <Image source={hs} style={st.avatar} /> : <Icon name="person.crop.circle" color="#fff" size={44} weight="regular" />}
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small kind="secondary" title={hs ? 'Change headshot' : 'Add headshot'} onPress={pick} />
            {hs ? <Button small kind="danger" title="Remove" onPress={() => setBrand({ headshot: undefined })} /> : null}
          </View>
        </View>

        <Section title="On your posts">
          <Field label="Name" value={b.name} onChangeText={(name) => setBrand({ name })} placeholder="Jordan Ellis" />
          <Field label="Your market (city)" value={b.market ?? ''} onChangeText={(market) => setBrand({ market })} placeholder="Asheville" hint="Used by local templates like “This weekend in…”" />
          <Field label="Brokerage" value={b.brokerage} onChangeText={(brokerage) => setBrand({ brokerage })} placeholder="Blue Ridge Realty" />
          <Field label="Phone" value={b.phone} onChangeText={(phone) => setBrand({ phone })} placeholder="(828) 555-0142" keyboardType="phone-pad" />
          <Field label="Email" value={b.email} onChangeText={(email) => setBrand({ email })} placeholder="you@brokerage.com" keyboardType="email-address" autoCapitalize="none" />
          <Field label="License number" value={b.license} onChangeText={(license) => setBrand({ license })} placeholder="Optional" />
        </Section>

        <Section title="Brand color">
          <View style={st.swatches}>
            {BRAND_COLORS.map((c) => (
              <Pressable key={c} onPress={() => { tap(); setBrand({ color: c }); }} style={[st.swatch, { backgroundColor: c }, b.color === c && st.on]} accessibilityLabel={`Color ${c}`}>
                {b.color === c ? <Icon name="checkmark" color="#fff" size={16} /> : null}
              </Pressable>
            ))}
          </View>
          <Field label="Custom hex" value={b.color} onChangeText={(v) => /^#[0-9a-f]{6}$/i.test(v) && setBrand({ color: v })} placeholder="#1F4D3A" autoCapitalize="characters" maxLength={7} hint="Paste your brokerage color, e.g. #0F2A44" />
        </Section>
        <Text style={st.fine}>Changes apply to every post, including ones already planned.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 24, paddingBottom: 60 },
  avatar: { width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  on: { borderWidth: 3, borderColor: '#fff', shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 5, shadowOffset: { width: 0, height: 2 } },
  fine: { fontSize: 13, color: C.ink3, textAlign: 'center' },
});
