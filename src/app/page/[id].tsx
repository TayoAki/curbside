import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Share, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { Button, Field, Icon, Section, tap } from '@/components/ui';
import { api, API_BASE, LeadPage, PageContent } from '@/lib/api';
import { instantiate } from '@/lib/design';
import { photoSource } from '@/lib/files';
import { KIND_NAME } from '@/lib/leads';
import { photoDataUrl } from '@/lib/render';
import { useStore } from '@/lib/store';
import { templateById } from '@/lib/templates';

/** The promo post template for each kind of lead page. */
const PROMO: Record<string, string> = {
  buyer_guide: 'lm-guide', valuation: 'lm-value', seller_guide: 'lm-checklist', quiz: 'lm-quiz', relocation: 'lm-quiz',
  alerts: 'story-lm', listing: 'story-jl', open_house: 'oh-native',
};

export default function PageEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, saveDesign } = useStore();
  const [page, setPage] = useState<LeadPage | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [c, setC] = useState<PageContent | null>(null);
  const [active, setActive] = useState(true);
  const [image, setImage] = useState<string | null | undefined>(undefined); // undefined = unchanged
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ pages: LeadPage[] }>('/api/pages')
      .then((r) => {
        const p = r.pages.find((x) => x.id === id);
        if (!p) return setErr('This page was deleted.');
        setPage(p);
        setTitle(p.title);
        setSubtitle(p.subtitle);
        setC(p.content);
        setActive(p.active);
      })
      .catch((e) => setErr(e.message));
  }, [id]);

  if (err) return <View style={st.center}><Text style={st.err}>{err}</Text></View>;
  if (!page || !c) return <View style={st.center}><ActivityIndicator /></View>;

  const edit = (patch: Partial<PageContent>) => {
    setC({ ...c, ...patch });
    setDirty(true);
  };

  const save = async (extra: { active?: boolean } = {}) => {
    setBusy(true);
    try {
      const r = await api<{ page: LeadPage }>(`/api/pages/${page.id}`, { method: 'PUT', body: { title, subtitle, content: c, active: extra.active ?? active, image } });
      setPage({ ...page, ...r.page, leads: page.leads });
      setImage(undefined);
      setDirty(false);
    } catch (e: any) {
      Alert.alert('Couldn’t save', e.message);
    } finally {
      setBusy(false);
    }
  };

  const pickImage = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (r.canceled || !r.assets[0]) return;
    const url = await photoDataUrl({ uri: r.assets[0].uri }, 1200, 78);
    if (url) {
      setImage(url);
      setDirty(true);
    }
  };

  const promo = () => {
    const t = templateById(PROMO[page.kind] ?? 'story-lm');
    if (!t) return;
    const listing = data.listings[0];
    const d = instantiate(t, data.brand, listing);
    saveDesign(d);
    router.push(`/design/${d.id}`);
  };

  const remove = () =>
    Alert.alert('Delete this page?', `The link stops working. The ${page.leads} lead${page.leads === 1 ? '' : 's'} it collected stay in your inbox.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await api(`/api/pages/${page.id}`, { method: 'DELETE' }).catch(() => {}); router.back(); } },
    ]);

  const url = page.url ?? '';
  const heroUri = image ?? (image === undefined && page.has_image ? `${API_BASE}/i/${page.id}?v=${encodeURIComponent((page as any).updated_at ?? "")}` : null);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: KIND_NAME[page.kind] ?? 'Lead page', headerRight: () => (dirty ? <Pressable onPress={() => save()} hitSlop={10} accessibilityRole="button"><Text style={st.save}>{busy ? 'Saving…' : 'Save'}</Text></Pressable> : null) }} />
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <View style={st.link}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={st.linkLabel}>{active ? 'Live' : 'Turned off'} · {page.views ?? 0} views · {page.leads} leads</Text>
              <Text style={st.linkUrl} numberOfLines={1}>{url.replace(/^https?:\/\//, '')}</Text>
            </View>
            <Switch value={active} onValueChange={(v) => { setActive(v); save({ active: v }); }} trackColor={{ true: C.accent }} accessibilityLabel="Page is live" />
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small kind="light" icon="doc.on.doc" title="Copy" style={{ flex: 1 }} onPress={async () => { await Clipboard.setStringAsync(url); tap(); }} />
            <Button small kind="dark" icon="safari" title="Preview" style={{ flex: 1 }} onPress={() => Linking.openURL(url)} />
            <Button small kind="dark" icon="square.and.arrow.up" title="Share" style={{ flex: 1 }} onPress={() => Share.share({ message: `${title}\n${url}`, url })} />
          </View>
        </View>

        <Button icon="sparkles" title="Make a post that promotes this page" kind="secondary" onPress={promo} />

        <Section title="Page">
          <View style={{ gap: 12 }}>
            <Field label="Headline" value={title} onChangeText={(t) => { setTitle(t); setDirty(true); }} />
            <Field label="Subheadline" value={subtitle} onChangeText={(t) => { setSubtitle(t); setDirty(true); }} multiline />
            <Field label="Button" value={c.button} onChangeText={(t) => edit({ button: t })} />
            <View style={{ gap: 6 }}>
              <Text style={st.label}>Photo</Text>
              {heroUri ? <Image source={{ uri: heroUri }} style={st.hero} /> : null}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <Button small kind="secondary" icon="photo.on.rectangle" title={heroUri ? 'Change photo' : 'Add photo'} onPress={pickImage} style={{ flex: 1 }} />
                {data.listings[0]?.photos[0] ? (
                  <Button small kind="secondary" title="Use listing photo" style={{ flex: 1 }} onPress={async () => { const u = await photoDataUrl(photoSource(data.listings[0].photos[0]), 1200, 78); if (u) { setImage(u); setDirty(true); } }} />
                ) : null}
                {heroUri ? <Button small kind="ghost" title="Remove" onPress={() => { setImage(null); setDirty(true); }} /> : null}
              </View>
            </View>
          </View>
        </Section>

        {!c.listing ? (
          <Section title="What they get">
            <ListEditor items={c.bullets} onChange={(bullets) => edit({ bullets })} placeholder="A reason to sign up" />
          </Section>
        ) : null}

        <Section title="Questions on the form">
          <View style={st.group}>
            {c.questions.map((q, i) => (
              <View key={q.id + i} style={[st.q, i < c.questions.length - 1 && st.line]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.qTitle}>{q.label}</Text>
                  <Text style={st.qSub} numberOfLines={1}>{q.options?.length ? q.options.join(' · ') : 'Short answer'}</Text>
                </View>
                <Pressable onPress={() => edit({ questions: c.questions.filter((_, j) => j !== i) })} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Remove ${q.label}`}>
                  <Icon name="xmark" color={C.ink3} size={16} />
                </Pressable>
              </View>
            ))}
            <View style={st.q}><Text style={st.qSub}>Always asked: {c.fields.join(', ')}, plus consent to be contacted.</Text></View>
          </View>
        </Section>

        <Section title="After they sign up">
          <Field label="Thank-you message" value={c.thanks} onChangeText={(t) => edit({ thanks: t })} multiline />
        </Section>

        {c.guide.length ? (
          <Section title="The guide they get">
            <View style={{ gap: 14 }}>
              {c.guide.map((g, i) => (
                <View key={i} style={{ gap: 6 }}>
                  <TextInput value={g.h} onChangeText={(h) => edit({ guide: c.guide.map((x, j) => (j === i ? { ...x, h } : x)) })} style={st.gh} accessibilityLabel="Section heading" />
                  <ListEditor items={g.items} onChange={(items) => edit({ guide: c.guide.map((x, j) => (j === i ? { ...x, items } : x)) })} placeholder="Add a step" />
                </View>
              ))}
            </View>
          </Section>
        ) : null}

        {['relocation', 'buyer_guide', 'quiz'].includes(page.kind) ? (
          <Section title="Your local picks">
            <Text style={st.hint}>Optional. Coffee shops, parks, a great lunch spot: whatever you’d tell a friend. Shown at the end of the guide.</Text>
            {c.local.map((x, i) => (
              <View key={i} style={st.localRow}>
                <TextInput value={x.name} placeholder="Place" placeholderTextColor={C.ink3} onChangeText={(name) => edit({ local: c.local.map((y, j) => (j === i ? { ...y, name } : y)) })} style={[st.input, { flex: 1 }]} />
                <TextInput value={x.note} placeholder="Why you love it" placeholderTextColor={C.ink3} onChangeText={(note) => edit({ local: c.local.map((y, j) => (j === i ? { ...y, note } : y)) })} style={[st.input, { flex: 1.4 }]} />
                <Pressable onPress={() => edit({ local: c.local.filter((_, j) => j !== i) })} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove"><Icon name="xmark" color={C.ink3} size={14} /></Pressable>
              </View>
            ))}
            <Button small kind="ghost" icon="plus" title="Add a place" onPress={() => edit({ local: [...c.local, { name: '', note: '' }] })} />
          </Section>
        ) : null}

        {dirty ? <Button title="Save changes" onPress={() => save()} loading={busy} /> : null}
        <Button title="Delete page" kind="danger" icon="trash" onPress={remove} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ListEditor({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map((t, i) => (
        <View key={i} style={st.localRow}>
          <TextInput value={t} onChangeText={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} style={[st.input, { flex: 1 }]} multiline placeholder={placeholder} placeholderTextColor={C.ink3} />
          <Pressable onPress={() => onChange(items.filter((_, j) => j !== i))} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove"><Icon name="xmark" color={C.ink3} size={14} /></Pressable>
        </View>
      ))}
      <Button small kind="ghost" icon="plus" title="Add" onPress={() => onChange([...items, ''])} />
    </View>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 18, paddingBottom: 60 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  err: { color: C.danger },
  save: { color: C.accent, fontWeight: '700', fontSize: 16 },
  link: { backgroundColor: C.ink, borderRadius: 20, padding: 16, gap: 12 },
  linkLabel: { color: '#A3A8B0', fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  linkUrl: { fontFamily: SERIF, color: '#fff', fontSize: 18, marginTop: 2 },
  label: { fontSize: 14, fontWeight: '600', color: C.ink2 },
  hint: { fontSize: 13, color: C.ink3, lineHeight: 18 },
  hero: { width: '100%', aspectRatio: 4 / 3, borderRadius: 14, backgroundColor: C.fill },
  group: { backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  q: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  qTitle: { fontSize: 15, fontWeight: '600', color: C.ink },
  qSub: { fontSize: 13, color: C.ink2 },
  gh: { fontFamily: SERIF, fontSize: 19, color: C.ink, paddingVertical: 4 },
  localRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.ink },
});
