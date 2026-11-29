import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { Button, Icon, Section, tap } from '@/components/ui';
import { apiEnabled, useAuth } from '@/lib/api';
import { change, compact, connectInstagram, disconnectInstagram, IgPost, Row, syncNow, useInsights } from '@/lib/insights';
import { useStore } from '@/lib/store';

// Single-series charts use one validated hue (dataviz reference palette, slot 1). Text stays in ink.
const BAR = '#257de0';
const BAR_SOFT = '#d6e6f9';

export default function InsightsScreen() {
  const { user } = useAuth();
  const { data: app } = useStore();
  const { data, error, reload, setData } = useInsights();
  const params = useLocalSearchParams<{ instagram?: string; connected?: string }>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (params.instagram === 'connected' || params.connected === 'instagram') {
      const t = setTimeout(reload, 2500);
      return () => clearTimeout(t);
    }
  }, [params.instagram, params.connected, reload]);

  if (!apiEnabled) return <Center text="Insights need the Curbside server in this build." />;
  if (!user) {
    return (
      <ScrollView contentContainerStyle={st.body}>
        <Intro />
        <Button title="Create free account" onPress={() => router.push('/account')} />
      </ScrollView>
    );
  }
  if (!data) return error ? <Center text={error} /> : <Center loading />;

  const connect = async () => {
    setBusy(true);
    try {
      if ((await connectInstagram(data.via)) === 'connected') {
        await new Promise((r) => setTimeout(r, 1500));
        setData(await syncNow(app));
      }
    } catch (e: any) {
      Alert.alert('Couldn’t connect', e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!data.connected) {
    return (
      <ScrollView contentContainerStyle={st.body}>
        <Intro via={data.via} />
        {data.available ? (
          <Button title="Connect Instagram" icon="link" onPress={connect} loading={busy} />
        ) : (
          <Text style={st.fine}>Instagram isn’t set up on this server yet.</Text>
        )}
      </ScrollView>
    );
  }

  const sync = async () => {
    setBusy(true);
    try {
      setData(await syncNow(app));
    } catch (e: any) {
      Alert.alert('Couldn’t refresh', e.message);
    } finally {
      setBusy(false);
    }
  };

  const disconnect = () =>
    Alert.alert('Disconnect Instagram?', 'Curbside deletes your Instagram numbers and stops reading them. You can reconnect any time.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disconnect', style: 'destructive', onPress: async () => { await disconnectInstagram(); reload(); } },
    ]);

  const { account: a, totals: t } = data;
  const empty = !data.recent.length;

  return (
    <ScrollView contentContainerStyle={st.body} refreshControl={<RefreshControl refreshing={busy} onRefresh={sync} />}>
      <View style={st.head}>
        <View style={{ flex: 1 }}>
          <Text style={st.handle}>@{a.username}</Text>
          <Text style={st.sub}>
            {compact(a.followers)} followers{a.followersDelta30 != null ? ` · ${a.followersDelta30 >= 0 ? '+' : ''}${a.followersDelta30} in 30 days` : ''}
          </Text>
        </View>
        <Pressable onPress={sync} hitSlop={10} accessibilityRole="button" accessibilityLabel="Refresh insights" disabled={busy}>
          {busy || data.syncing ? <ActivityIndicator /> : <Icon name="arrow.clockwise" color={C.ink} size={18} />}
        </Pressable>
      </View>
      {a.error ? <Text style={st.err}>Last refresh failed: {a.error}</Text> : null}

      <View style={st.tiles}>
        <Tile label="Reach" value={t.reach} prev={t.reachPrev} />
        <Tile label="Views" value={t.views} prev={t.viewsPrev} />
        <Tile label="Link taps" value={t.linkTaps} prev={t.linkTapsPrev} />
        <Tile label="Accounts engaged" value={t.engaged} prev={t.engagedPrev} />
      </View>
      <Text style={st.fine}>Last 30 days, compared with the 30 days before.</Text>

      {empty ? (
        <Text style={st.lead}>{data.syncing ? 'Pulling your posts from Instagram…' : 'No posts yet. Pull to refresh after you post.'}</Text>
      ) : (
        <>
          {data.insights.length ? (
            <View style={st.findings}>
              <Text style={st.findTitle}>What’s working</Text>
              {data.insights.map((s) => (
                <View key={s} style={st.findRow}>
                  <Icon name="sparkles" color={C.gold} size={12} />
                  <Text style={st.findText}>{s}</Text>
                </View>
              ))}
              <Text style={st.findFoot}>Your weekly plan and Brand Brain use these automatically.</Text>
            </View>
          ) : null}

          <Section title="Typical reach by format">
            <HBars rows={data.byFormat} />
          </Section>

          <Section title="Formulas">
            <Table rows={data.byFormula} />
          </Section>

          <Section title="Typical reach by day posted">
            <DayBars rows={data.byDay} />
          </Section>

          <Section title="Top posts">
            <View style={st.group}>
              {data.top.map((p, i) => <PostRow key={p.id} p={p} last={i === data.top.length - 1} />)}
            </View>
          </Section>
        </>
      )}

      {data.via === 'outstand' ? null : <Text style={st.fine}>Read-only. Curbside never posts or messages from your account. Numbers come from Instagram and refresh every few hours.</Text>}
      {data.via === 'outstand' ? (
        <>
          <Text style={st.fine}>Numbers come from the Instagram account you post with. Instagram can take up to 48 hours to report a new post.</Text>
          <Button small kind="ghost" title="Manage connected accounts" onPress={() => router.push('/social')} />
        </>
      ) : (
        <Button small kind="ghost" title="Disconnect Instagram" onPress={disconnect} />
      )}
    </ScrollView>
  );
}

