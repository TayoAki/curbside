import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { UPDATED } from '@/lib/legal';
import { C, SERIF } from './theme';

export function LegalPage({ title, sections }: { title: string; sections: { h: string; p: string }[] }) {
  return (
    <ScrollView contentContainerStyle={st.body}>
      <Text style={st.title}>{title}</Text>
      <Text style={st.updated}>Last updated {UPDATED}</Text>
      {sections.map((s) => (
        <View key={s.h} style={{ gap: 6 }}>
          <Text style={st.h}>{s.h}</Text>
          <Text style={st.p}>{s.p}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 18, paddingBottom: 60 },
  title: { fontFamily: SERIF, fontSize: 30, color: C.ink },
  updated: { color: C.ink3, fontSize: 13, marginTop: -10 },
  h: { fontSize: 17, fontWeight: '700', color: C.ink },
  p: { fontSize: 15, lineHeight: 23, color: C.ink2 },
});
