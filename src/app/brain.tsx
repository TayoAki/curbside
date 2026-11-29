import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { useAiConsent } from '@/components/AiConsent';
import { C, SERIF } from '@/components/theme';
import { Button, Chip, Field, Icon, Section } from '@/components/ui';
import { aiEnabled, aiLearnVoice } from '@/lib/ai';
import { CLICHES, localLearn, mergeList, SERVE, TONES } from '@/lib/brain';
import { checkFairHousing } from '@/lib/fairHousing';
import { useInsights } from '@/lib/insights';
import { brainOf, useStore } from '@/lib/store';
import type { BrandBrain } from '@/lib/types';

export default function Brain() {
  const { data, setBrain } = useStore();
  const brain = brainOf(data.brand);
  const { ask, modal } = useAiConsent();
  const ig = useInsights();
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (patch: Partial<BrandBrain>) => setBrain(patch);
  const toggle = (key: 'voice' | 'serve', v: string, max = 5) => {
    const cur = brain[key];
    set({ [key]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v].slice(-max) });
  };

  const learn = async () => {
    // Captions are separated by blank lines; short pieces (a sign-off, hashtags) belong to the caption above.
    const fromPaste = paste.split(/\n\s*\n|\n-{3,}\n/).map((s) => s.trim()).filter(Boolean)
      .reduce<string[]>((acc, piece) => (acc.length && piece.length < 90 ? [...acc.slice(0, -1), `${acc[acc.length - 1]}\n\n${piece}`] : [...acc, piece]), [])
      .filter((s) => s.length > 20);
    const captions = [...fromPaste, ...brain.examples].slice(0, 12);
    if (captions.length < 2) {
      Alert.alert('Add a few captions', 'Paste 3 to 5 captions you wrote, with a blank line between each.');
      return;
    }
    setBusy(true);
    try {
      let v = localLearn(captions);
      if (aiEnabled && (await ask())) {
        try {
          v = await aiLearnVoice(captions, data.brand);
        } catch {}
      }
      set({
        summary: v.summary,
        voice: brain.voice.length ? brain.voice : v.voice.slice(0, 5),
        phrases: mergeList(brain.phrases, v.phrases, 10),
        avoid: mergeList(brain.avoid, v.avoid, 15),
        emoji: v.emoji,
        cta: brain.cta || v.cta,
        hashtags: mergeList(brain.hashtags, v.hashtags, 10),
        examples: mergeList(fromPaste, brain.examples, 8),
      });
      setPaste('');
    } finally {
      setBusy(false);
    }
  };

  const flags = checkFairHousing([brain.about, brain.cta, ...brain.phrases, ...brain.examples].join('\n'));

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {modal}
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <Text style={st.lead}>Everything Curbside knows about how you write. Every caption, carousel and weekly plan uses it, so you never have to explain yourself twice.</Text>

        <View style={st.teach}>
          <Text style={st.teachTitle}>Teach it your voice</Text>
          <Text style={st.teachText}>Paste 3 to 5 captions you wrote, with a blank line between each.</Text>
          <TextInput value={paste} onChangeText={setPaste} multiline placeholder={'Just listed in West Asheville!…\n\nThis porch though…'} placeholderTextColor="#80858D" style={st.paste} accessibilityLabel="Captions you wrote" />
          <Button kind="light" icon="sparkles" title={brain.summary ? 'Learn again' : 'Learn my voice'} onPress={learn} loading={busy} />
        </View>

        {brain.summary ? (
          <Section title="Your voice">
            <Field label="How you write" value={brain.summary} onChangeText={(summary) => set({ summary })} multiline />
          </Section>
        ) : null}

        <Section title="Tone">
          <View style={st.chips}>{TONES.map((t) => <Chip key={t} label={t} selected={brain.voice.includes(t)} onPress={() => toggle('voice', t)} />)}</View>
        </Section>

        <Section title="About you">
          <Field label="A line or two, in your words" value={brain.about} onChangeText={(about) => set({ about })} multiline placeholder="Asheville native, former teacher, I explain every step." />
        </Section>

        <Section title="Who you help">
          <View style={st.chips}>{SERVE.map((t) => <Chip key={t} label={t} selected={brain.serve.includes(t)} onPress={() => toggle('serve', t, 6)} />)}</View>
          <Text style={st.hint}>Describe who you help by their situation, never by who they are. That keeps your content fair-housing safe.</Text>
        </Section>

        <Section title="Areas you cover">
          <Tags items={brain.areas} onChange={(areas) => set({ areas })} placeholder="West Asheville, Weaverville…" />
        </Section>

        <Section title="Phrases you use">
          <Tags items={brain.phrases} onChange={(phrases) => set({ phrases })} placeholder="Let’s go see it" />
        </Section>

        <Section title="Never say">
          <Tags items={brain.avoid} onChange={(avoid) => set({ avoid })} placeholder="dream home" />
          <View style={st.chips}>
            {CLICHES.filter((c) => !brain.avoid.includes(c)).map((c) => (
              <Pressable key={c} onPress={() => set({ avoid: [...brain.avoid, c] })} style={st.suggest} accessibilityRole="button" accessibilityLabel={`Never say ${c}`}>
                <Text style={st.suggestText}>+ {c}</Text>
              </Pressable>
            ))}
          </View>
        </Section>

        <Section title="Emoji">
          <View style={st.chips}>
            {(['none', 'some', 'lots'] as const).map((e) => <Chip key={e} label={{ none: 'None', some: 'One or two', lots: 'Lots' }[e]} selected={brain.emoji === e} onPress={() => set({ emoji: e })} />)}
          </View>
        </Section>

        <Section title="Sign-off">
          <Field label="Your usual call to action" value={brain.cta} onChangeText={(cta) => set({ cta })} placeholder="DM me “TOUR” and I’ll send the details." />
          <Tags items={brain.hashtags} onChange={(hashtags) => set({ hashtags: hashtags.map((h) => h.replace(/^#/, '')) })} placeholder="#ashevillerealtor" prefix="#" />
        </Section>

        <Section title="Captions it learns from">
          <View style={st.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={st.switchTitle}>Learn from my edits</Text>
              <Text style={st.hint}>When you edit a caption and post it, Curbside keeps it as an example of your voice.</Text>
            </View>
            <Switch value={brain.learnFromEdits} onValueChange={(learnFromEdits) => set({ learnFromEdits })} trackColor={{ true: C.accent }} />
          </View>
          {brain.examples.length ? (
            <View style={st.group}>
              {brain.examples.map((e, i) => (
                <View key={i} style={[st.example, i < brain.examples.length - 1 && st.line]}>
                  <Text style={st.exampleText} numberOfLines={3}>{e}</Text>
                  <Pressable onPress={() => set({ examples: brain.examples.filter((_, j) => j !== i) })} hitSlop={8} accessibilityRole="button" accessibilityLabel="Remove example">
                    <Icon name="xmark" color={C.ink3} size={14} />
                  </Pressable>
                </View>
              ))}
            </View>
          ) : (
            <Text style={st.hint}>No examples yet.</Text>
          )}
        </Section>

        <Section title="What works for you on Instagram">
          {ig.data?.connected && ig.data.insights.length ? (
            <View style={{ gap: 8 }}>
              {ig.data.insights.slice(0, 4).map((t) => <Text key={t} style={st.bullet}>• {t}</Text>)}
              <Text style={st.hint}>Your weekly plan uses these automatically.</Text>
            </View>
          ) : (
            <Button small kind="secondary" icon="chart.bar" title={ig.data?.connected ? 'See your insights' : 'Connect Instagram'} onPress={() => router.push('/insights')} />
          )}
        </Section>

        {flags.length ? (
          <View style={st.warn}>
            <Text style={st.warnTitle}>Fair housing check</Text>
            {flags.slice(0, 4).map((f) => <Text key={f.phrase} style={st.warnText}>“{f.phrase}”: {f.why} Try “{f.tryInstead}”.</Text>)}
          </View>
        ) : null}
        <Text style={st.fine}>Stored on this device. It’s sent with your request only when you use an AI feature.</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Tags({ items, onChange, placeholder, prefix = '' }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; prefix?: string }) {
  const [text, setText] = useState('');
  const add = () => {
    const parts = text.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length) onChange(mergeList(items, parts, 15));
    setText('');
  };
  return (
    <View style={{ gap: 8 }}>
      {items.length ? (
        <View style={st.chips}>
          {items.map((t) => (
            <Pressable key={t} onPress={() => onChange(items.filter((x) => x !== t))} style={st.tag} accessibilityRole="button" accessibilityLabel={`Remove ${t}`}>
              <Text style={st.tagText}>{prefix}{t.replace(/^#/, '')}</Text>
              <Icon name="xmark" color={C.ink3} size={11} />
            </Pressable>
          ))}
        </View>
      ) : null}
      <TextInput value={text} onChangeText={setText} onSubmitEditing={add} onBlur={add} placeholder={placeholder} placeholderTextColor={C.ink3} style={st.input} returnKeyType="done" accessibilityLabel={placeholder} />
    </View>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 20, paddingBottom: 60 },
  lead: { fontSize: 15, color: C.ink2, lineHeight: 21 },
  teach: { backgroundColor: C.ink, borderRadius: 20, padding: 18, gap: 10 },
  teachTitle: { fontFamily: SERIF, fontSize: 24, color: '#fff' },
  teachText: { color: '#A3A8B0', fontSize: 14 },
  paste: { minHeight: 110, backgroundColor: '#24272C', color: '#fff', borderRadius: 12, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hint: { fontSize: 13, color: C.ink3, lineHeight: 18 },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, fontSize: 15, color: C.ink },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 },
  tagText: { fontSize: 14, color: C.ink },
  suggest: { borderWidth: 1, borderStyle: 'dashed', borderColor: C.line, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 5 },
  suggestText: { fontSize: 13, color: C.ink2 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchTitle: { fontSize: 16, color: C.ink, fontWeight: '500' },
  group: { backgroundColor: C.card, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  example: { flexDirection: 'row', gap: 10, padding: 12, alignItems: 'flex-start' },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  exampleText: { flex: 1, fontSize: 14, color: C.ink2, lineHeight: 20 },
  bullet: { fontSize: 15, color: C.ink, lineHeight: 21 },
  warn: { backgroundColor: C.warnBg, borderRadius: 16, padding: 14, gap: 6 },
  warnTitle: { fontWeight: '700', color: C.warn },
  warnText: { color: C.warn, fontSize: 13, lineHeight: 18 },
  fine: { fontSize: 12, color: C.ink3, textAlign: 'center' },
});
