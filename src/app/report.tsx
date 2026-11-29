import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAiConsent } from '@/components/AiConsent';
import { C, SERIF } from '@/components/theme';
import { Section } from '@/components/ui';
import { aiEnabled } from '@/lib/ai';
import { useAuth } from '@/lib/api';
import { useStore } from '@/lib/store';
import { getMonth, MonthReport } from '@/lib/strategist';

export default function Report() {
  const { data } = useStore();
  const { user } = useAuth();
  const { ask, modal } = useAiConsent();
  const [r, setR] = useState<MonthReport | null>(null);
  const [busy, setBusy] = useState(false);
  const canAi = aiEnabled && !!user;

  useEffect(() => {
    getMonth(data, { useAi: canAi && !!data.aiConsent }).then(setR);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const withAi = async () => {
    if (!(await ask())) return;
    setBusy(true);
    setR(await getMonth(data, { useAi: true, refresh: true }));
    setBusy(false);
  };

  if (!r) return <View style={st.center}><ActivityIndicator /></View>;
  const n = r.numbers;
  const month = new Date().toLocaleDateString('en-US', { month: 'long' });
  return (
    <ScrollView contentContainerStyle={st.body}>
      {modal}
      <Text style={st.kicker}>{month} · last 30 days</Text>
      <Text style={st.title}>{r.headline}</Text>
      <View style={st.stats}>
        {([[n.designs, 'Designs made'], [n.posts, 'Marked posted'], [n.leads, 'New leads'], [n.listings, 'Active listings']] as [number, string][]).map(([v, k]) => (
          <View key={k} style={st.stat}>
            <Text style={st.num}>{v}</Text>
            <Text style={st.k}>{k}</Text>
          </View>
        ))}
      </View>
      {n.instagram ? (
        <View style={st.stats}>
          {([[n.instagram.reach, 'Instagram reach'], [n.instagram.linkTaps, 'Profile link taps'], [n.instagram.followers, `Followers${n.instagram.followersDelta30 != null ? ` (${n.instagram.followersDelta30 >= 0 ? '+' : ''}${n.instagram.followersDelta30})` : ''}`]] as [number | null, string][]).map(([v, k]) => (
            <View key={k} style={st.stat}>
              <Text style={st.num}>{v == null ? '–' : v >= 1000 ? `${(v / 1000).toFixed(1).replace(/\.0$/, '')}K` : v}</Text>
              <Text style={st.k}>{k}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <Text style={st.summary}>{r.summary}</Text>
      {n.leadsByPage && Object.keys(n.leadsByPage).length ? (
        <Section title="Leads by page">
          <View style={st.group}>
            {Object.entries(n.leadsByPage).map(([k, v], i, a) => (
              <View key={k} style={[st.row, i < a.length - 1 && st.line]}><Text style={st.rowK}>{k}</Text><Text style={st.rowV}>{v}</Text></View>
            ))}
          </View>
        </Section>
      ) : null}
      {r.wins.length ? <Section title="What worked">{r.wins.map((w) => <Text key={w} style={st.bullet}>• {w}</Text>)}</Section> : null}
      <Section title="Next month">{r.next.map((w) => <Text key={w} style={st.bullet}>• {w}</Text>)}</Section>
      {canAi && r.source !== 'ai' ? (
        <Pressable onPress={withAi} style={st.ai} accessibilityRole="button" disabled={busy}>
          {busy ? <ActivityIndicator /> : <Text style={st.aiText}>Get the AI strategist’s take</Text>}
        </Pressable>
      ) : null}
      <Text style={st.fine}>Counts come from the posts you make and mark as posted in Curbside, and the leads your Curbside pages collect. {n.instagram ? 'Instagram numbers come from your connected account.' : 'Connect Instagram in Settings to add reach and link taps.'}</Text>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 16, paddingBottom: 48 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  kicker: { fontSize: 12, fontWeight: '700', color: C.accent, textTransform: 'uppercase', letterSpacing: 0.8 },
  title: { fontFamily: SERIF, fontSize: 30, color: C.ink, letterSpacing: -0.4 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { flexBasis: '47%', flexGrow: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  num: { fontFamily: SERIF, fontSize: 32, color: C.ink },
  k: { fontSize: 13, color: C.ink2 },
  summary: { fontSize: 16, color: C.ink, lineHeight: 23 },
  group: { backgroundColor: C.card, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  row: { flexDirection: 'row', padding: 14 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  rowK: { flex: 1, color: C.ink, fontSize: 15 },
  rowV: { fontWeight: '700', color: C.ink },
  bullet: { fontSize: 15, color: C.ink, lineHeight: 22 },
  ai: { backgroundColor: C.ink, borderRadius: 99, padding: 15, alignItems: 'center' },
  aiText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  fine: { fontSize: 12, color: C.ink3, lineHeight: 17 },
});
