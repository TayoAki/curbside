import AsyncStorage from '@react-native-async-storage/async-storage';

import { brainFacts } from './ai';
import { api, sessionToken } from './api';
import { Design, instantiate } from './design';
import { addDays, shortMoney, streetOnly, today } from './format';
import { templateById, TEMPLATES } from './templates';
import type { AppData, Listing } from './types';

export type PlanItem = { date: string; template_id: string; listing_id: string; hook: string; why: string; goal: 'reach' | 'trust' | 'leads' };
export type WeekPlan = { theme: string; focus: string; items: PlanItem[]; story: { idea: string; template_id: string }; source: 'ai' | 'local'; weekStart: string };
export type MonthReport = {
  headline: string; summary: string; wins: string[]; next: string[];
  numbers: { posts: number; designs: number; listings: number; leads: number; leadsByPage?: Record<string, number>; instagram?: { followers: number | null; followersDelta30: number | null; reach: number | null; reachPrev: number | null; linkTaps: number | null } };
  source: 'ai' | 'local';
};

const KEY = 'curbside:strategy:v1';

/** Plans cover the next 7 days from the day they are made (a rolling week). */
export function weekStart(d = today()) {
  return d;
}
/** A cached plan is still good while it has at least 3 days left. */
const stillFresh = (p?: WeekPlan) => !!p && p.weekStart >= addDays(today(), -4) && p.weekStart <= today();

const activeListings = (data: AppData) => data.listings.filter((l) => l.status !== 'sold');

/** Recently made posts and designs, newest first, as { template, date, listingId }. */
function history(data: AppData) {
  const fromDesigns = (data.designs ?? []).map((d) => ({ template: d.templateId ?? d.name, date: d.updatedAt.slice(0, 10), listingId: d.listingId ?? '', status: 'made' }));
  const fromPosts = data.posts.map((p) => ({ template: p.kind, date: p.postedAt ?? p.scheduledFor, listingId: p.listingId, status: p.status }));
  return [...fromDesigns, ...fromPosts].sort((a, b) => b.date.localeCompare(a.date));
}

/** Offline plan: the same rules the AI strategist follows, without the AI. */
export function localWeek(data: AppData, start = weekStart(), now = today()): WeekPlan {
  const listings = activeListings(data);
  const recent = new Set(history(data).filter((h) => h.date >= addDays(now, -7)).map((h) => h.template));
  const city = data.brand.market || listings[0]?.city || 'town';
  const fresh = (ids: string[]) => ids.find((id) => !recent.has(id) && templateById(id)) ?? ids.find((id) => templateById(id))!;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).filter((d) => d >= now);
  const slots = days.length >= 5 ? [days[0], days[1], days[2], days[3], days[4]] : days;
  const L = listings[0];
  const L2 = listings[1] ?? L;
  const items: PlanItem[] = [];
  const push = (template_id: string, listing?: Listing, hook = '', why = '', goal: PlanItem['goal'] = 'reach') => {
    const date = slots[items.length];
    if (date) items.push({ date, template_id, listing_id: listing?.id ?? '', hook, why, goal });
  };
  if (L) push(fresh(['whatx', 'jl-carousel', 'guess']), L, `What ${shortMoney(L.price)} gets you in ${L.city || city}`, 'Price-point carousels are the most shared listing format.', 'reach');
  push(fresh(['weekend', 'spot', 'coffee-guide', 'date-spots']), undefined, `${city} this weekend`, 'A local post between listings keeps you the go-to agent for the area.', 'trust');
  push(fresh(['lm-guide', 'lm-value', 'lm-checklist', 'lm-quiz']), undefined, 'Free guide, link in bio', 'Promote a lead page once a week so followers become leads.', 'leads');
  if (L2) push(fresh(['guess', 'details-boxes', 'jl-arch']), L2, L2 === L ? 'Guess the price' : `${streetOnly(L2.address)}`, 'Guess-the-price posts get the most comments.', 'reach');
  push(fresh(['myth', 'tip', 'never', 'checklist', 'seller-five']), undefined, '', 'Myth and tip posts get saved, which keeps them circulating.', 'trust');
  if (!L) push(fresh(['meet', 'testimonial', 'process']), undefined, '', 'With no active listing, show people who you are and how you work.', 'trust');
  return {
    theme: L ? `${streetOnly(L.address)} plus a free guide` : 'Build trust and collect leads',
    focus: L
      ? 'One price-point post for reach, a local post and a tip for trust, and one lead page promo so the attention turns into leads.'
      : 'No active listing this week, so lean on local and authority posts and promote a lead page.',
    items,
    story: { idea: L ? `Poll your followers: guess the price of ${streetOnly(L.address)}, then reveal it tomorrow.` : `Ask: “What’s your favorite spot in ${city}?” with a question sticker.`, template_id: L ? 'story-poll' : 'story-qa' },
    source: 'local',
    weekStart: start,
  };
}

