import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { Button, Chip, Icon } from '@/components/ui';
import { api, LeadPage, useAuth } from '@/lib/api';
import { checkFairHousing } from '@/lib/fairHousing';
import { imageSource } from '@/lib/files';
import { useInsights } from '@/lib/insights';
import { connectNetwork, NETWORK_LABEL, publish, SocialAccount, SocialPost, takePublishDraft } from '@/lib/social';
import { useStore } from '@/lib/store';

type Kind = SocialPost['kind'];
const pad = (n: number) => String(n).padStart(2, '0');
const at = (days: number, h: number, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(h, m, 0, 0);
  return d;
};
const ymdOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const when = (d: Date) => d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

/** The keyword a caption already asks people to comment or DM, e.g. DM me “TOUR”. */
const keywordIn = (caption: string) => /(?:comment|dm me|message me|reply)\s*[“"']([A-Za-z0-9]{2,20})[”"']/i.exec(caption)?.[1]?.toUpperCase();

export default function Publish() {
  const { reel: reelId, video } = useLocalSearchParams<{ reel?: string; video?: string }>();
  const { data } = useStore();
  const { user } = useAuth();
  const ig = useInsights();
  const draft = useMemo(() => (reelId ? null : takePublishDraft()), [reelId]);
  const reel = data.reels?.find((r) => r.id === reelId);
  const isVideo = !!reelId;
  const images = draft?.images ?? [];
  const [accounts, setAccounts] = useState<SocialAccount[] | null>(null);
  const [available, setAvailable] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [kind, setKind] = useState<Kind>(isVideo ? 'reel' : images.length > 1 ? 'carousel' : 'feed');
  const [caption, setCaption] = useState(reel?.caption ?? draft?.caption ?? '');
  const [whenAt, setWhenAt] = useState<Date | null>(null);
  const [custom, setCustom] = useState({ date: '', time: '' });
  const [dmOn, setDmOn] = useState(!!keywordIn(reel?.caption ?? draft?.caption ?? ''));
  const [dmKey, setDmKey] = useState(keywordIn(reel?.caption ?? draft?.caption ?? '') ?? 'TOUR');
  const [dmMsg, setDmMsg] = useState('Hi {{username}}! Thanks for asking. Here are the details:');
  const [pages, setPages] = useState<LeadPage[]>([]);
  const [pageId, setPageId] = useState<string | undefined>();
  const [quick] = useState(() => [at(0, 19), at(1, 9), at(1, 12), at(2, 18)].filter((d) => d.getTime() > Date.now() + 15 * 60_000));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<SocialPost | null>(null);
  const aiGenerated = isVideo ? !!reel?.scenes.some((s) => s.edited || /staged/i.test(s.sub ?? '')) : !!draft?.aiGenerated;

  useEffect(() => {
    if (!user) return;
    api<{ accounts: SocialAccount[]; available: boolean }>('/api/social/accounts?sync=1')
      .then((r) => {
        setAccounts(r.accounts);
        setAvailable(r.available);
        setPicked(r.accounts.filter((a) => a.active && a.network === 'instagram').map((a) => a.id).slice(0, 1));
      })
      .catch((e) => setErr(e.message));
    api<{ pages: LeadPage[] }>('/api/pages').then((r) => setPages(r.pages.filter((p) => p.active))).catch(() => {});
  }, [user]);

  const best = ig.data?.connected ? ig.data.byDay.filter((r) => r.posts >= 2).sort((a, b) => (b.medianReach ?? 0) - (a.medianReach ?? 0))[0] : undefined;
  const bestDate = useMemo(() => {
    if (!best) return null;
    const target = Number(best.key);
    const d = new Date();
    const add = (target - d.getDay() + 7) % 7 || 7;
    return at(add, 18);
  }, [best]);

  if (!user) return <Center><Text style={st.lead}>Sign in to post from Curbside.</Text><Button title="Sign in" onPress={() => router.replace('/account')} /></Center>;
  if (!isVideo && !images.length) return <Center><Text style={st.lead}>Nothing to post. Open a design or reel and tap Post.</Text></Center>;
  if (done) {
    return (
      <Center>
        <Icon name="checkmark.circle.fill" color={C.accent} size={44} />
        <Text style={st.title}>{done.status === 'scheduled' ? 'Scheduled' : 'Posting now'}</Text>
        <Text style={st.lead}>{done.status === 'scheduled' && done.scheduled_at ? `Goes out ${when(new Date(done.scheduled_at))}.` : 'It will appear on your account in a minute.'}{dmOn ? ` Comments with “${dmKey}” get your DM automatically.` : ''}</Text>
        <Button title="Done" onPress={() => router.back()} />
        <Button kind="ghost" title="See all posts" onPress={() => router.replace('/social')} />
      </Center>
    );
  }

  const igPicked = accounts?.some((a) => picked.includes(a.id) && a.network === 'instagram');
  const flags = checkFairHousing(caption);
  const customDate = custom.date && custom.time ? new Date(`${custom.date}T${custom.time}:00`) : null;
  const scheduleAt = whenAt ?? (customDate && !Number.isNaN(customDate.getTime()) ? customDate : null);

  const go = async () => {
    setErr('');
    if (!picked.length) return setErr('Pick an account.');
    if (scheduleAt && scheduleAt.getTime() < Date.now() + 60_000) return setErr('Pick a time in the future.');
    setBusy(true);
    try {
      const r = await publish({
        accountIds: picked, kind, caption, scheduledAt: scheduleAt?.toISOString(), aiGenerated,
        reelId: isVideo ? reelSourceId(video) : undefined,
        media: isVideo ? undefined : (kind === 'feed' || kind === 'story' ? images.slice(0, 1) : images).map((dataUrl) => ({ dataUrl })),
        source: isVideo ? `reel:${reelId}` : draft?.source,
        dm: dmOn && kind !== 'story' ? { keywords: dmKey.split(',').map((k) => k.trim()).filter(Boolean), message: dmMsg, pageId } : undefined,
      });
      setDone(r.post);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const poster = isVideo ? imageSource(reel?.scenes.find((s) => s.photo)?.photo) : undefined;
  const kinds: [Kind, string][] = isVideo ? [['reel', 'Reel'], ['story', 'Story']] : images.length > 1 ? [['carousel', `Carousel · ${images.length}`], ['feed', 'First slide only'], ['story', 'Story']] : [['feed', 'Feed post'], ['story', 'Story']];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={st.body} keyboardShouldPersistTaps="handled">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {isVideo ? (
            <View style={st.thumbV}>
              {poster ? <Image source={poster} style={StyleSheet.absoluteFill} /> : null}
              <View style={st.playDot}><Icon name="play.fill" color="#fff" size={14} /></View>
            </View>
          ) : (
            images.map((u, i) => <Image key={i} source={{ uri: u }} style={st.thumb} />)
          )}
        </ScrollView>

        <Section title="Post to">
          {accounts == null ? <ActivityIndicator /> : null}
          {accounts?.length ? (
            <View style={st.chips}>
              {accounts.map((a) => (
                <Chip key={a.id} label={`${NETWORK_LABEL[a.network] ?? a.network} · ${a.username ?? a.nickname ?? ''}${a.active ? '' : ' (reconnect)'}`} selected={picked.includes(a.id)} onPress={() => a.active && setPicked(picked.includes(a.id) ? picked.filter((x) => x !== a.id) : [...picked, a.id])} />
              ))}
            </View>
          ) : null}
          {accounts && !available ? <Text style={st.hint}>Posting isn’t set up on this server yet (OUTSTAND_API_KEY).</Text> : null}
          {accounts && available ? (
            <View style={st.chips}>
              {['instagram', 'facebook', 'tiktok'].filter((n) => !accounts.some((a) => a.network === n)).map((n) => (
                <Button key={n} small kind="secondary" icon="plus" title={`Connect ${NETWORK_LABEL[n]}`} onPress={async () => { if (await connectNetwork(n)) setAccounts((await api<{ accounts: SocialAccount[] }>('/api/social/accounts?sync=1')).accounts); }} />
              ))}
            </View>
          ) : null}
        </Section>

        <Section title="As">
          <View style={st.chips}>{kinds.map(([k, l]) => <Chip key={k} label={l} selected={kind === k} onPress={() => setKind(k)} />)}</View>
        </Section>

        {kind !== 'story' ? (
          <Section title="Caption">
            <TextInput value={caption} onChangeText={setCaption} multiline style={[st.input, { minHeight: 120 }]} accessibilityLabel="Caption" />
            <Text style={st.hint}>{caption.length}/2,200</Text>
            {flags.length ? <Text style={st.warn}>Fair housing: “{flags[0].phrase}”. {flags[0].why} Try “{flags[0].tryInstead}”.</Text> : null}
          </Section>
        ) : null}

        <Section title="When">
          <View style={st.chips}>
            <Chip label="Now" selected={!whenAt && !customDate} onPress={() => { setWhenAt(null); setCustom({ date: '', time: '' }); }} />
            {bestDate ? <Chip label={`${DAYS[bestDate.getDay()]} 6 PM · your best day`} selected={whenAt?.getTime() === bestDate.getTime()} onPress={() => setWhenAt(bestDate)} /> : null}
            {quick.map((d) => (
              <Chip key={d.getTime()} label={when(d)} selected={whenAt?.getTime() === d.getTime()} onPress={() => setWhenAt(d)} />
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput value={custom.date} onChangeText={(date) => { setWhenAt(null); setCustom({ ...custom, date }); }} placeholder={ymdOf(at(3, 12))} placeholderTextColor={C.ink3} style={[st.input, { flex: 1.3 }]} accessibilityLabel="Date, year-month-day" />
            <TextInput value={custom.time} onChangeText={(time) => { setWhenAt(null); setCustom({ ...custom, time }); }} placeholder="18:30" placeholderTextColor={C.ink3} style={[st.input, { flex: 1 }]} accessibilityLabel="Time, 24-hour" />
          </View>
          <Text style={st.hint}>{scheduleAt ? `Scheduled for ${when(scheduleAt)}. Up to 30 days ahead.` : 'Posts right away.'}</Text>
        </Section>

        {kind !== 'story' ? (
          <View style={st.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={st.cardTitle}>Auto-DM people who comment</Text>
                <Text style={st.hint}>When someone comments your keyword, Curbside sends them a DM.</Text>
              </View>
              <Switch value={dmOn} onValueChange={setDmOn} trackColor={{ true: C.accent }} accessibilityLabel="Auto-DM" />
            </View>
            {dmOn ? (
              <View style={{ gap: 10 }}>
                <Text style={st.label}>Keyword</Text>
                <TextInput value={dmKey} onChangeText={(t) => setDmKey(t.toUpperCase())} autoCapitalize="characters" style={st.input} accessibilityLabel="Keyword" />
                <Text style={st.label}>Message</Text>
                <TextInput value={dmMsg} onChangeText={setDmMsg} multiline style={[st.input, { minHeight: 70 }]} accessibilityLabel="DM message" />
                {pages.length ? (
                  <>
                    <Text style={st.label}>Add a link</Text>
                    <View style={st.chips}>
                      <Chip label="No link" selected={!pageId} onPress={() => setPageId(undefined)} />
                      {pages.map((p) => <Chip key={p.id} label={p.title} selected={pageId === p.id} onPress={() => setPageId(p.id)} />)}
                    </View>
                  </>
                ) : null}
                <Text style={st.hint}>Tip: say it in the caption, e.g. Comment “{dmKey || 'TOUR'}” and I’ll send the details. Instagram allows one private reply per comment, within 7 days.{igPicked ? '' : ' Works on Instagram and Facebook.'}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {aiGenerated ? <Text style={st.note}>A photo here was changed with AI, so Instagram’s “AI info” label is added automatically, along with the label on the photo.</Text> : null}
        {err ? <Text style={st.err}>{err}</Text> : null}
        <Button title={scheduleAt ? `Schedule for ${when(scheduleAt)}` : 'Post now'} icon="paperplane.fill" onPress={go} loading={busy} disabled={!picked.length} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const reelSourceId = (url?: string) => /\/r\/([0-9a-f-]{36})\.mp4/.exec(url ?? '')?.[1];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <Text style={st.sec}>{title}</Text>
      {children}
    </View>
  );
}

function Center({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14, backgroundColor: C.bg }}>{children}</View>;
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 22, paddingBottom: 60, width: '100%', maxWidth: 680, alignSelf: 'center' },
  title: { fontFamily: SERIF, fontSize: 30, color: C.ink },
  lead: { fontSize: 15, color: C.ink2, textAlign: 'center', lineHeight: 21, maxWidth: 360 },
  sec: { fontSize: 13, fontWeight: '700', color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 110, height: 137, borderRadius: 12, backgroundColor: C.fill },
  thumbV: { width: 110, height: 196, borderRadius: 12, backgroundColor: C.ink, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  playDot: { width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(0,0,0,.55)', alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.ink },
  hint: { fontSize: 12, color: C.ink3, lineHeight: 17 },
  warn: { fontSize: 13, color: C.warn, backgroundColor: C.warnBg, padding: 10, borderRadius: 10 },
  note: { fontSize: 13, color: C.ink2, backgroundColor: C.fill, padding: 12, borderRadius: 12, lineHeight: 18 },
  err: { color: C.danger, fontSize: 14 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cardTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  label: { fontSize: 13, fontWeight: '600', color: C.ink2 },
});

