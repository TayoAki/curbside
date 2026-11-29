import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { Button, Chip, Field, Section } from '@/components/ui';
import { api, Lead, LeadStatus } from '@/lib/api';
import { ago, STATUS } from '@/lib/leads';

const digits = (p: string) => p.replace(/[^0-9+]/g, '');

export default function LeadDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [lead, setLead] = useState<Lead | null>(null);
  const [notes, setNotes] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    api<{ leads: Lead[] }>('/api/leads')
      .then((r) => {
        const l = r.leads.find((x) => x.id === id);
        if (!l) return setErr('This lead was deleted.');
        setLead(l);
        setNotes(l.notes ?? '');
      })
      .catch((e) => setErr(e.message));
  }, [id]);

  if (err) return <View style={st.center}><Text style={{ color: C.danger }}>{err}</Text></View>;
  if (!lead) return <View style={st.center}><ActivityIndicator /></View>;

  const setStatus = async (status: LeadStatus) => {
    setLead({ ...lead, status });
    await api(`/api/leads/${lead.id}`, { method: 'PATCH', body: { status } }).catch((e) => Alert.alert('Couldn’t update', e.message));
  };

  const first = (lead.name || '').split(' ')[0] || 'there';
  const about = lead.page_title ? ` about the ${lead.page_title.replace(/^(The|What is) /i, '').replace(/\?$/, '')}` : '';
  const contact = (kind: 'call' | 'text' | 'email') => {
    if (lead.status === 'new') setStatus('contacted');
    if (kind === 'call') Linking.openURL(`tel:${digits(lead.phone)}`);
    if (kind === 'text') Linking.openURL(`sms:${digits(lead.phone)}&body=${encodeURIComponent(`Hi ${first}, thanks for reaching out${about}! `)}`);
    if (kind === 'email') Linking.openURL(`mailto:${lead.email}?subject=${encodeURIComponent(lead.page_title ?? 'Following up')}&body=${encodeURIComponent(`Hi ${first},\n\nThanks for reaching out${about}! `)}`);
  };

  const remove = () =>
    Alert.alert('Delete this lead?', 'Their details and answers are removed for good.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await api(`/api/leads/${lead.id}`, { method: 'DELETE' }).catch(() => {}); router.back(); } },
    ]);

  const rows = ([['Email', lead.email], ['Phone', lead.phone], ...Object.entries(lead.answers)] as [string, string][]).filter(([, v]) => v);

  return (
    <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
      <View style={{ gap: 4 }}>
        <Text style={st.name}>{lead.name || lead.email}</Text>
        <Text style={st.sub}>{lead.page_title ?? 'Deleted page'} · {ago(lead.created_at)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {lead.phone ? <Button small icon="phone" title="Call" style={{ flex: 1 }} onPress={() => contact('call')} /> : null}
        {lead.phone ? <Button small kind="secondary" icon="message" title="Text" style={{ flex: 1 }} onPress={() => contact('text')} /> : null}
        <Button small kind={lead.phone ? 'secondary' : 'primary'} icon="envelope" title="Email" style={{ flex: 1 }} onPress={() => contact('email')} />
      </View>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {(Object.keys(STATUS) as LeadStatus[]).map((s) => <Chip key={s} label={STATUS[s].label} selected={lead.status === s} onPress={() => setStatus(s)} />)}
      </View>
      <Section title="Details">
        <View style={st.group}>
          {rows.map(([k, v], i) => (
            <View key={k} style={[st.row, i < rows.length - 1 && st.line]}>
              <Text style={st.k}>{k}</Text>
              <Text style={st.v} selectable>{v}</Text>
            </View>
          ))}
        </View>
        <Text style={st.fine}>They agreed to be contacted by phone, text or email when they signed up.</Text>
      </Section>
      <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Pre-approved, wants a yard, call after 5…" onBlur={() => api(`/api/leads/${lead.id}`, { method: 'PATCH', body: { notes } }).catch(() => {})} />
      <Button title="Delete lead" kind="danger" icon="trash" onPress={remove} />
    </ScrollView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 18, paddingBottom: 60 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: SERIF, fontSize: 30, color: C.ink },
  sub: { fontSize: 14, color: C.ink2 },
  group: { backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  row: { padding: 14, gap: 2 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  k: { fontSize: 12, color: C.ink3, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  v: { fontSize: 16, color: C.ink },
  fine: { fontSize: 13, color: C.ink3 },
});
