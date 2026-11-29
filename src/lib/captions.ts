import { aiCaption, aiEnabled } from './ai';
import { money, num, shortDay, streetOnly } from './format';
import type { Brand, Listing, Platform, PostKind, Tone } from './types';

type Ctx = {
  street: string;
  city: string;
  price: string;
  beds: string;
  baths: string;
  sqft: string;
  h1: string;
  h2: string;
  h3: string;
  oh: string;
  name: string;
  first: string;
};

const pick = <T,>(arr: T[], seed: number) => arr[((seed % arr.length) + arr.length) % arr.length];

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const low = (s: string) => (s ? s[0].toLowerCase() + s.slice(1) : s);

// Hooks are the first line people see before "more". Keep them short and specific.
const HOOKS = {
  coming_soon: {
    professional: ['Coming soon to {city}: {street}.', 'A new listing is about to hit {city}.'],
    warm: ['Sneak peek! Something special is coming to {city} 👀', 'Psst... I have a new one coming in {city}.'],
    luxury: ['Arriving soon. {street}, {city}.', 'A private preview of {city}’s next notable home.'],
  },
  just_listed: {
    professional: ['Just listed: {street}, {city}.', 'New on the market in {city} at {price}.'],
    warm: ['It’s here! {street} is officially on the market 🏡', 'Just listed and I’m a little obsessed with this one.'],
    luxury: ['Introducing {street}.', 'Now presenting a {beds}-bedroom residence in {city}.'],
  },
  tour: {
    professional: ['Take the photo tour of {street} →', 'Swipe through {street}, room by room.'],
    warm: ['Come on in! Swipe for the full tour of {street} ➡️', 'Grab a coffee and take the tour ☕️➡️'],
    luxury: ['A closer look at {street}.', 'Every room, considered. Swipe to tour.'],
  },
  feature: {
    professional: ['Spotlight on {street}: {h1}.', 'The detail buyers keep asking about: {h1}.'],
    warm: ['Can we talk about the {lh1} for a second? 😍', 'My favorite thing about {street}? {H1}.'],
    luxury: ['{H1}.', 'The defining detail at {street}: {lh1}.'],
  },
  neighborhood: {
    professional: ['Why buyers are looking at {city} right now.', 'Living near {street}: what the neighborhood offers.'],
    warm: ['A little love letter to {city} 💛', 'Here’s what I love about living in {city}.'],
    luxury: ['The {city} lifestyle, just outside the door.', 'Location, considered. {city}.'],
  },
  open_house: {
    professional: ['Open house {oh} at {street}.', 'You’re invited: open house {oh}.'],
    warm: ['Come say hi! Open house {oh} 👋', 'Doors open {oh}. Stop by {street}!'],
    luxury: ['By invitation: {street}, {oh}.', 'Private viewing hours {oh}.'],
  },
  price_improved: {
    professional: ['Price improvement: {street} is now {price}.', 'New price on {street}: {price}.'],
    warm: ['Great news for buyers! {street} just got a new price 🎉', 'New price, same gorgeous home 🙌'],
    luxury: ['Newly offered at {price}.', '{street}, now presented at {price}.'],
  },
  under_contract: {
    professional: ['Under contract: {street}, {city}.', '{street} is under contract.'],
    warm: ['Under contract! 🎉 Congrats to my sellers.', 'And just like that, {street} is under contract!'],
    luxury: ['{street} is now under contract.', 'Spoken for. {street}, {city}.'],
  },
  just_sold: {
    professional: ['Just sold: {street}, {city}.', 'Sold: {street}.'],
    warm: ['SOLD! 🥂 Congratulations to my clients on {street}!', 'Another one closed! Cheers to {street} 🔑'],
    luxury: ['Sold. {street}, {city}.', 'Successfully represented: {street}.'],
  },
} as Record<PostKind, Record<Tone, string[]>>;

