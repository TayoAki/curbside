// Reel templates. Formats mirror what sells and performs for agents (listing tours, just listed/sold,
// open house, price point, guess the price, empty vs staged, agent intro, tips lists, market update,
// lead magnets). Copy, layout and motion are our own.
import { fillTokens, tokens } from './design';
import { uid } from './format';
import type { Brand, Listing } from './types';

export type LookId = 'editorial' | 'luxury' | 'bold';
export type SceneKind = 'cover' | 'photo' | 'specs' | 'text' | 'list' | 'stamp' | 'reveal' | 'compare' | 'quote' | 'stats' | 'agent' | 'cta';
export type Motion = 'in' | 'out' | 'left' | 'right' | 'up' | 'none';
export type Transition = 'fade' | 'cut' | 'slide' | 'up' | 'zoom' | 'wipe';

export type ReelScene = {
  id: string;
  kind: SceneKind;
  dur: number;
  /** A photo reference: a listing photo uri, `sample:N`, or empty for a solid ground. */
  photo?: string;
  photo2?: string;
  kicker?: string;
  title?: string;
  sub?: string;
  items?: string[];
  label?: string;
  motion?: Motion;
  transition?: Transition;
  /** Shown on the frame whenever the photo was AI-edited ("Virtually staged"); can't be removed. */
  edited?: string;
};

export type Reel = {
  id: string;
  name: string;
  templateId: string;
  listingId?: string;
  look: LookId;
  accent?: string;
  scenes: ReelScene[];
  caption: string;
  music?: { uri: string; name: string };
  createdAt: string;
  updatedAt: string;
};

type SceneTpl = Omit<ReelScene, 'id' | 'photo' | 'photo2'> & { photo?: string; photo2?: string };
export type ReelTemplate = {
  id: string;
  name: string;
  group: 'Listings' | 'Tips' | 'About you' | 'Market' | 'Leads' | 'Seasonal';
  look: LookId;
  needsListing?: boolean;
  needsEdits?: boolean;
  /** The agent must replace these placeholders with real facts before posting. */
  checkFacts?: string;
  tags?: string[];
  caption: string;
  scenes: SceneTpl[];
};

const P = (n: number) => `photo:${n}`;
const cta = (title = 'Want a private tour?', sub = 'DM me “TOUR” and I’ll send the details.'): SceneTpl => ({ kind: 'cta', dur: 3.8, title, sub, transition: 'up' });