function Intro({ via }: { via?: 'outstand' | 'instagram' }) {
  return (
    <View style={{ gap: 14 }}>
      <Text style={st.title}>See what actually works for you</Text>
      {[
        'Reach, views, saves and shares for every post',
        'Which formats, formulas and days work best for your audience',
        'Your weekly plan and Brand Brain learn from your real numbers',
      ].map((s) => (
        <View key={s} style={st.findRow}>
          <Icon name="checkmark" color={C.accent} size={14} />
          <Text style={st.lead}>{s}</Text>
        </View>
      ))}
      <Text style={st.fine}>
        {via === 'outstand'
          ? 'Needs an Instagram professional account (Business or Creator, free to switch in Instagram settings). This is the same connection used for posting and auto-DMs, through our posting partner Outstand. Curbside only posts or messages when you ask it to.'
          : 'Needs an Instagram professional account (Business or Creator, free to switch in Instagram settings). Curbside only reads your insights: it can’t post, comment or message.'}
      </Text>
    </View>
  );
}

function Tile({ label, value, prev }: { label: string; value: number | null; prev: number | null }) {
  const d = change(value, prev);
  return (
    <View style={st.tile} accessible accessibilityLabel={`${label} ${compact(value)}${d != null ? `, ${d >= 0 ? 'up' : 'down'} ${Math.abs(d)} percent` : ''}`}>
      <Text style={st.tileNum}>{compact(value)}</Text>
      <Text style={st.tileLabel}>{label}</Text>
      {d != null ? <Text style={st.delta}>{d >= 0 ? '▲' : '▼'} {Math.abs(d)}%</Text> : null}
    </View>
  );
}