// (new carousel formulas)
Object.assign(HOOKS, {
  price_point: {
    professional: ['What {price} gets you in {city} right now.', 'Here’s what {price} buys in {city}.'],
    warm: ['Ever wonder what {price} gets you in {city}? Swipe 👉', 'This is what {price} gets you in {city} 😮'],
    luxury: ['What {price} commands in {city}.', '{price} in {city}, considered.'],
  },
  guess_price: {
    professional: ['Guess the price: {beds} bd in {city}.', 'What would you list this {city} home at?'],
    warm: ['Guess the price! 👀 Only a few people get this one right.', 'Okay {city}, guess the price before the last slide 👇'],
    luxury: ['Guess the price of this {city} residence.', 'Before the reveal: what is {street} worth?'],
  },
  before_after: {
    professional: ['Empty vs virtually staged: {street}.', 'Same rooms, two ways: {street}.'],
    warm: ['Empty rooms vs staged 🤯 Which do you prefer?', 'Swipe to see these empty rooms come to life ✨'],
    luxury: ['The same rooms, imagined. {street}.', 'Envision it furnished. {street}, {city}.'],
  },
} as Partial<typeof HOOKS>);

const BODIES: Record<PostKind, Record<Tone, string[]>> = {
  coming_soon: {
    professional: ['{beds} bedrooms, {baths} baths and {sqft} sq ft, with {lh1}. Details and showings are opening soon.'],
    warm: ['Think {beds} beds, {baths} baths, {lh1} and {lh2}. I can’t wait to show you the rest.'],
    luxury: ['{H1}, {lh2}, and {sqft} square feet of considered living. Private previews by request.'],
  },
  just_listed: {
    professional: ['{beds} bed · {baths} bath · {sqft} sq ft\nOffered at {price}.\n\nHighlights: {lh1}, {lh2} and {lh3}.', 'Offered at {price}, this {beds}-bed, {baths}-bath home has {lh1} and {lh2}.'],
    warm: ['{beds} beds, {baths} baths, {lh1} and {lh2}. Offered at {price}, and it’s even better in person.', 'Here’s why I love it: {lh1}, {lh2}, {lh3}. {beds} bd / {baths} ba, {price}.'],
    luxury: ['{H1}. {H2}. {sqft} square feet across {beds} bedrooms.\nOffered at {price}.'],
  },
  tour: {
    professional: ['{beds} bd · {baths} ba · {sqft} sq ft · {price}\nWhich room stands out to you?'],
    warm: ['Which room is your favorite? Mine is the one with {lh1}. Tell me yours below 👇'],
    luxury: ['{H1}, {lh2} and light in every room. {price}.'],
  },
  feature: {
    professional: ['It’s one of the reasons {street} stands out. {beds} bd / {baths} ba, offered at {price}.'],
    warm: ['Pictures don’t do it justice. Come see it in person! {beds} bd / {baths} ba at {price}.'],
    luxury: ['One of many quiet luxuries at {street}. Offered at {price}.'],
  },
  neighborhood: {
    professional: ['{street} puts you close to everything {city} is known for. Curious what homes like this are going for? Ask me.'],
    warm: ['Coffee spots, weekend walks and friendly neighbors. Want my list of local favorites near {street}? Just ask!'],
    luxury: ['Steps from the best of {city}, and a private retreat when you come home.'],
  },
  open_house: {
    professional: ['{beds} bd · {baths} ba · {sqft} sq ft · {price}\nNo appointment needed.'],
    warm: ['Come walk through, ask all the questions and see {lh1} in person. No appointment needed!'],
    luxury: ['Experience {lh1} and {lh2} in person. {price}.'],
  },
  price_improved: {
    professional: ['{beds} bd / {baths} ba, {sqft} sq ft with {lh1}. Now {price}.'],
    warm: ['If it was on your list, now’s the time. {beds} beds, {baths} baths, {lh1}.'],
    luxury: ['{H1} and {lh2}. A rare opportunity at this price.'],
  },
  under_contract: {
    professional: ['Thinking about selling in {city}? I’d be glad to share what buyers are paying right now.'],
    warm: ['Thank you to everyone who came through! Thinking of making a move? Let’s chat.'],
    luxury: ['Considering a discreet sale in {city}? I’d welcome the conversation.'],
  },
  just_sold: {
    professional: ['Curious what your home could sell for in today’s market? Send me a message for a no-pressure estimate.'],
    warm: ['Thank you for trusting me with your home. Wondering what yours is worth? I’m happy to help.'],
    luxury: ['Thank you to my clients for their trust. Private valuations available on request.'],
  },
  price_point: {
    professional: ['{beds} bd · {baths} ba · {sqft} sq ft, with {lh1} and {lh2}. Is it more or less than you expected?'],
    warm: ['{beds} beds, {baths} baths, {lh1} and {lh2}. More or less than you expected? Tell me below 👇'],
    luxury: ['{H1}, {lh2} and {sqft} square feet across {beds} bedrooms.'],
  },
  guess_price: {
    professional: ['{beds} bd · {baths} ba · {sqft} sq ft with {lh1}. The answer is on the last slide.'],
    warm: ['Drop your guess in the comments BEFORE you swipe to the end. No peeking! Hint: {lh1}.'],
    luxury: ['{H1} and {lh2}. The price is on the final slide.'],
  },
  before_after: {
    professional: ['Virtual staging shows how each room can live. The originals are included so you see the space as it is.'],
    warm: ['Same rooms, same light. Just some imagination added. Originals included, because honesty matters 🙌'],
    luxury: ['A glimpse of what each room can become, alongside the space as it is today.'],
  },
};