async function readCache(): Promise<{ week?: WeekPlan; month?: MonthReport & { month: string } }> {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) || '{}');
  } catch {
    return {};
  }
}
async function writeCache(patch: object) {
  const c = await readCache();
  await AsyncStorage.setItem(KEY, JSON.stringify({ ...c, ...patch })).catch(() => {});
}

export async function cachedWeek(): Promise<WeekPlan | undefined> {
  const c = await readCache();
  return stillFresh(c.week) ? c.week : undefined;
}

const payload = (data: AppData) => ({
  brand: { name: data.brand.name, market: data.brand.market, brain: brainFacts(data.brand) },
  listings: activeListings(data).map((l) => ({ id: l.id, address: l.address, city: l.city, price: l.price, beds: l.beds, baths: l.baths, status: l.status, openHouse: l.openHouse, highlights: l.highlights, photos: l.photos.length })),
  posts: history(data).slice(0, 40),
  templates: TEMPLATES.filter((t) => t.format !== 'story' || t.id.startsWith('story-')).map((t) => ({ id: t.id, name: t.name, category: t.category })),
});

/** AI plan when signed in and AI is allowed; otherwise (or on any error) the local plan. */
export async function getWeek(data: AppData, { refresh = false, useAi = false } = {}): Promise<WeekPlan> {
  const start = weekStart();
  if (!refresh) {
    const c = await cachedWeek();
    if (c && (c.source === 'ai' || !useAi)) return c;
  }
  let plan: WeekPlan = localWeek(data, start);
  if (useAi && sessionToken()) {
    try {
      const r = await api<Omit<WeekPlan, 'source' | 'weekStart'>>('/api/strategy/week', { body: { ...payload(data), weekStart: start, today: today(), refresh }, timeoutMs: 90_000 });
      if (r.items?.length) plan = { ...r, source: 'ai', weekStart: start };
    } catch {}
  }
  await writeCache({ week: plan });
  return plan;
}

export async function getMonth(data: AppData, { useAi = false, refresh = false } = {}): Promise<MonthReport> {
  const month = today().slice(0, 7);
  const since = addDays(today(), -30);
  const h = history(data).filter((x) => x.date >= since);
  const numbers = {
    posts: data.posts.filter((p) => p.status === 'posted' && (p.postedAt ?? '') >= since).length,
    designs: (data.designs ?? []).filter((d) => d.updatedAt.slice(0, 10) >= since).length,
    listings: activeListings(data).length,
    leads: 0,
  };
  const c = await readCache();
  if (!refresh && c.month?.month === month && (c.month.source === 'ai' || !useAi)) return c.month;
  let report: MonthReport = {
    headline: numbers.posts + numbers.designs ? `${numbers.posts + numbers.designs} posts made in 30 days` : 'A fresh start this month',
    summary: `You made ${numbers.designs} designs and marked ${numbers.posts} posts as posted in the last 30 days, with ${numbers.listings} active listing${numbers.listings === 1 ? '' : 's'}.`,
    wins: h.length ? [`Most used: ${mostCommon(h.map((x) => x.template))}.`] : [],
    next: ['Post 4-5 times a week: one listing carousel, one local post, one tip and one lead page promo.', 'Put your Curbside link in your Instagram bio.'],
    numbers,
    source: 'local',
  };
  if (sessionToken()) {
    try {
      const r = await api<any>('/api/strategy/month', { body: { ...payload(data), month, numbers, refresh }, timeoutMs: 90_000 });
      numbers.leads = r.numbers?.leads ?? 0;
      report.numbers = { ...numbers, leadsByPage: r.numbers?.leadsByPage, instagram: r.numbers?.instagram };
      if (useAi && r.headline) report = { ...report, headline: r.headline, summary: r.summary, wins: r.wins, next: r.next, source: 'ai' };
      else report.summary += ` Your lead pages brought in ${numbers.leads} lead${numbers.leads === 1 ? '' : 's'}.`;
    } catch {}
  }
  await writeCache({ month: { ...report, month } });
  return report;
}

function mostCommon(xs: string[]) {
  const n = new Map<string, number>();
  for (const x of xs) n.set(x, (n.get(x) ?? 0) + 1);
  const top = [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
  return templateById(top)?.name ?? top.replace(/_/g, ' ');
}

/** Turn a plan item into a ready design, with the strategist's hook as the headline. */
export function designFromItem(item: Pick<PlanItem, 'template_id' | 'listing_id' | 'hook'>, data: AppData): Design | null {
  const t = templateById(item.template_id);
  if (!t) return null;
  const listing = data.listings.find((l) => l.id === item.listing_id) ?? (t.needsListing ? data.listings[0] : undefined);
  if (t.needsListing && !listing) return null;
  const d = instantiate(t, data.brand, listing);
  const hook = item.hook?.trim();
  if (hook && !/\{\{/.test(hook)) {
    const texts = d.pages[0].layers.filter((l) => l.type === 'text');
    const head = texts.sort((a, b) => (b.size ?? 0) - (a.size ?? 0))[0];
    if (head && (head.size ?? 0) >= 0.07 && hook.length <= 60) head.text = hook;
  }
  d.updatedAt = new Date().toISOString();
  return d;
}

export const dayName = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' });
