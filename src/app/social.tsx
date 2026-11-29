import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { Button, Chip, Icon, Pill } from '@/components/ui';
import { api, LeadPage, useAuth } from '@/lib/api';
import { ago } from '@/lib/leads';
import { connectNetwork, DmLog, DmRule, NETWORK_LABEL, SocialAccount, SocialPost } from '@/lib/social';

const STATUS: Record<SocialPost['status'], { label: string; color: string; bg: string }> = {
  scheduled: { label: 'Scheduled', color: C.accent, bg: C.accentSoft },
  publishing: { label: 'Posting', color: C.ink, bg: C.fill },
  published: { label: 'Posted', color: '#fff', bg: C.accent },
  error: { label: 'Failed', color: C.danger, bg: '#FBE9E7' },
  cancelled: { label: 'Cancelled', color: C.ink3, bg: C.fill },
};
const KIND: Record<string, string> = { reel: 'Reel', carousel: 'Carousel', feed: 'Post', story: 'Story' };

export default function Social() {
  const { user } = useAuth();
  const [accounts, setAccounts] = useState<SocialAccount[] | null>(null);
  const [available, setAvailable] = useState(true);
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [rules, setRules] = useState<DmRule[]>([]);
  const [dms, setDms] = useState<DmLog[]>([]);
  const [pages, setPages] = useState<LeadPage[]>([]);
  const [editing, setEditing] = useState<Partial<DmRule> | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (sync = false) => {
    if (!user) return;
    const [a, p, r, d, pg] = await Promise.all([
      api<{ accounts: SocialAccount[]; available: boolean }>(`/api/social/accounts${sync ? '?sync=1' : ''}`),
      api<{ posts: SocialPost[] }>('/api/social/posts'),
      api<{ rules: DmRule[] }>('/api/social/rules'),
      api<{ dms: DmLog[] }>('/api/social/dms'),
      api<{ pages: LeadPage[] }>('/api/pages').catch(() => ({ pages: [] as LeadPage[] })),
    ]).catch((e) => {
      Alert.alert('Couldn’t load', e.message);
      return [null, null, null, null, null] as const;
    });
    if (a) { setAccounts(a.accounts); setAvailable(a.available); }
    if (p) setPosts(p.posts);
    if (r) setRules(r.rules);
    if (d) setDms(d.dms);
    if (pg) setPages(pg.pages);
  }, [user]);
  useFocusEffect(useCallback(() => { load(true); }, [load]));

  if (!user) return <View style={st.center}><Text style={st.lead}>Sign in to connect your accounts.</Text></View>;
  if (!accounts) return <View style={st.center}><ActivityIndicator /></View>;

  const connect = async (n: string) => {
    try {
      if (await connectNetwork(n)) load(true);
    } catch (e: any) {
      Alert.alert('Couldn’t connect', e.message);
    }
  };
  const saveRule = async () => {
    if (!editing) return;
    const body = { keywords: String(editing.keywords ?? '').split(',').map((k) => k.trim()).filter(Boolean), message: editing.message, pageId: editing.page_id ?? undefined, accountId: editing.account_id ?? undefined, active: editing.active ?? true };
    try {
      if (editing.id) await api(`/api/social/rules/${editing.id}`, { method: 'PUT', body });
      else await api('/api/social/rules', { body });
      setEditing(null);
      load();
    } catch (e: any) {
      Alert.alert('Couldn’t save', e.message);
    }
  };
  const toggleRule = async (r: DmRule, active: boolean) => {
    setRules(rules.map((x) => (x.id === r.id ? { ...x, active } : x)));
    await api(`/api/social/rules/${r.id}`, { method: 'PUT', body: { keywords: r.keywords, message: r.message, pageId: r.page_id ?? undefined, accountId: r.account_id ?? undefined, active } }).catch(() => load());
  };
  const scheduled = posts.filter((p) => p.status === 'scheduled');
  const recent = posts.filter((p) => p.status !== 'scheduled').slice(0, 20);

  return (
    <ScrollView contentContainerStyle={st.body} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(true); setRefreshing(false); }} />}>
      <Text style={st.lead}>Post, schedule and auto-reply without leaving Curbside. Instagram needs a Business or Creator account.</Text>
      {!available ? <Text style={st.warn}>Posting isn’t set up on this server yet (OUTSTAND_API_KEY).</Text> : null}

      <Section title="Accounts">
        <View style={st.group}>
          {accounts.map((a, i) => (
            <View key={a.id} style={[st.row, i < accounts.length - 1 && st.line]}>
              <View style={st.netDot}><Text style={st.netText}>{(NETWORK_LABEL[a.network] ?? a.network)[0]}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={st.rowTitle}>{a.username ?? a.nickname}</Text>
                <Text style={st.rowSub}>{NETWORK_LABEL[a.network] ?? a.network}{a.active ? '' : ' · needs reconnecting'}</Text>
              </View>
              {!a.active ? <Button small kind="secondary" title="Reconnect" onPress={() => connect(a.network)} /> : (
                <Pressable onPress={() => Alert.alert('Disconnect?', `Curbside stops posting to ${a.username ?? 'this account'} and its auto-DMs turn off.`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Disconnect', style: 'destructive', onPress: async () => { await api(`/api/social/accounts/${a.id}`, { method: 'DELETE' }); load(); } }])} hitSlop={10} accessibilityLabel={`Disconnect ${a.username}`}>
                  <Icon name="xmark" color={C.ink3} size={14} />
                </Pressable>
              )}
            </View>
          ))}
          {!accounts.length ? <View style={st.row}><Text style={st.rowSub}>No accounts yet.</Text></View> : null}
        </View>
        {available ? (
          <View style={st.chips}>
            {['instagram', 'facebook', 'tiktok', 'linkedin'].map((n) => <Button key={n} small kind="secondary" icon="plus" title={NETWORK_LABEL[n]} onPress={() => connect(n)} />)}
          </View>
        ) : null}
      </Section>

      <Section title="Auto-DMs">
        <Text style={st.hint}>When someone comments a keyword, they get your DM, with a link to a lead page if you like. One reply per comment, as Instagram requires.</Text>
        <View style={st.group}>
          {rules.map((r, i) => (
            <View key={r.id} style={[st.row, i < rules.length - 1 && st.line]}>
              <Pressable style={{ flex: 1, gap: 2 }} onPress={() => setEditing({ ...r, keywords: r.keywords.join(', ') as unknown as string[] })} accessibilityRole="button">
                <Text style={st.rowTitle}>{r.keywords.map((k) => `“${k}”`).join(', ')}{r.post_id ? ' · one post' : ' · all posts'}</Text>
                <Text style={st.rowSub} numberOfLines={1}>{r.message}</Text>
                <Text style={st.rowSub}>{r.sends} sent{r.page_id ? ` · links ${pages.find((p) => p.id === r.page_id)?.title ?? 'a page'}` : ''}</Text>
              </Pressable>
              <Switch value={r.active} onValueChange={(v) => toggleRule(r, v)} trackColor={{ true: C.accent }} accessibilityLabel="Rule on" />
            </View>
          ))}
          {!rules.length ? <View style={st.row}><Text style={st.rowSub}>No auto-DMs yet. Try “TOUR” on your next listing reel.</Text></View> : null}
        </View>
        {editing ? (
          <View style={st.card}>
            <Text style={st.label}>Keywords (comma-separated)</Text>
            <TextInput value={String(editing.keywords ?? '')} onChangeText={(t) => setEditing({ ...editing, keywords: t.toUpperCase() as unknown as string[] })} style={st.input} autoCapitalize="characters" placeholder="TOUR, PRICE" placeholderTextColor={C.ink3} accessibilityLabel="Keywords" />
            <Text style={st.label}>Message</Text>
            <TextInput value={editing.message ?? ''} onChangeText={(message) => setEditing({ ...editing, message })} multiline style={[st.input, { minHeight: 70 }]} placeholder="Hi {{username}}! Here are the details…" placeholderTextColor={C.ink3} accessibilityLabel="Message" />
            {pages.length ? (
              <View style={st.chips}>
                <Chip label="No link" selected={!editing.page_id} onPress={() => setEditing({ ...editing, page_id: null })} />
                {pages.map((p) => <Chip key={p.id} label={p.title} selected={editing.page_id === p.id} onPress={() => setEditing({ ...editing, page_id: p.id })} />)}
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Button small title="Save" onPress={saveRule} style={{ flex: 1 }} />
              {editing.id ? <Button small kind="danger" title="Delete" onPress={async () => { await api(`/api/social/rules/${editing.id}`, { method: 'DELETE' }); setEditing(null); load(); }} /> : null}
              <Button small kind="ghost" title="Cancel" onPress={() => setEditing(null)} />
            </View>
          </View>
        ) : (
          <Button small kind="secondary" icon="plus" title="New auto-DM" onPress={() => setEditing({ keywords: 'TOUR' as unknown as string[], message: 'Hi {{username}}! Thanks for asking. Here are the details:', active: true })} />
        )}
      </Section>

      {dms.length ? (
        <Section title="Recent DMs">
          <View style={st.group}>
            {dms.slice(0, 10).map((d, i) => (
              <View key={d.comment_id} style={[st.row, i < Math.min(10, dms.length) - 1 && st.line]}>
                <View style={{ flex: 1 }}>
                  <Text style={st.rowTitle}>@{d.author ?? 'someone'} <Text style={st.rowSub}>commented “{d.text}”</Text></Text>
                  <Text style={st.rowSub}>{ago(d.created_at)}{d.error ? ` · ${d.error}` : ''}</Text>
                </View>
                <Pill label={d.status === 'sent' ? 'Sent' : d.status === 'failed' ? 'Failed' : d.status === 'skipped' ? 'Skipped' : 'Sending'} color={d.status === 'sent' ? '#fff' : C.ink2} bg={d.status === 'sent' ? C.accent : C.fill} />
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      <Section title={`Scheduled${scheduled.length ? ` · ${scheduled.length}` : ''}`}>
        <View style={st.group}>
          {scheduled.map((p, i) => <PostRow key={p.id} p={p} last={i === scheduled.length - 1} onCancel={async () => { await api(`/api/social/posts/${p.id}`, { method: 'DELETE' }).catch((e) => Alert.alert('Couldn’t cancel', e.message)); load(); }} />)}
          {!scheduled.length ? <View style={st.row}><Text style={st.rowSub}>Nothing scheduled. Tap Post on any design or reel.</Text></View> : null}
        </View>
      </Section>

      {recent.length ? (
        <Section title="Posted">
          <View style={st.group}>{recent.map((p, i) => <PostRow key={p.id} p={p} last={i === recent.length - 1} />)}</View>
        </Section>
      ) : null}
    </ScrollView>
  );
}

function PostRow({ p, last, onCancel }: { p: SocialPost; last: boolean; onCancel?: () => void }) {
  const s = STATUS[p.status];
  const url = p.results?.find((r) => r.platformPostUrl)?.platformPostUrl;
  return (
    <View style={[st.row, !last && st.line]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={st.rowTitle} numberOfLines={1}>{KIND[p.kind]} · {p.caption.split('\n')[0] || 'No caption'}</Text>
        <Text style={st.rowSub}>{p.scheduled_at && p.status === 'scheduled' ? new Date(p.scheduled_at).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : ago(p.created_at)}{p.error ? ` · ${p.error}` : ''}</Text>
      </View>
      {url ? <Button small kind="ghost" title="View" onPress={() => Linking.openURL(url)} /> : null}
      {onCancel ? <Button small kind="ghost" title="Cancel" onPress={onCancel} /> : null}
      <Pill label={s.label} color={s.color} bg={s.bg} />
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={st.sec}>{title}</Text>
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 24, paddingBottom: 60, width: '100%', maxWidth: 720, alignSelf: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  lead: { fontSize: 15, color: C.ink2, lineHeight: 21 },
  title: { fontFamily: SERIF, fontSize: 28, color: C.ink },
  sec: { fontSize: 13, fontWeight: '700', color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.8 },
  hint: { fontSize: 13, color: C.ink3, lineHeight: 18 },
  warn: { fontSize: 13, color: C.warn, backgroundColor: C.warnBg, padding: 10, borderRadius: 10 },
  group: { backgroundColor: C.card, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  rowTitle: { fontSize: 15, fontWeight: '600', color: C.ink },
  rowSub: { fontSize: 13, color: C.ink2, fontWeight: '400' },
  netDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' },
  netText: { color: '#fff', fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { backgroundColor: C.card, borderRadius: 16, padding: 14, gap: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  label: { fontSize: 13, fontWeight: '600', color: C.ink2 },
  input: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.ink },
});