export const REEL_TEMPLATES: ReelTemplate[] = [
  // ---------- Listings ----------
  {
    id: 'r-jl-tour', name: 'Just Listed Tour', group: 'Listings', look: 'editorial', needsListing: true, tags: ['Top format'],
    caption: 'Just listed: {{address}}.\n\n{{specs}}. {{h1}}, {{h2}} and {{h3}}.\n\nDM me “TOUR” for a private showing.',
    scenes: [
      { kind: 'cover', dur: 3, photo: P(0), kicker: 'Just listed', title: '{{street}}', sub: '{{city}}', motion: 'in' },
      { kind: 'photo', dur: 2, photo: P(1), label: '{{h1}}', motion: 'left', transition: 'slide' },
      { kind: 'photo', dur: 2, photo: P(2), label: '{{h2}}', motion: 'right', transition: 'slide' },
      { kind: 'photo', dur: 2, photo: P(3), label: '{{h3}}', motion: 'in', transition: 'slide' },
      { kind: 'specs', dur: 3, photo: P(4), kicker: '{{city}}', title: '{{price}}', items: ['{{beds}} beds', '{{baths}} baths', '{{sqft}} sq ft'], transition: 'zoom' },
      cta(),
    ],
  },
  {
    id: 'r-luxury', name: 'Luxury Listing', group: 'Listings', look: 'luxury', needsListing: true,
    caption: 'Introducing {{address}}.\n\n{{specs}}. Private showings by appointment.',
    scenes: [
      { kind: 'cover', dur: 3.6, photo: P(0), kicker: 'Introducing', title: '{{street}}', sub: '{{city}}', motion: 'out' },
      { kind: 'photo', dur: 2.6, photo: P(1), motion: 'left' },
      { kind: 'photo', dur: 2.6, photo: P(2), motion: 'right' },
      { kind: 'photo', dur: 2.6, photo: P(3), motion: 'up' },
      { kind: 'specs', dur: 3.4, photo: P(4), kicker: 'Offered at', title: '{{price}}', items: ['{{beds}} bedrooms', '{{baths}} baths'] },
      cta('Private showings', 'By appointment only.'),
    ],
  },
  {
    id: 'r-coming-soon', name: 'Coming Soon', group: 'Listings', look: 'bold', needsListing: true,
    caption: 'Coming soon to {{city}}. {{specs}}.\n\nWant the first look before it hits the market? Comment “FIRST”.',
    scenes: [
      { kind: 'cover', dur: 2.8, photo: P(0), kicker: 'Coming soon', title: 'Something good is coming to *{{city}}*', motion: 'out' },
      { kind: 'photo', dur: 1.6, photo: P(1), transition: 'cut' },
      { kind: 'photo', dur: 1.6, photo: P(2), transition: 'cut' },
      { kind: 'photo', dur: 1.6, photo: P(3), transition: 'cut' },
      { kind: 'text', dur: 3, photo: P(4), title: 'Want the *first* look?', sub: '{{specs}}', transition: 'zoom' },
      cta('Get on the list', 'Comment “FIRST” and I’ll message you.'),
    ],
  },
  {
    id: 'r-open-house', name: 'Open House', group: 'Listings', look: 'editorial', needsListing: true,
    caption: 'Open house {{ohdate}}, {{ohtime}} at {{address}}. Come say hi!',
    scenes: [
      { kind: 'cover', dur: 3, photo: P(0), kicker: 'Open house', title: '{{ohdate}}', sub: '{{ohtime}} · {{street}}' },
      { kind: 'photo', dur: 1.8, photo: P(1), label: 'Step inside', transition: 'slide' },
      { kind: 'photo', dur: 1.8, photo: P(2), transition: 'slide' },
      { kind: 'specs', dur: 2.8, photo: P(3), kicker: '{{street}}', title: '{{price}}', items: ['{{beds}} bd', '{{baths}} ba', '{{sqft}} sq ft'] },
      cta('See you there', '{{ohdate}} · {{ohtime}}'),
    ],
  },
  {
    id: 'r-just-sold', name: 'Just Sold', group: 'Listings', look: 'bold', needsListing: true,
    caption: 'Just sold: {{street}} in {{city}}! Thinking about selling? Let’s talk about what your home could do.',
    scenes: [
      { kind: 'stamp', dur: 3, photo: P(0), title: 'Sold', sub: '{{street}} · {{city}}' },
      { kind: 'text', dur: 3, photo: P(1), title: 'Thinking of selling in *{{city}}*?', sub: 'Let’s talk about what your home could do.', transition: 'zoom' },
      cta('Let’s talk', 'DM me “VALUE” for a free home value.'),
    ],
  },
  {
    id: 'r-under-contract', name: 'Under Contract', group: 'Listings', look: 'luxury', needsListing: true,
    caption: '{{street}} is under contract! Missed this one? Tell me what you’re looking for and I’ll send matches first.',
    scenes: [
      { kind: 'stamp', dur: 3, photo: P(0), title: 'Under contract', sub: '{{street}}' },
      { kind: 'text', dur: 2.8, title: 'Missed this one?', sub: 'Tell me what you’re looking for. I’ll send matches first.', align: 'center' } as SceneTpl,
      cta('Let’s find yours', 'DM me “ALERTS”.'),
    ],
  },
  {
    id: 'r-price-point', name: 'What $X Gets You', group: 'Listings', look: 'bold', needsListing: true, tags: ['Most shared'],
    caption: 'What {{shortprice}} gets you in {{city}} 👀\n\n{{specs}}. Would you live here?',
    scenes: [
      { kind: 'cover', dur: 3, photo: P(0), kicker: '{{city}}', title: 'What *{{shortprice}}* gets you', motion: 'in' },
      { kind: 'photo', dur: 1.8, photo: P(1), label: '{{h1}}', transition: 'slide' },
      { kind: 'photo', dur: 1.8, photo: P(2), label: '{{h2}}', transition: 'slide' },
      { kind: 'photo', dur: 1.8, photo: P(3), label: '{{h3}}', transition: 'slide' },
      { kind: 'specs', dur: 3, photo: P(4), kicker: '{{street}}', title: '{{price}}', items: ['{{beds}} beds', '{{baths}} baths', '{{sqft}} sq ft'], transition: 'zoom' },
      cta('Would you live here?', 'DM me “TOUR” to see it.'),
    ],
  },
  {
    id: 'r-guess', name: 'Guess the Price', group: 'Listings', look: 'editorial', needsListing: true, tags: ['Comments'],
    caption: 'Guess the price of this {{city}} home 👇 Answer at the end (no peeking).\n\n{{specs}}.',
    scenes: [
      { kind: 'cover', dur: 2.8, photo: P(0), kicker: '{{city}}', title: 'Guess the *price*', sub: '{{specs}}' },
      { kind: 'photo', dur: 1.8, photo: P(1), label: '{{h1}}', transition: 'slide' },
      { kind: 'photo', dur: 1.8, photo: P(2), label: '{{h2}}', transition: 'slide' },
      { kind: 'photo', dur: 1.8, photo: P(3), label: '{{h3}}', transition: 'slide' },
      { kind: 'reveal', dur: 4, photo: P(4), title: 'Your guess?', sub: '{{price}}', transition: 'zoom' },
      cta('Did you guess right?', 'Tell me in the comments.'),
    ],
  },
  {
    id: 'r-staged', name: 'Empty vs Staged', group: 'Listings', look: 'editorial', needsListing: true, needsEdits: true, tags: ['Top format'],
    caption: 'Same room, two ways. Swipe… or just watch 👀\n\nThe staging is virtual: the furniture isn’t real and doesn’t come with the home.',
    scenes: [
      { kind: 'text', dur: 2.6, photo: P(0), title: 'Same room. *Two ways.*', sub: '{{street}}' },
      { kind: 'compare', dur: 4, photo: P(1), photo2: 'edited:1', kicker: 'Empty', sub: 'Virtually staged', transition: 'cut' },
      { kind: 'compare', dur: 4, photo: P(2), photo2: 'edited:2', kicker: 'Empty', sub: 'Virtually staged', transition: 'cut' },
      cta('Which do you prefer?', 'DM me “TOUR” to see it in person.'),
    ],
  },
  // ---------- About you ----------
  {
    id: 'r-meet', name: 'Meet Your Agent', group: 'About you', look: 'editorial',
    caption: 'Hi, I’m {{first}}! I help people buy and sell in {{market}}. Say hi in the comments 👋',
    scenes: [
      { kind: 'agent', dur: 4.2, kicker: 'Meet your agent', title: '{{name}}', items: ['{{brokerage}}', 'Helping people in {{market}}', 'Ask me anything'] },
      { kind: 'list', dur: 4.4, photo: P(0), title: '3 things about me', items: ['I grew up here', 'I answer my phone', 'I love a good open house'] },
      cta('Let’s talk', 'DM me any time.'),
    ],
  },
  {
    id: 'r-testimonial', name: 'Client Review', group: 'About you', look: 'luxury', checkFacts: 'Paste a real review and the client’s first name, with their permission.',
    caption: 'Kind words from a client. Thank you for trusting me!',
    scenes: [
      { kind: 'quote', dur: 5, photo: P(0), title: 'Paste a real client review here', sub: 'Client first name' },
      cta('Your move next?', 'DM me to get started.'),
    ],
  },
  // ---------- Tips ----------
  {
    id: 'r-hire', name: '5 Reasons to Hire an Agent', group: 'Tips', look: 'bold', tags: ['Saves'],
    caption: 'Thinking of going it alone? Here’s what an agent actually does for you. Save this for later.',
    scenes: [
      { kind: 'text', dur: 2.6, photo: P(0), title: 'Why hire an *agent*?', sub: '5 things we actually do' },
      { kind: 'list', dur: 6, items: ['Price it right from day one', 'Spot problems before you sign', 'Negotiate repairs and credits', 'Keep deadlines on track', 'Handle the paperwork'], title: 'Here’s what you get' },
      cta('Questions?', 'DM me. No pressure.'),
    ],
  },
  {
    id: 'r-buyers-notice', name: 'What Buyers Notice First', group: 'Tips', look: 'editorial', tags: ['Saves'],
    caption: 'Selling soon? These are the first things buyers notice when they walk in. Save this before your listing photos.',
    scenes: [
      { kind: 'text', dur: 2.6, photo: P(0), title: 'What buyers notice in the first *10 seconds*' },
      { kind: 'list', dur: 5.2, title: 'Fix these first', items: ['Smell', 'Light', 'Clutter on counters', 'The front door'] },
      cta('Selling this year?', 'DM me “CHECKLIST”.'),
    ],
  },
  {
    id: 'r-nobody-warns', name: 'Nobody Warns You', group: 'Tips', look: 'bold',
    caption: 'The part of buying a home nobody warns you about. First-time buyers, save this.',
    scenes: [
      { kind: 'text', dur: 2.8, photo: P(0), title: 'The part of buying *nobody* warns you about' },
      { kind: 'text', dur: 3.2, title: 'Closing costs', sub: 'Plan for them on top of your down payment. Ask your lender for an estimate early.' },
      { kind: 'list', dur: 4.4, title: 'Also budget for', items: ['Inspection', 'Moving', 'Insurance', 'Day-one repairs'] },
      cta('Buying soon?', 'Comment “GUIDE” for my free buyer guide.'),
    ],
  },
  {
    id: 'r-ready-to-buy', name: '5 Signs You’re Ready to Buy', group: 'Tips', look: 'editorial',
    caption: 'How many of these are you? 5 signs you might be ready to buy.',
    scenes: [
      { kind: 'text', dur: 2.6, photo: P(0), title: '5 signs you’re *ready* to buy' },
      { kind: 'list', dur: 6, items: ['Your rent keeps going up', 'You plan to stay 5+ years', 'You have savings set aside', 'You’ve talked to a lender', 'You’re tired of asking permission'] },
      cta('Sound like you?', 'DM me “READY”.'),
    ],
  },
  // ---------- Market ----------
  {
    id: 'r-market', name: 'Market Update', group: 'Market', look: 'luxury', checkFacts: 'Replace the three numbers with this month’s real figures from your MLS.',
    caption: '{{city}} market update for {{month}}. What do you want to know? Ask me below.',
    scenes: [
      { kind: 'text', dur: 2.6, photo: P(0), kicker: '{{month}} {{year}}', title: '{{city}} market update' },
      { kind: 'stats', dur: 5, title: 'This month', items: ['Median sale price|$000,000', 'Days on market|00', 'Homes for sale|000'] },
      cta('What does it mean for you?', 'DM me “MARKET”.'),
    ],
  },
  {
    id: 'r-neighborhood', name: 'Neighborhood Spotlight', group: 'Market', look: 'editorial',
    caption: 'Why people love living in {{city}}. What did I miss?',
    scenes: [
      { kind: 'cover', dur: 2.8, photo: P(0), kicker: 'Neighborhood spotlight', title: 'Living in *{{city}}*' },
      { kind: 'photo', dur: 2, photo: P(1), label: 'Morning coffee', transition: 'slide' },
      { kind: 'photo', dur: 2, photo: P(2), label: 'Weekend plans', transition: 'slide' },
      { kind: 'list', dur: 4.4, photo: P(3), title: 'Why people love it', items: ['Easy to get around', 'Great local spots', 'A real sense of community'] },
      cta('Thinking of moving here?', 'DM me “MOVE”.'),
    ],
  },
  // ---------- Leads ----------
  {
    id: 'r-guide', name: 'Free Buyer Guide', group: 'Leads', look: 'bold', tags: ['Lead magnet'],
    caption: 'Buying your first home? I put everything in one free guide. Grab it at the link in my bio.',
    scenes: [
      { kind: 'text', dur: 2.6, photo: P(0), title: 'Buying your *first* home?' },
      { kind: 'list', dur: 4.6, title: 'My free guide covers', items: ['Pre-approval', 'Offers and inspections', 'Closing day'] },
      cta('Free guide', 'Link in my bio.'),
    ],
  },
  {
    id: 'r-value', name: 'What’s Your Home Worth?', group: 'Leads', look: 'luxury', tags: ['Lead magnet'],
    caption: 'Curious what your home is worth in {{city}} right now? Get a free value range: link in my bio.',
    scenes: [
      { kind: 'text', dur: 2.8, photo: P(0), title: 'What is your home *worth*?', sub: '{{city}} homeowners' },
      { kind: 'list', dur: 4.4, title: 'You’ll get', items: ['Recent sales near you', 'What buyers pay for now', 'A value range from a local agent'] },
      cta('Free home value', 'Link in my bio.'),
    ],
  },
  // ---------- Seasonal ----------
  {
    id: 'r-holiday', name: 'Holiday Greeting', group: 'Seasonal', look: 'luxury',
    caption: 'Happy holidays from my family to yours! Thank you for a wonderful year.',
    scenes: [
      { kind: 'text', dur: 3.2, photo: P(0), title: 'Happy *holidays*', sub: 'From {{name}}', align: 'center' } as SceneTpl,
      cta('Thank you for this year', 'Here’s to {{nextyear}}.'),
    ],
  },
];