const CTA: Record<Platform, Record<Tone, string[]>> = {
  instagram: {
    professional: ['DM me for details or a private showing.', 'Comment “TOUR” and I’ll send you the details.'],
    warm: ['DM me to see it! 📩', 'Comment “HOME” and I’ll send you the details 💬'],
    luxury: ['Private showings by appointment. DM for details.'],
  },
  facebook: {
    professional: ['Message me for details or to schedule a showing.'],
    warm: ['Send me a message if you’d like to see it, or share with a friend who’s looking!'],
    luxury: ['Private showings by appointment. Message me for details.'],
  },
  linkedin: {
    professional: ['Know someone relocating to {city}? I’d appreciate the introduction.'],
    warm: ['If you know someone moving to {city}, I’d love to help them.'],
    luxury: ['Referrals for discerning buyers are always appreciated.'],
  },
  tiktok: {
    professional: ['Follow for more {city} homes.'],
    warm: ['Follow for more {city} home tours! 🏡'],
    luxury: ['Follow for {city}’s most notable homes.'],
  },
};

const DONE_KINDS: PostKind[] = ['under_contract', 'just_sold'];

function ctx(l: Listing, b: Brand): Ctx {
  const hl = l.highlights.filter(Boolean);
  const fallback = ['a light-filled layout', 'thoughtful updates', 'a great location'];
  const h = [...hl, ...fallback].slice(0, 3);
  const oh = l.openHouse ? `${shortDay(l.openHouse.date)}${l.openHouse.time ? ', ' + l.openHouse.time : ''}` : 'this weekend';
  return {
    street: streetOnly(l.address) || 'this home',
    city: l.city || 'town',
    price: money(l.price),
    beds: String(l.beds || ''),
    baths: String(l.baths || ''),
    sqft: num(l.sqft),
    h1: h[0],
    h2: h[1],
    h3: h[2],
    oh,
    name: b.name,
    first: b.name.split(' ')[0] || '',
  };
}

function fill(t: string, c: Ctx) {
  return t
    .replace(/\{H1\}/g, cap(c.h1))
    .replace(/\{H2\}/g, cap(c.h2))
    .replace(/\{lh1\}/g, low(c.h1))
    .replace(/\{lh2\}/g, low(c.h2))
    .replace(/\{lh3\}/g, low(c.h3))
    .replace(/\{(\w+)\}/g, (_, k: keyof Ctx) => (c[k] as string) ?? '');
}