function HBars({ rows }: { rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.medianReach ?? 0));
  const [sel, setSel] = useState<string | null>(null);
  return (
    <View style={{ gap: 12 }}>
      {rows.map((r) => (
        <Pressable key={r.key} onPress={() => { tap(); setSel(sel === r.key ? null : r.key); }} style={{ gap: 4 }} accessibilityRole="button" accessibilityLabel={`${r.label}: typical reach ${compact(r.medianReach)} across ${r.posts} posts`}>
          <View style={st.barHead}>
            <Text style={st.barLabel}>{r.label} <Text style={st.barMeta}>· {r.posts} posts</Text></Text>
            <Text style={st.barVal}>{compact(r.medianReach)}</Text>
          </View>
          <View style={st.track}>
            <View style={[st.hbar, { width: `${Math.max(2, ((r.medianReach ?? 0) / max) * 100)}%` }]} />
          </View>
          {sel === r.key ? <Text style={st.tip}>{r.savesPer1k ?? '–'} saves and {r.sharesPer1k ?? '–'} shares per 1,000 reached</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

function DayBars({ rows }: { rows: Row[] }) {
  const max = Math.max(1, ...rows.map((r) => r.medianReach ?? 0));
  const best = rows.reduce<Row | null>((b, r) => ((r.medianReach ?? 0) > (b?.medianReach ?? -1) ? r : b), null);
  const [sel, setSel] = useState<string | null>(null);
  const shown = rows.find((r) => r.key === sel) ?? best;
  const H = 110;
  return (
    <View style={{ gap: 8 }}>
      {shown ? <Text style={st.tip}>{shown.label}: typical reach {compact(shown.medianReach)} across {shown.posts} post{shown.posts === 1 ? '' : 's'}</Text> : null}
      <View style={[st.cols, { height: H + 22 }]}>
        {rows.map((r) => {
          const h = Math.max(3, ((r.medianReach ?? 0) / max) * H);
          return (
            <Pressable key={r.key} onPress={() => { tap(); setSel(r.key); }} style={st.col} accessibilityRole="button" accessibilityLabel={`${r.label}: typical reach ${compact(r.medianReach)}`}>
              <View style={{ height: H, justifyContent: 'flex-end', width: '100%', alignItems: 'center' }}>
                <View style={[st.vbar, { height: h, backgroundColor: shown?.key === r.key ? BAR : BAR_SOFT }]} />
              </View>
              <Text style={st.colLabel}>{r.label.slice(0, 3)}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Table({ rows }: { rows: Row[] }) {
  return (
    <View style={st.group}>
      <View style={[st.tr, st.line]}>
        <Text style={[st.th, { flex: 2.4, textAlign: 'left' }]}>Formula</Text>
        <Text style={st.th}>Posts</Text>
        <Text style={st.th}>Reach</Text>
        <Text style={st.th}>Saves/1K</Text>
      </View>
      {rows.map((r, i) => (
        <View key={r.key} style={[st.tr, i < rows.length - 1 && st.line]}>
          <Text style={[st.td, { flex: 2.4, fontWeight: '600', textAlign: 'left' }]} numberOfLines={2}>{r.label}</Text>
          <Text style={st.td}>{r.posts}</Text>
          <Text style={st.td}>{compact(r.medianReach)}</Text>
          <Text style={st.td}>{r.savesPer1k ?? '–'}</Text>
        </View>
      ))}
    </View>
  );
}

function PostRow({ p, last }: { p: IgPost; last: boolean }) {
  return (
    <Pressable onPress={() => Linking.openURL(p.permalink)} style={[st.post, !last && st.line]} accessibilityRole="link" accessibilityLabel={`Open post: ${p.caption.slice(0, 40)}`}>
      {p.thumbnail ? <Image source={{ uri: p.thumbnail }} style={st.thumb} /> : <View style={[st.thumb, { backgroundColor: C.fill }]} />}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={st.postCap} numberOfLines={2}>{p.caption || '(no caption)'}</Text>
        <Text style={st.postMeta}>{p.format} · {p.formula}{p.made ? ' · Made in Curbside' : ''}</Text>
        <Text style={st.postNums}>{compact(p.reach)} reached · {compact(p.saved)} saves · {compact(p.shares)} shares</Text>
      </View>
    </Pressable>
  );
}

function Center({ text, loading }: { text?: string; loading?: boolean }) {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>{loading ? <ActivityIndicator /> : <Text style={st.lead}>{text}</Text>}</View>;
}


const st = StyleSheet.create({
  body: { padding: 20, gap: 18, paddingBottom: 60 },
  title: { fontFamily: SERIF, fontSize: 30, color: C.ink, letterSpacing: -0.4 },
  lead: { flex: 1, fontSize: 15, color: C.ink2, lineHeight: 21 },
  fine: { fontSize: 12, color: C.ink3, lineHeight: 17 },
  err: { color: C.danger, fontSize: 13 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  handle: { fontFamily: SERIF, fontSize: 28, color: C.ink },
  sub: { color: C.ink2, fontSize: 14 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { flexBasis: '47%', flexGrow: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, gap: 2 },
  tileNum: { fontFamily: SERIF, fontSize: 30, color: C.ink },
  tileLabel: { fontSize: 13, color: C.ink2 },
  delta: { fontSize: 12, color: C.ink, fontWeight: '600', marginTop: 2 },
  findings: { backgroundColor: C.ink, borderRadius: 18, padding: 16, gap: 10 },
  findTitle: { fontFamily: SERIF, fontSize: 22, color: '#fff' },
  findRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  findText: { flex: 1, color: '#fff', fontSize: 14, lineHeight: 20 },
  findFoot: { color: '#A3A8B0', fontSize: 12 },
  barHead: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { fontSize: 14, color: C.ink, fontWeight: '600' },
  barMeta: { color: C.ink3, fontWeight: '400' },
  barVal: { fontSize: 14, color: C.ink, fontWeight: '600' },
  track: { height: 16, justifyContent: 'center' },
  hbar: { height: 14, backgroundColor: BAR, borderTopRightRadius: 4, borderBottomRightRadius: 4 },
  tip: { fontSize: 13, color: C.ink2 },
  cols: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  vbar: { width: 22, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  colLabel: { fontSize: 12, color: C.ink2, fontWeight: '600' },
  group: { backgroundColor: C.card, borderRadius: 16, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  tr: { flexDirection: 'row', paddingHorizontal: 14, paddingVertical: 11, gap: 8 },
  th: { flex: 1, fontSize: 11, fontWeight: '700', color: C.ink3, textTransform: 'uppercase', letterSpacing: 0.5, textAlign: 'right' },
  td: { flex: 1, fontSize: 14, color: C.ink, textAlign: 'right' },
  post: { flexDirection: 'row', gap: 12, padding: 12, alignItems: 'center' },
  thumb: { width: 54, height: 68, borderRadius: 8 },
  postCap: { fontSize: 14, color: C.ink, fontWeight: '500' },
  postMeta: { fontSize: 12, color: C.ink3 },
  postNums: { fontSize: 13, color: C.ink2 },
});