export const reelTemplateById = (id?: string) => REEL_TEMPLATES.find((t) => t.id === id);
export const REEL_GROUPS = ['Listings', 'Tips', 'About you', 'Market', 'Leads', 'Seasonal'] as const;

/** Photos for a template: listing photos (AI-edited versions where asked), or the sample photos. */
function photoRef(ref: string | undefined, listing?: Listing): { uri?: string; edited?: string } {
  if (!ref) return {};
  const m = /^(photo|edited):(\d+)$/.exec(ref);
  if (!m) return { uri: ref };
  const photos = listing?.photos?.length ? listing.photos : ['sample:1', 'sample:2', 'sample:3', 'sample:4', 'sample:5'];
  const uri = photos[Number(m[2]) % photos.length];
  if (m[1] === 'edited') {
    const ed = listing?.edits?.[uri];
    return ed ? { uri: ed.uri, edited: ed.mode === 'stage' ? 'Virtually staged' : 'AI-edited' } : { uri };
  }
  return { uri };
}

export function instantiateReel(t: ReelTemplate, brand: Brand, listing?: Listing, look?: LookId): Reel {
  const tk = { ...tokens(brand, listing), nextyear: String(new Date().getFullYear() + 1) };
  const f = (s?: string) => (s == null ? undefined : fillTokens(s, tk));
  const now = new Date().toISOString();
  return {
    id: uid(),
    name: t.name,
    templateId: t.id,
    listingId: listing?.id,
    look: look ?? t.look,
    caption: f(t.caption) ?? '',
    scenes: t.scenes.map((s) => {
      const p1 = photoRef(s.photo, listing);
      const p2 = photoRef(s.photo2, listing);
      // The edited label goes on whichever frame shows the AI version.
      const edited = s.kind === 'compare' ? undefined : p1.edited;
      return {
        ...s,
        id: uid(),
        photo: p1.uri,
        photo2: p2.uri,
        kicker: f(s.kicker), title: f(s.title), sub: s.kind === 'compare' && !p2.edited ? 'After' : f(s.sub), label: f(s.label),
        items: s.items?.map((x) => fillTokens(x, tk)),
        edited,
      };
    }),
    createdAt: now,
    updatedAt: now,
  };
}

