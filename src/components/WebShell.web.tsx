// Desktop web workspace: left rail, contextual sidebar, section tabs over the main content,
// a right "Today" panel and a status bar. Phones and narrow windows keep the tab app unchanged.
import { Href, router, usePathname } from 'expo-router';
import { type ReactNode, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { API_BASE, api, Lead, useAuth } from '@/lib/api';
import { imageSource } from '@/lib/files';
import { dayLabel, money, today } from '@/lib/format';
import { compact, useInsights } from '@/lib/insights';
import { RAIL, RIGHT, SIDE, useShell } from '@/lib/layout';
import { ago } from '@/lib/leads';
import { useStore } from '@/lib/store';
import { useCloud } from '@/lib/sync';
import { KIND_LABEL, STATUS_LABEL } from '@/lib/types';

// ---------- navigation model ----------
type Tab = { label: string; href: string; match: RegExp };
type Group = { key: string; label: string; icon: keyof typeof ICONS; tabs: Tab[]; also?: RegExp };

const GROUPS: Group[] = [
  { key: 'home', label: 'Home', icon: 'home', also: /^\/listing\//, tabs: [
    { label: 'Listings', href: '/', match: /^\/$|^\/listing\// },
    { label: 'Plan', href: '/plan', match: /^\/plan/ },
  ] },
  { key: 'create', label: 'Create', icon: 'grid', also: /^\/(studio|publish)/, tabs: [
    { label: 'Templates', href: '/create', match: /^\/create|^\/studio|^\/publish/ },
    { label: 'Brand kit', href: '/brand', match: /^\/brand$/ },
    { label: 'Brand Brain', href: '/brain', match: /^\/brain/ },
  ] },
  { key: 'leads', label: 'Leads', icon: 'users', also: /^\/(page|lead)\//, tabs: [
    { label: 'Leads & lead pages', href: '/leads', match: /^\/leads|^\/page\/|^\/lead\// },
  ] },
  { key: 'social', label: 'Social', icon: 'chart', tabs: [
    { label: 'Insights', href: '/insights', match: /^\/insights/ },
    { label: 'Posting & auto-DMs', href: '/social', match: /^\/social/ },
    { label: 'Monthly report', href: '/report', match: /^\/report/ },
  ] },
  { key: 'settings', label: 'Settings', icon: 'gear', also: /^\/(account|legal)/, tabs: [
    { label: 'Settings', href: '/settings', match: /^\/settings/ },
    { label: 'Account', href: '/account', match: /^\/account/ },
    { label: 'Privacy', href: '/legal/privacy', match: /^\/legal\/privacy/ },
    { label: 'Terms', href: '/legal/terms', match: /^\/legal\/terms/ },
  ] },
];

const groupFor = (path: string) => GROUPS.find((g) => g.tabs.some((t) => t.match.test(path)) || g.also?.test(path)) ?? GROUPS[0];
const go = (href: string) => router.navigate(href as Href);

// ---------- icons (inline SVG on web; stroke icons in the Lucide style) ----------
const ICONS = {
  home: ['M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z'],
  grid: ['M4 4h7v7H4z', 'M13 4h7v7h-7z', 'M4 13h7v7H4z', 'M13 13h7v7h-7z'],
  users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  chart: ['M3 3v18h18', 'M8 16v-3', 'M13 16V9', 'M18 16V5'],
  gear: ['M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0', 'M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1'],
  plus: ['M12 5v14M5 12h14'],
  chevron: ['m9 18 6-6-6-6'],
  spark: ['M12 3v4M12 17v4M3 12h4M17 12h4M6.3 6.3l2.5 2.5M15.2 15.2l2.5 2.5M6.3 17.7l2.5-2.5M15.2 8.8l2.5-2.5'],
};

function Svg({ name, size = 20, color = C.ink }: { name: keyof typeof ICONS; size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {ICONS[name].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

// ---------- shell ----------
export function WebShell({ children }: { children: ReactNode }) {
  const mode = useShell();
  const path = usePathname();
  if (mode === 'none') return children;
  const group = groupFor(path);
  return (
    <View style={st.root}>
      <View style={st.row}>
        <Rail active={group.key} />
        <Sidebar group={group.key} />
        <View style={st.main}>
          <View style={st.tabs} accessibilityRole="tablist">
            {group.tabs.map((t) => {
              const on = t.match.test(path);
              return (
                <Pressable key={t.href} onPress={() => go(t.href)} style={[st.tab, on && st.tabOn]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
                  <Text style={[st.tabText, on && st.tabTextOn]}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={st.content}>{children}</View>
        </View>
        {mode === 'full' ? <RightPanel /> : null}
      </View>
      <BottomBar />
    </View>
  );
}

function Rail({ active }: { active: string }) {
  const { data } = useStore();
  const hs = imageSource(data.brand.headshot);
  return (
    <View style={st.rail}>
      <Text style={st.logo}>C</Text>
      {GROUPS.map((g) => {
        const on = g.key === active;
        return (
          <Pressable key={g.key} onPress={() => go(g.tabs[0].href)} style={[st.railBtn, on && st.railBtnOn]} accessibilityRole="link" accessibilityLabel={g.label}>
            <Svg name={g.icon} color={on ? C.accent : C.ink2} />
            <Text style={[st.railLabel, on && { color: C.accent }]}>{g.label}</Text>
          </Pressable>
        );
      })}
      <View style={{ flex: 1 }} />
      <Pressable onPress={() => go('/account')} accessibilityRole="link" accessibilityLabel="Account" style={[st.avatar, { backgroundColor: data.brand.color }]}>
        {hs ? <Image source={hs} style={st.avatar} /> : <Text style={st.avatarText}>{(data.brand.name || '?').slice(0, 1).toUpperCase()}</Text>}
      </Pressable>
    </View>
  );
}

// ---------- sidebar: what you'd pick from in this section ----------
type Item = { key: string; title: string; sub: string; image?: string | null; initial?: string; href: string };

function Sidebar({ group }: { group: string }) {
  const path = usePathname();
  const { data } = useStore();
  const { user, signOut } = useAuth();
  const cloud = useCloud();
  const { data: ins } = useInsights();
  const [leads, setLeads] = useState<Lead[] | null>(null);

  useEffect(() => {
    if (group !== 'leads' || !user) return;
    let live = true;
    api<{ leads: Lead[] }>('/api/leads').then((r) => live && setLeads(r.leads)).catch(() => {});
    return () => {
      live = false;
    };
  }, [group, user, path]);

  let head: { label: string; href: string };
  let title: string;
  let items: Item[] = [];
  let empty = '';
  if (group === 'home') {
    title = 'Listings';
    head = { label: 'New listing', href: '/listing/new' };
    items = data.listings.map((l) => ({ key: l.id, title: l.address || 'Untitled listing', sub: `${money(l.price)} · ${STATUS_LABEL[l.status]}`, image: l.photos[0], href: `/listing/${l.id}` }));
    empty = 'No listings yet.';
  } else if (group === 'create') {
    title = 'Your designs';
    head = { label: 'Browse templates', href: '/create' };
    items = [
      ...(data.reels ?? []).map((r) => ({ key: r.id, title: r.name, sub: 'Reel', initial: '▶', href: `/reel/${r.id}` })),
      ...(data.designs ?? []).map((d) => ({ key: d.id, title: d.name, sub: d.format.replace(/_/g, ' '), initial: d.name.slice(0, 1), href: `/design/${d.id}` })),
    ];
    empty = 'Designs and reels you make show up here.';
  } else if (group === 'leads') {
    title = 'Recent leads';
    head = { label: 'New lead page', href: '/page/new' };
    items = (leads ?? []).slice(0, 30).map((l) => ({ key: l.id, title: l.name || l.email || 'Lead', sub: `${l.page_title ?? 'Lead page'} · ${ago(l.created_at)}`, initial: (l.name || l.email || '?').slice(0, 1).toUpperCase(), href: `/lead/${l.id}` }));
    empty = user ? (leads ? 'No leads yet. Share a lead page to start.' : 'Loading…') : 'Sign in to collect leads.';
  } else if (group === 'social') {
    title = 'Recent posts';
    head = { label: 'Connect accounts', href: '/social' };
    items = ins?.connected ? ins.recent.slice(0, 20).map((p) => ({ key: p.id, title: p.caption.split('\n')[0] || p.format, sub: `${p.format} · ${compact(p.reach)} reached`, image: p.thumbnail, initial: p.format.slice(0, 1), href: '/insights' })) : [];
    empty = 'Connect Instagram to see how each post did.';
  } else {
    title = 'Settings';
    head = { label: 'Brand kit', href: '/brand' };
    items = [
      { key: 'brand', title: 'Brand kit', sub: 'Name, colors, headshot, logo', initial: 'B', href: '/brand' },
      { key: 'brain', title: 'Brand Brain', sub: 'Your voice and audience', initial: 'V', href: '/brain' },
      { key: 'social', title: 'Posting & auto-DMs', sub: 'Connected accounts and DM rules', initial: 'P', href: '/social' },
      { key: 'account', title: 'Account', sub: user?.email ?? 'Not signed in', initial: 'A', href: '/account' },
      { key: 'privacy', title: 'Privacy Policy', sub: 'What we keep and why', initial: 'P', href: '/legal/privacy' },
      { key: 'terms', title: 'Terms of Use', sub: 'The rules', initial: 'T', href: '/legal/terms' },
      { key: 'signout', title: 'Sign out', sub: 'Your work stays saved in your account', initial: '↩', href: '#signout' },
    ];
  }

  return (
    <View style={st.side}>
      <Text style={st.sideTitle}>{title}</Text>
      <Pressable onPress={() => go(head.href)} style={st.sideHead} accessibilityRole="button">
        <Svg name="plus" size={16} color={C.accent} />
        <Text style={st.sideHeadText}>{head.label}</Text>
        <Svg name="chevron" size={16} color={C.ink3} />
      </Pressable>
      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        {items.length ? (
          items.map((it) => {
            const src = imageSource(it.image ?? undefined);
            const on = path === it.href && group !== 'social';
            return (
              <Pressable key={it.key} onPress={() => (it.href === '#signout' ? cloud.flush().catch(() => {}).then(signOut) : go(it.href))} style={({ hovered }: any) => [st.item, (on || hovered) && st.itemOn]} accessibilityRole="link" accessibilityLabel={it.title}>
                <View style={st.dot}>{src ? <Image source={src} style={st.dot} /> : <Text style={st.dotText}>{it.initial ?? '•'}</Text>}</View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={st.itemTitle} numberOfLines={1}>{it.title}</Text>
                  <Text style={st.itemSub} numberOfLines={1}>{it.sub}</Text>
                </View>
              </Pressable>
            );
          })
        ) : (
          <Text style={st.sideEmpty}>{empty}</Text>
        )}
      </ScrollView>
    </View>
  );
}

// ---------- right panel: today at a glance ----------
function RightPanel() {
  const { data } = useStore();
  const { data: ins } = useInsights();
  const t = today();
  const queue = data.posts.filter((p) => p.status === 'draft').sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor)).slice(0, 4);
  const latest = data.listings[0];
  const photo = imageSource(latest?.photos[0]);
  const byId = new Map(data.listings.map((l) => [l.id, l]));

  return (
    <ScrollView style={st.right} contentContainerStyle={{ padding: 18, gap: 18 }}>
      <View>
        <Text style={st.rightTitle}>Today</Text>
        <Text style={st.rightSub}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
      </View>

      <View style={st.card}>
        <Text style={st.cardTitle}>Up next</Text>
        {queue.length ? (
          queue.map((p) => (
            <Pressable key={p.id} onPress={() => go(`/post/${p.id}`)} style={st.cardRow} accessibilityRole="link">
              <View style={[st.bullet, p.scheduledFor <= t && { backgroundColor: C.accent, borderColor: C.accent }]} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={st.rowTitle} numberOfLines={1}>{KIND_LABEL[p.kind]}</Text>
                <Text style={st.rowSub} numberOfLines={1}>{p.scheduledFor <= t ? 'Ready today' : dayLabel(p.scheduledFor)} · {byId.get(p.listingId)?.address ?? ''}</Text>
              </View>
            </Pressable>
          ))
        ) : (
          <Text style={st.rowSub}>Nothing scheduled. Add a listing to get a week of posts.</Text>
        )}
      </View>

      {latest ? (
        <View>
          <Text style={st.label}>Latest listing</Text>
          <Pressable onPress={() => go(`/listing/${latest.id}`)} accessibilityRole="link" accessibilityLabel={latest.address}>
            {photo ? <Image source={photo} style={st.photo} /> : <View style={[st.photo, { backgroundColor: C.fill }]} />}
            <Text style={[st.rowTitle, { marginTop: 8 }]} numberOfLines={1}>{latest.address}</Text>
            <Text style={st.rowSub}>{money(latest.price)} · {STATUS_LABEL[latest.status]}</Text>
          </Pressable>
        </View>
      ) : null}

      <View>
        <Text style={st.label}>Instagram, last 30 days</Text>
        {ins?.connected ? (
          <Pressable onPress={() => go('/insights')} style={{ gap: 10 }} accessibilityRole="link">
            <Stat label="Reach" value={compact(ins.totals.reach)} />
            <Stat label="Link taps" value={compact(ins.totals.linkTaps)} />
            <Stat label="Followers" value={`${compact(ins.account.followers)}${ins.account.followersDelta30 ? ` (${ins.account.followersDelta30 > 0 ? '+' : ''}${ins.account.followersDelta30})` : ''}`} />
            {ins.insights[0] ? <Text style={st.tip}>✦ {ins.insights[0]}</Text> : null}
          </Pressable>
        ) : (
          <Pressable onPress={() => go('/insights')} style={st.cardRow} accessibilityRole="link">
            <View style={st.bullet} />
            <Text style={st.rowSub}>Connect Instagram to see what’s working</Text>
          </Pressable>
        )}
      </View>

      <View style={{ gap: 4 }}>
        <Text style={st.label}>Quick actions</Text>
        {[
          ['New listing', '/listing/new'],
          ['New reel or post', '/create'],
          ['New lead page', '/page/new'],
        ].map(([l, h]) => (
          <Pressable key={h} onPress={() => go(h)} style={st.cardRow} accessibilityRole="link">
            <View style={st.bullet} />
            <Text style={st.rowTitle}>{l}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const Stat = ({ label, value }: { label: string; value: string }) => (
  <View style={st.stat}>
    <Text style={st.rowSub}>{label}</Text>
    <Text style={st.statValue}>{value}</Text>
  </View>
);

// ---------- bottom bar ----------
type Health = { ok: boolean; ai: boolean; posting: boolean; instagram: boolean };

function BottomBar() {
  const { user } = useAuth();
  const [h, setH] = useState<Health | null | 'down'>(null);
  useEffect(() => {
    if (!API_BASE) return;
    let live = true;
    fetch(`${API_BASE}/health`).then((r) => r.json()).then((j) => live && setH(j)).catch(() => live && setH('down'));
    return () => {
      live = false;
    };
  }, []);
  const flags: [string, boolean | null][] = !API_BASE
    ? [['Offline mode', null]]
    : h === 'down'
      ? [['Server unreachable', false]]
      : [['Server', h ? h.ok : null], ['AI', h ? h.ai : null], ['Posting', h ? h.posting : null], ['Insights', h ? h.instagram : null]];
  return (
    <View style={st.bottom}>
      <View style={st.flags}>
        {flags.map(([l, on]) => (
          <View key={l} style={st.flag}>
            <View style={[st.flagDot, { backgroundColor: on == null ? C.ink3 : on ? '#2f9e5b' : C.danger }]} />
            <Text style={st.bottomText}>{l}</Text>
          </View>
        ))}
      </View>
      <View style={st.flags}>
        <Text style={st.bottomText}>{user ? user.email : 'Not signed in'}</Text>
        <Pressable onPress={() => go('/legal/privacy')}><Text style={st.bottomLink}>Privacy</Text></Pressable>
        <Pressable onPress={() => go('/legal/terms')}><Text style={st.bottomLink}>Terms</Text></Pressable>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  row: { flex: 1, flexDirection: 'row', minHeight: 0 },
  rail: { width: RAIL, borderRightWidth: 1, borderRightColor: C.line, backgroundColor: C.card, alignItems: 'center', paddingVertical: 14, gap: 6 },
  logo: { fontFamily: SERIF, fontSize: 26, color: C.accent, marginBottom: 10 },
  railBtn: { width: 54, paddingVertical: 8, borderRadius: 12, alignItems: 'center', gap: 3 },
  railBtnOn: { backgroundColor: C.accentSoft },
  railLabel: { fontSize: 10, fontWeight: '600', color: C.ink2 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  side: { width: SIDE, borderRightWidth: 1, borderRightColor: C.line, backgroundColor: C.card, paddingHorizontal: 12, paddingTop: 16 },
  sideTitle: { fontFamily: SERIF, fontSize: 20, color: C.ink, paddingHorizontal: 6, marginBottom: 12 },
  sideHead: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.fill, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10 },
  sideHeadText: { flex: 1, fontWeight: '600', color: C.ink, fontSize: 14 },
  sideEmpty: { color: C.ink3, fontSize: 13, paddingHorizontal: 6, paddingTop: 6, lineHeight: 18 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 10 },
  itemOn: { backgroundColor: C.bg },
  dot: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  dotText: { color: C.ink2, fontWeight: '700', fontSize: 13 },
  itemTitle: { fontSize: 14, fontWeight: '600', color: C.ink },
  itemSub: { fontSize: 12, color: C.ink3, marginTop: 1 },
  main: { flex: 1, minWidth: 0 },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.line, backgroundColor: C.card, paddingHorizontal: 12 },
  tab: { paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: { borderBottomColor: C.accent },
  tabText: { fontSize: 14, fontWeight: '600', color: C.ink2 },
  tabTextOn: { color: C.ink },
  content: { flex: 1, minHeight: 0 },
  right: { width: RIGHT, flexGrow: 0, borderLeftWidth: 1, borderLeftColor: C.line, backgroundColor: C.card },
  rightTitle: { fontFamily: SERIF, fontSize: 22, color: C.ink },
  rightSub: { fontSize: 13, color: C.ink3, marginTop: 2 },
  card: { borderWidth: 1, borderColor: C.line, borderRadius: 14, padding: 14, gap: 4 },
  cardTitle: { fontSize: 13, fontWeight: '700', color: C.ink, marginBottom: 4 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  bullet: { width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: C.ink3 },
  rowTitle: { fontSize: 14, fontWeight: '600', color: C.ink },
  rowSub: { fontSize: 12, color: C.ink2 },
  label: { fontSize: 12, fontWeight: '700', color: C.ink3, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 8 },
  photo: { width: '100%', height: 168, borderRadius: 12 },
  stat: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  statValue: { fontSize: 16, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  tip: { fontSize: 12, color: C.ink2, lineHeight: 17, backgroundColor: C.bg, padding: 10, borderRadius: 10 },
  bottom: { height: 34, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  flags: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  flag: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  flagDot: { width: 7, height: 7, borderRadius: 4 },
  bottomText: { fontSize: 12, color: C.ink2 },
  bottomLink: { fontSize: 12, color: C.ink2, textDecorationLine: 'underline' },
});
