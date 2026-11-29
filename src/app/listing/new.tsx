import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { C } from '@/components/theme';
import { Button, Chip, Field, Icon, s as ui, Section, tap } from '@/components/ui';
import { imageSource, persistPhoto, removePhoto } from '@/lib/files';
import { today, uid } from '@/lib/format';
import { launchKit } from '@/lib/kit';
import { useStore } from '@/lib/store';
import { Listing, ListingStatus, STATUS_LABEL } from '@/lib/types';

const SUGGESTED = ['Updated kitchen', 'Hardwood floors', 'Big backyard', 'Natural light', 'Primary suite', 'Two-car garage', 'Walk-in closet', 'Open floor plan', 'Mountain views', 'Fireplace'];

export default function EditListing() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, saveListing, addPosts } = useStore();
  const existing = data.listings.find((l) => l.id === id);
  const [l, setL] = useState<Listing>(
    existing ?? { id: uid(), address: '', city: '', price: 0, beds: 0, baths: 0, sqft: 0, highlights: [], notes: '', photos: [], status: 'active', createdAt: today() },
  );
  const [hl, setHl] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Listing>) => setL((x) => ({ ...x, ...p }));
  const numIn = (v: string) => Number(v.replace(/[^0-9.]/g, '')) || 0;

  const addPhotos = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 20, orderedSelection: true, quality: 0.9 });
    if (r.canceled) return;
    set({ photos: [...l.photos, ...r.assets.map((a) => persistPhoto(a.uri))].slice(0, 20) });
  };

  const removeAt = (i: number) => {
    tap();
    const p = [...l.photos];
    const [gone] = p.splice(i, 1);
    if (!existing?.photos.includes(gone)) removePhoto(gone);
    set({ photos: p });
  };

  const makeCover = (i: number) => {
    tap();
    const p = [...l.photos];
    const [x] = p.splice(i, 1);
    set({ photos: [x, ...p] });
  };

  const addHighlight = (h: string) => {
    const v = h.trim();
    if (!v || l.highlights.includes(v) || l.highlights.length >= 6) return;
    set({ highlights: [...l.highlights, v] });
    setHl('');
  };

  const valid = l.address.trim().length > 2 && l.photos.length > 0;

  const save = () => {
    if (!valid) {
      Alert.alert('Almost there', 'Add at least one photo and the street address.');
      return;
    }
    setBusy(true);
    saveListing(l);
    if (!existing) {
      addPosts(launchKit(l, data.brand));
      router.replace(`/listing/${l.id}?fresh=1`);
    } else router.back();
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: existing ? 'Edit listing' : 'New listing',
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={10} accessibilityRole="button">
              <Text style={{ fontSize: 16, color: C.ink2 }}>Cancel</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <Section title={`Photos · ${l.photos.length}`} action={l.photos.length > 1 ? <Text style={ui.hint}>Tap a photo to make it the cover</Text> : undefined}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            <Pressable onPress={addPhotos} style={st.addPhoto} accessibilityRole="button" accessibilityLabel="Add photos">
              <Icon name="photo.on.rectangle" color={C.ink2} size={24} weight="regular" />
              <Text style={st.addPhotoText}>Add photos</Text>
            </Pressable>
            {l.photos.map((p, i) => {
              const src = imageSource(p);
              return (
                <Pressable key={p + i} onPress={() => makeCover(i)} style={st.thumbWrap} accessibilityLabel={i === 0 ? 'Cover photo' : `Photo ${i + 1}`}>
                  {src ? <Image source={src} style={st.thumb} /> : null}
                  {i === 0 ? (
                    <View style={st.cover}>
                      <Text style={st.coverText}>COVER</Text>
                    </View>
                  ) : null}
                  <Pressable onPress={() => removeAt(i)} hitSlop={8} style={st.remove} accessibilityLabel="Remove photo">
                    <Icon name="xmark" color="#fff" size={11} weight="bold" />
                  </Pressable>
                </Pressable>
              );
            })}
          </ScrollView>
          {l.photos.length === 0 ? <Text style={ui.hint}>Add your MLS photos. Exterior first works best; the first photo becomes the cover.</Text> : null}
        </Section>

        <Section title="The basics">
          <Field label="Street address" value={l.address} onChangeText={(address) => set({ address })} placeholder="1428 Linden Ave" textContentType="streetAddressLine1" />
          <Field label="City" value={l.city} onChangeText={(city) => set({ city })} placeholder="Asheville" textContentType="addressCity" />
          <Field label="List price" value={l.price ? l.price.toLocaleString('en-US') : ''} onChangeText={(v) => set({ price: numIn(v) })} placeholder="685,000" keyboardType="number-pad" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="Beds" value={l.beds ? String(l.beds) : ''} onChangeText={(v) => set({ beds: numIn(v) })} placeholder="4" keyboardType="number-pad" />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Baths" value={l.baths ? String(l.baths) : ''} onChangeText={(v) => set({ baths: numIn(v) })} placeholder="2.5" keyboardType="decimal-pad" />
            </View>
            <View style={{ flex: 1.3 }}>
              <Field label="Sq ft" value={l.sqft ? l.sqft.toLocaleString('en-US') : ''} onChangeText={(v) => set({ sqft: numIn(v) })} placeholder="2,340" keyboardType="number-pad" />
            </View>
          </View>
        </Section>

        <Section title="Status">
          <View style={st.wrap}>
            {(['coming_soon', 'active', 'pending', 'sold'] as ListingStatus[]).map((x) => (
              <Chip key={x} label={STATUS_LABEL[x]} selected={l.status === x} onPress={() => set({ status: x })} />
            ))}
          </View>
        </Section>

        <Section title="What makes it special">
          <Text style={ui.hint}>Up to 6. These drive your captions and spotlight posts.</Text>
          {l.highlights.length > 0 && (
            <View style={st.wrap}>
              {l.highlights.map((h) => (
                <Pressable key={h} onPress={() => set({ highlights: l.highlights.filter((x) => x !== h) })} style={st.hlOn} accessibilityLabel={`Remove ${h}`}>
                  <Text style={st.hlOnText}>{h}</Text>
                  <Icon name="xmark" color="#fff" size={10} weight="bold" />
                </Pressable>
              ))}
            </View>
          )}
          <TextInput value={hl} onChangeText={setHl} onSubmitEditing={() => addHighlight(hl)} placeholder="e.g. Chef’s kitchen with a 10-ft island" placeholderTextColor={C.ink3} style={ui.input} returnKeyType="done" blurOnSubmit={false} />
          <View style={st.wrap}>
            {SUGGESTED.filter((x) => !l.highlights.includes(x)).slice(0, 8).map((x) => (
              <Chip key={x} label={`+ ${x}`} onPress={() => addHighlight(x)} />
            ))}
          </View>
        </Section>

        <Section title="Open house (optional)">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Field label="Date" value={l.openHouse?.date ?? ''} onChangeText={(date) => set({ openHouse: date ? { date, time: l.openHouse?.time ?? '' } : undefined })} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" maxLength={10} />
            </View>
            <View style={{ flex: 1 }}>
              <Field label="Time" value={l.openHouse?.time ?? ''} onChangeText={(time) => set({ openHouse: { date: l.openHouse?.date ?? '', time } })} placeholder="1–3 PM" />
            </View>
          </View>
        </Section>

        <Button title={existing ? 'Save changes' : 'Create launch kit'} icon={existing ? undefined : 'sparkles'} onPress={save} loading={busy} disabled={!valid} />
        {!existing ? <Text style={[ui.hint, { textAlign: 'center' }]}>We’ll draft 5–7 posts across the next week. You can edit everything.</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 26, paddingBottom: 60 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  addPhoto: { width: 104, height: 130, borderRadius: 14, borderWidth: 1.5, borderColor: C.line, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: C.card },
  addPhotoText: { fontSize: 13, fontWeight: '600', color: C.ink2 },
  thumbWrap: { width: 104, height: 130, borderRadius: 14, overflow: 'hidden' },
  thumb: { width: 104, height: 130 },
  cover: { position: 'absolute', left: 6, bottom: 6, backgroundColor: C.ink, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 3 },
  coverText: { color: '#fff', fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  remove: { position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' },
  hlOn: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.accent, paddingHorizontal: 14, height: 36, borderRadius: 18 },
  hlOnText: { color: '#fff', fontWeight: '600', fontSize: 14 },
});