const tag = (s: string) => '#' + s.replace(/[^a-z0-9]/gi, '').toLowerCase();

function hashtags(kind: PostKind, l: Listing): string {
  const city = l.city ? tag(l.city) : '';
  const kindTag: Record<PostKind, string> = {
    coming_soon: '#comingsoon',
    just_listed: '#justlisted',
    tour: '#hometour',
    feature: '#homedesign',
    neighborhood: '#neighborhoodguide',
    open_house: '#openhouse',
    price_improved: '#pricereduced',
    under_contract: '#undercontract',
    just_sold: '#justsold',
    price_point: '#whatxgetsyou',
    guess_price: '#guesstheprice',
    before_after: '#virtualstaging',
  };
  return [kindTag[kind], city && city + 'realestate', city && city + 'homes', '#realestate', '#homeforsale']
    .filter(Boolean)
    .filter((t, i, a) => a.indexOf(t) === i)
    .slice(0, kind === 'just_sold' || kind === 'under_contract' ? 4 : 5)
    .join(' ');
}

const stripEmoji = (t: string) => t.replace(/\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '').replace(/ +([.!?,])/g, '$1').trim();

export type CaptionInput = {
  listing: Listing;
  brand: Brand;
  kind: PostKind;
  tone: Tone;
  platform: Platform;
  seed: number;
  enhanced: boolean;
};

export function writeCaption({ listing, brand, kind, tone, platform, seed, enhanced }: CaptionInput): string {
  const c = ctx(listing, brand);
  const hook = fill(pick(HOOKS[kind][tone], seed), c);
  let body = fill(pick(BODIES[kind][tone], seed + 1), c);
  if (platform === 'tiktok') body = body.split('\n')[0];
  const brain = brand.brain;
  const cta = DONE_KINDS.includes(kind) ? '' : brain?.cta?.trim() && platform !== 'linkedin' ? brain.cta.trim() : fill(pick(CTA[platform][tone], seed + 2), c);

  const parts = [hook, body, cta].filter(Boolean);
  if (brain?.emoji === 'none') for (let i = 0; i < parts.length; i++) parts[i] = stripEmoji(parts[i]);
  if (platform === 'linkedin' && tone !== 'professional') parts[0] = parts[0].replace(/\s*[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '');

  const footer: string[] = [];
  if (brand.brokerageLine && (brand.name || brand.brokerage)) {
    footer.push(
      `${DONE_KINDS.includes(kind) ? 'Represented' : 'Listed'} by ${[brand.name, brand.brokerage].filter(Boolean).join(', ')}${brand.license ? ` · Lic. ${brand.license}` : ''}`,
    );
  }
  if (kind === 'before_after') footer.push('Staged images are virtually staged; originals shown for comparison.');
  else if (enhanced && brand.enhanceLabel) footer.push('Photos enhanced for light and color only.');
  if (platform === 'instagram' || platform === 'tiktok') {
    const own = (brain?.hashtags ?? []).map((t) => '#' + t.replace(/^#/, '').replace(/\s+/g, '')).filter((t) => t.length > 1);
    const tags = [...new Set([...hashtags(kind, listing).split(' '), ...own])].slice(0, platform === 'tiktok' ? 5 : 8);
    footer.push(tags.join(' '));
  }

  return [...parts, footer.join('\n')].filter(Boolean).join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** AI writer via the OpenAI server (see src/lib/ai.ts). Falls back to the local writer. */
export async function writeCaptionAI(input: CaptionInput): Promise<string> {
  if (!aiEnabled) return writeCaption(input);
  return aiCaption({ kind: input.kind, tone: input.tone, platform: input.platform, listing: input.listing, brand: input.brand, enhanced: input.enhanced });
}