export const reelLength = (r: Pick<Reel, 'scenes'>) => Math.round(r.scenes.reduce((a, s) => a + s.dur, 0) * 10) / 10;

export const SCENE_KINDS: { kind: SceneKind; label: string; hint: string }[] = [
  { kind: 'photo', label: 'Photo', hint: 'Full-screen photo with a label' },
  { kind: 'cover', label: 'Cover', hint: 'Photo with a big headline' },
  { kind: 'specs', label: 'Price + specs', hint: 'Price with beds, baths, sq ft' },
  { kind: 'text', label: 'Text', hint: 'A headline and a line' },
  { kind: 'list', label: 'List', hint: 'Numbered points that pop in' },
  { kind: 'stamp', label: 'Stamp', hint: 'SOLD or UNDER CONTRACT' },
  { kind: 'reveal', label: 'Price reveal', hint: 'Guess, then reveal' },
  { kind: 'compare', label: 'Before / after', hint: 'Wipe from one photo to another' },
  { kind: 'quote', label: 'Quote', hint: 'A real client review' },
  { kind: 'stats', label: 'Numbers', hint: 'Up to 3 numbers that count up' },
  { kind: 'agent', label: 'About you', hint: 'Your headshot and 3 facts' },
  { kind: 'cta', label: 'End card', hint: 'Contact, brokerage and license' },
];
