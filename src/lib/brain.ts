import type { LearnedVoice } from './ai';

export const TONES = ['Warm', 'Friendly', 'Witty', 'Straight-talking', 'Polished', 'Calm', 'High-energy', 'Playful', 'Expert', 'Understated'];
// Described by situation or property, never by who people are (Fair Housing Act).
export const SERVE = ['First-time buyers', 'Move-up buyers', 'Sellers', 'Relocation', 'Luxury', 'Investors', 'New construction', 'Condos & townhomes', 'Land & acreage', 'Downsizing'];
export const CLICHES = ['dream home', 'nestled', 'boasts', 'stunning', 'must-see', 'won’t last', 'turnkey', 'oasis'];

const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu;

/** Voice from captions without AI: emoji habit, repeated hashtags and calls to action, typical length. */
export function localLearn(captions: string[]): LearnedVoice {
  const caps = captions.map((c) => c.trim()).filter((c) => c.length > 20);
  const emojiPer = caps.reduce((n, c) => n + (c.match(EMOJI)?.length ?? 0), 0) / Math.max(1, caps.length);
  const tagCount = new Map<string, number>();
  for (const c of caps) for (const t of new Set((c.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((x) => x.slice(1).toLowerCase()))) tagCount.set(t, (tagCount.get(t) ?? 0) + 1);
  const hashtags = [...tagCount.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => t);
  const ctaLine = (c: string) =>
    c.split('\n').map((l) => l.trim()).filter((l) => /\b(dm|comment|message|call|text|link in bio|tap|reach out|send me)\b/i.test(l) && l.length < 120).pop();
  const ctas = caps.map(ctaLine).filter(Boolean) as string[];
  const cta = ctas.sort((a, b) => ctas.filter((x) => x === b).length - ctas.filter((x) => x === a).length)[0] ?? '';
  const words = caps.map((c) => c.replace(/#[\p{L}\p{N}_]+/gu, '').split(/\s+/).filter(Boolean).length);
  const avg = Math.round(words.reduce((a, b) => a + b, 0) / Math.max(1, words.length));
  const exclaim = caps.join(' ').split('!').length - 1 > caps.length;
  return {
    summary: `Captions run about ${avg} words${exclaim ? ', upbeat with exclamation marks' : ', calm and even'}${emojiPer >= 3 ? ', with plenty of emoji' : emojiPer >= 0.5 ? ', with an emoji or two' : ', with no emoji'}.${cta ? ` Usually ends with “${cta.replace(EMOJI, '').trim()}”.` : ''}`,
    voice: exclaim ? ['Warm', 'High-energy'] : ['Calm', 'Straight-talking'],
    phrases: [],
    avoid: [],
    emoji: emojiPer >= 3 ? 'lots' : emojiPer >= 0.5 ? 'some' : 'none',
    cta,
    hashtags,
  };
}

export const mergeList = (a: string[], b: string[], max = 12) => [...new Map([...a, ...b].map((x) => [x.trim().toLowerCase(), x.trim()])).values()].filter(Boolean).slice(0, max);
