import * as Clipboard from 'expo-clipboard';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, SERIF } from '@/components/theme';
import { Button, Chip, Icon, Pill, tap } from '@/components/ui';
import { api, apiEnabled, Lead, LeadPage, useAuth } from '@/lib/api';
import { ago, exportLeadsCsv, KIND_NAME, STATUS } from '@/lib/leads';

export default function Leads() {
  const { ready, user, profile } = useAuth();
  const [tab, setTab] = useState<'leads' | 'pages'>('leads');
  const [pages, setPages] = useState<LeadPage[] | null>(null);
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    if (!user || !profile) return;
    setErr('');
    try {
      const [p, l] = await Promise.all([api<{ pages: LeadPage[] }>('/api/pages'), api<{ leads: Lead[] }>('/api/leads')]);
      setPages(p.pages);
      setLeads(l.leads);
      if (!l.leads.length && p.pages.length === 0) setTab('pages');
    } catch (e: any) {
      setErr(e.message);
    }
  }, [user, profile]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  if (!apiEnabled) return <Shell><Pitch disabled /></Shell>;
  if (!ready) return <Shell><ActivityIndicator style={{ marginTop: 60 }} /></Shell>;
  if (!user) return <Shell><Pitch /></Shell>;
  if (!profile) {
    return (
      <Shell>
        <View style={st.card}>
          <Text style={st.cardTitle}>Pick your link</Text>
          <Text style={st.cardText}>Claim the link you’ll put in your bio. Your lead pages live under it.</Text>
          <Button title="Pick my link" onPress={() => router.push('/account')} />
        </View>
      </Shell>
    );
  }

  const url = profile.url;
  const newCount = (leads ?? []).filter((l) => l.status === 'new').length;

  return (
    <Shell refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <View style={st.link}>
        <Text style={st.linkLabel}>Your link in bio</Text>
        <Text style={st.linkUrl} numberOfLines={1}>{url.replace(/^https?:\/\//, '')}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button small kind="light" icon="doc.on.doc" title="Copy" style={{ flex: 1 }} onPress={async () => { await Clipboard.setStringAsync(url); Alert.alert('Copied', 'Paste it into your Instagram bio: Edit profile › Links.'); }} />
          <Button small kind="dark" icon="square.and.arrow.up" title="Share" style={{ flex: 1 }} onPress={() => Share.share({ message: url, url })} />
          <Button small kind="dark" icon="safari" title="Open" style={{ flex: 1 }} onPress={() => Linking.openURL(url)} />
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Chip label={`Leads${newCount ? ` · ${newCount} new` : ''}`} selected={tab === 'leads'} onPress={() => setTab('leads')} />
        <Chip label="Pages" selected={tab === 'pages'} onPress={() => setTab('pages')} />
        <View style={{ flex: 1 }} />
        {tab === 'pages' ? <Button small icon="plus" title="New page" onPress={() => router.push('/page/new')} /> : leads?.length ? (
          <Button small kind="secondary" icon="square.and.arrow.down" title="CSV" onPress={() => exportLeadsCsv().catch((e) => Alert.alert('Export failed', e.message))} />
        ) : null}
      </View>

      {err ? <Text style={st.err}>{err}</Text> : null}
      {pages == null || leads == null ? <ActivityIndicator style={{ marginTop: 30 }} /> : tab === 'pages' ? <PageList pages={pages} /> : <LeadList leads={leads} hasPages={pages.length > 0} onPages={() => setTab('pages')} />}
    </Shell>
  );
}

function Shell({ children, refreshControl }: { children: React.ReactNode; refreshControl?: React.ReactElement<any> }) {
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={st.body} refreshControl={refreshControl as any}>
        <Text style={st.title}>Leads</Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

function Pitch({ disabled }: { disabled?: boolean }) {
  const items: [string, string][] = [
    ['link', 'One link in bio with your guides, home value page and contact buttons'],
    ['doc.text', 'Done-for-you lead pages: buyer guide, seller checklist, relocation guide, neighborhood quiz, open house sign-in'],
    ['person.2.fill', 'Every lead lands here with their answers. Call, text or email in one tap'],
  ];
  return (
    <View style={st.card}>
      <Text style={st.cardTitle}>Turn followers into leads</Text>
      {items.map(([icon, text]) => (
        <View key={text} style={st.pitchRow}>
          <View style={st.pitchIcon}><Icon name={icon as any} color={C.accent} size={16} /></View>
          <Text style={st.cardText}>{text}</Text>
        </View>
      ))}
      {disabled ? <Text style={st.fine}>Lead pages need the Curbside server. Set EXPO_PUBLIC_API_URL in this build.</Text> : <Button title="Create free account" onPress={() => router.push('/account')} />}
    </View>
  );
}

function PageList({ pages }: { pages: LeadPage[] }) {
  if (!pages.length) {
    return (
      <View style={st.empty}>
        <Text style={st.emptyTitle}>No lead pages yet</Text>
        <Text style={st.emptyText}>Start with a buyer guide or home value page. They’re written for you; just publish.</Text>
        <Button small icon="plus" title="Make my first page" onPress={() => router.push('/page/new')} />
      </View>
    );
  }
  return (
    <View style={st.list}>
      {pages.map((p, i) => (
        <Pressable key={p.id} onPress={() => { tap(); router.push(`/page/${p.id}`); }} style={[st.item, i < pages.length - 1 && st.line]} accessibilityRole="button">
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={st.itemTitle} numberOfLines={1}>{p.title}</Text>
            <Text style={st.itemSub}>{KIND_NAME[p.kind] ?? p.kind} · {p.views ?? 0} views · {p.leads} lead{p.leads === 1 ? '' : 's'}</Text>
          </View>
          {!p.active ? <Pill label="Off" color={C.ink3} bg={C.fill} /> : null}
          <Icon name="chevron.right" color={C.ink3} size={13} />
        </Pressable>
      ))}
    </View>
  );
}

function LeadList({ leads, hasPages, onPages }: { leads: Lead[]; hasPages: boolean; onPages: () => void }) {
  if (!leads.length) {
    return (
      <View style={st.empty}>
        <Text style={st.emptyTitle}>No leads yet</Text>
        <Text style={st.emptyText}>{hasPages ? 'Share a page in your Stories and put your link in your bio. Leads show up here the moment they sign up.' : 'Make a lead page first, then share it.'}</Text>
        {hasPages ? null : <Button small title="Make a page" onPress={onPages} />}
      </View>
    );
  }
  return (
    <View style={st.list}>
      {leads.map((l, i) => {
        const s = STATUS[l.status] ?? STATUS.new;
        return (
          <Pressable key={l.id} onPress={() => { tap(); router.push(`/lead/${l.id}`); }} style={[st.item, i < leads.length - 1 && st.line]} accessibilityRole="button">
            <View style={st.avatar}><Text style={st.avatarText}>{(l.name || l.email).slice(0, 1).toUpperCase()}</Text></View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={st.itemTitle} numberOfLines={1}>{l.name || l.email}</Text>
              <Text style={st.itemSub} numberOfLines={1}>{l.page_title ?? 'Deleted page'} · {ago(l.created_at)}</Text>
            </View>
            <Pill label={s.label} color={s.color} bg={s.bg} />
          </Pressable>
        );
      })}
    </View>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 16, paddingBottom: 40 },
  title: { fontFamily: SERIF, fontSize: 36, color: C.ink, letterSpacing: -0.6, paddingTop: 8 },
  link: { backgroundColor: C.ink, borderRadius: 20, padding: 18, gap: 10 },
  linkLabel: { color: '#A3A8B0', fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  linkUrl: { fontFamily: SERIF, color: '#fff', fontSize: 22 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 20, gap: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cardTitle: { fontFamily: SERIF, fontSize: 24, color: C.ink },
  cardText: { flex: 1, fontSize: 15, color: C.ink2, lineHeight: 21 },
  pitchRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  pitchIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' },
  fine: { fontSize: 13, color: C.ink3 },
  err: { color: C.danger },
  list: { backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  itemTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  itemSub: { fontSize: 13, color: C.ink2 },
  avatar: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontWeight: '700', color: C.ink2 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 36 },
  emptyTitle: { fontFamily: SERIF, fontSize: 22, color: C.ink },
  emptyText: { color: C.ink2, textAlign: 'center', lineHeight: 21, maxWidth: 320, marginBottom: 6 },
});
