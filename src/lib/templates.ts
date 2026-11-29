import { A, B, I, Layer, Page, R, T, Template } from './design';
import { MORE_TEMPLATES } from './templates-more';

/*
 * Done-for-you templates, v2 "editorial" style.
 * Patterns studied from current top real estate template sets (Nov 2026):
 *   full-bleed photo with an even dark wash, condensed serif headline with one *italic* word,
 *   tracked small-caps labels, thin rules/arrows/outline frames, arch photo frames,
 *   cream cards over photos, outlined numbered boxes, native story text and text bubbles.
 * Tokens like {{city}} and photo:0 are filled from the agent's brand kit and listing.
 * `*word*` renders in italic. No emoji in artwork (no emoji font); captions can use them.
 */

const P = (bg: string, ...layers: (Layer | Layer[])[]): Page => ({ bg, layers: layers.flat() });
const F = 1.25; // feed height
const S = 16 / 9; // story height

// ---- shared pieces ----
const photo = (src: string, dim = 0, h = F): Layer => I(src, 0, 0, 1, h, { dim });
const label = (text: string, y: number, c = 'white', align: 'left' | 'center' = 'center', x = 0.08, w = 0.84): Layer =>
  T(text, x, y, w, 0.024, 'bold', c, { align, upper: true, tracking: 0.22 });
const head = (text: string, y: number, size = 0.115, c = 'white', align: 'left' | 'center' = 'center', extra: Partial<Layer> = {}): Layer =>
  T(text, 0.08, y, 0.84, size, 'display', c, { align, lineHeight: 1.0, ...extra });
const sub = (text: string, y: number, c = 'white', align: 'left' | 'center' = 'center', size = 0.03): Layer => T(text, 0.1, y, 0.8, size, 'sans', c, { align, lineHeight: 1.35 });
const sign = (y: number, c = 'white', op = 0.75): Layer => T('{{name}}  ·  {{brokerage}}', 0.08, y, 0.84, 0.02, 'bold', c, { align: 'center', upper: true, tracking: 0.18, opacity: op });
const arrow = (y: number, c = 'white', x = 0.43): Layer => A(x, y, 0.14, c);
const count = (i: number, n: number, c = 'white'): Layer => T(`${i}/${n}`, 0.78, 0.05, 0.16, 0.022, 'sans', c, { align: 'right', opacity: 0.8 });
const frame = (h = F, c = 'white', op = 0.55): Layer => B(0.04, 0.04, 0.92, h - 0.08, c, { opacity: op });
const box = (n: string, text: string, y: number, c = 'ink', boxC = 'ink', h = 0.15): Layer[] => [
  B(0.08, y, 0.84, h, boxC, { opacity: 0.5 }),
  T(n, 0.12, y + h / 2 - 0.03, 0.12, 0.045, 'display', c),
  T(text, 0.25, y + h / 2 - 0.028, 0.63, 0.036, 'display', c, { lineHeight: 1.1 }),
];
const caption = (text: string, y: number): Layer => T(text, 0.08, y, 0.84, 0.036, 'bold', 'white', { align: 'center', shadow: true, lineHeight: 1.25 });
const bubble = (text: string, y: number, size = 0.034, align: 'left' | 'center' = 'center'): Layer =>
  T(text, 0.12, y, 0.76, size, 'sans', 'ink', { align, highlight: 'white', lineHeight: 1.5 });

export const TEMPLATES: Template[] = [
  // ======================= LISTINGS =======================
  {
    id: 'jl-editorial', name: 'Just Listed · Editorial', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Just listed in {{city}} ✨ {{street}}\n\n{{specs}} · {{price}}\n{{h1}}, {{h2}} and {{h3}}.\n\nComment “TOUR” and I’ll send you the details.\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('char', photo('photo:0', 0.34), T('Just listed at {{shortprice}}', 0.08, 0.4, 0.84, 0.05, 'italic', 'white', { align: 'center', shadow: true }),
      head('A rare find in *{{city}}*', 0.47, 0.125, 'white', 'center', { shadow: true }), arrow(0.78), sign(1.15))],
  },
  {
    id: 'jl-card', name: 'Just Listed · Card', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'New on the market: {{street}}, {{city}} 🏡\n\n{{specs}}\nOffered at {{price}}.\n\nDM me to see it before the weekend.\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('char', photo('photo:0', 0.05), R(0.07, 0.76, 0.86, 0.42, 'cream', { radius: 0.008 }), label('Just listed', 0.81, 'brand', 'left', 0.12, 0.76),
      T('{{street}}', 0.12, 0.85, 0.76, 0.075, 'display', 'ink', { lineHeight: 1.0 }), T('{{specs}}', 0.12, 0.99, 0.76, 0.026, 'sans', 'stone'),
      R(0.12, 1.05, 0.76, 0.002, 'ink', { opacity: 0.15 }), T('*{{price}}*', 0.12, 1.07, 0.5, 0.05, 'display', 'ink'), T('{{name}}', 0.5, 1.085, 0.38, 0.022, 'bold', 'stone', { align: 'right', upper: true, tracking: 0.15 }))],
  },
  {
    id: 'jl-arch', name: 'Just Listed · Arch', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Just listed! {{street}} in {{city}}.\n\n{{h1}} · {{specs}} · {{price}}\n\nSend me a message for a private showing.\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('cream', I('photo:0', 0.16, 0.08, 0.68, 0.76, { radius: -2 }), head('Just *listed*', 0.88, 0.1, 'ink'), T('{{price}}  ·  {{specs}}', 0.08, 1.02, 0.84, 0.024, 'bold', 'stone', { align: 'center', upper: true, tracking: 0.12 }),
      T('{{address}}', 0.08, 1.07, 0.84, 0.026, 'sans', 'stone', { align: 'center' }), sign(1.16, 'ink', 0.55))],
  },
  {
    id: 'oh-native', name: 'Open House · Photo', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Open house {{ohdate}}, {{ohtime}} 👋\n\n{{address}}\n{{specs}} · {{price}}\n\nNo appointment needed. Bring a friend who’s looking!\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('char', photo('photo:0', 0.38), label('Open house', 0.34), head('{{ohdate}}', 0.4, 0.1, 'white', 'center', { shadow: true }), T('*{{ohtime}}*', 0.08, 0.64, 0.84, 0.06, 'display', 'white', { align: 'center', shadow: true }),
      sub('{{address}}', 0.74), arrow(0.83), sign(1.15))],
  },
  {
    id: 'oh-arch', name: 'Open House · Arch', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'You’re invited 🗝 Open house at {{street}}, {{ohdate}} from {{ohtime}}.\n\nCome say hi!\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('char', label('You’re invited', 0.08, 'taupe'), I('photo:0', 0.2, 0.14, 0.6, 0.62, { radius: -2 }), head('Open *house*', 0.82, 0.11, 'cream'),
      T('{{ohdate}}  ·  {{ohtime}}', 0.08, 0.97, 0.84, 0.026, 'bold', 'taupe', { align: 'center', upper: true, tracking: 0.14 }), sub('{{address}}', 1.03, 'cream', 'center', 0.026), sign(1.16, 'cream', 0.5))],
  },
  {
    id: 'uc-outline', name: 'Under Contract', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Under contract! 🎉 Congratulations to my sellers on {{street}}.\n\nThinking about selling in {{city}}? I’d love to show you what buyers are paying right now.\n\nRepresented by {{name}}, {{brokerage}}',
    pages: [P('char', photo('photo:0', 0.48), frame(), label('{{city}}', 0.12), head('Under *contract*', 0.48, 0.13, 'white', 'center', { shadow: true }), label('{{street}}', 0.8, 'white'), sign(1.12))],
  },
  {
    id: 'js-outline', name: 'Just Sold', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Just sold 🥂 Congratulations to my clients on {{street}}!\n\nWondering what your home could sell for in {{city}}? Send me a message for a no-pressure estimate.\n\nRepresented by {{name}}, {{brokerage}}',
    pages: [P('char', photo('photo:0', 0.45), frame(), head('Just *sold*', 0.42, 0.17, 'white', 'center', { shadow: true }), T('{{street}}  ·  {{city}}', 0.08, 0.7, 0.84, 0.024, 'bold', 'white', { align: 'center', upper: true, tracking: 0.18 }),
      T('*represented by {{name}}*', 0.08, 0.76, 0.84, 0.04, 'display', 'white', { align: 'center' }), sign(1.12))],
  },
  {
    id: 'pi-card', name: 'Price Improved', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'New price on {{street}}: now {{price}} 🙌\n\n{{specs}} with {{h1}}.\n\nIf it was on your list, now’s the time. DM me to see it.\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('char', photo('photo:0', 0.1), R(0.07, 0.8, 0.86, 0.38, 'cream', { radius: 0.008 }), label('Price improvement', 0.85, 'brand', 'center'),
      head('Now *{{shortprice}}*', 0.9, 0.11, 'ink'), T('{{specs}}  ·  {{street}}', 0.1, 1.06, 0.8, 0.024, 'sans', 'stone', { align: 'center' }))],
  },
  {
    id: 'cs-native', name: 'Coming Soon', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Coming soon to {{city}} 👀\n\n{{beds}} beds, {{baths}} baths and {{h1}}. Want a private preview before it hits the market? DM me.\n\n{{name}}, {{brokerage}}',
    pages: [P('char', photo('photo:0', 0.52), label('Coming soon to {{city}}', 0.4), head('Worth the *wait*', 0.46, 0.13, 'white', 'center', { shadow: true }), sub('DM me for a private preview', 0.66), arrow(0.74), sign(1.15))],
  },
  {
    id: 'jl-carousel', name: 'Listing Tour · 5 slides', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['carousel', 'trending'],
    caption: 'A rare find in {{city}} 👇\n\n{{h1}}, {{h2}} and {{h3}}.\n{{specs}} · {{price}}\n\nComment “TOUR” and I’ll send you every detail.\n\nListed by {{name}}, {{brokerage}}',
    pages: [
      P('char', photo('photo:0', 0.34), count(1, 5), T('Just listed for {{shortprice}}', 0.08, 0.42, 0.84, 0.045, 'italic', 'white', { align: 'center', shadow: true }), head('A rare find in *{{city}}*', 0.49, 0.115, 'white', 'center', { shadow: true }), arrow(0.8)),
      P('char', photo('photo:1', 0.12), count(2, 5), caption('{{h1}}', 1.05)),
      P('char', photo('photo:2', 0.12), count(3, 5), caption('{{h2}}', 1.05)),
      P('char', photo('photo:3', 0.12), count(4, 5), caption('{{h3}}', 1.05)),
      P('cream', count(5, 5, 'stone'), label('The details', 0.2, 'brand'), head('{{price}}', 0.26, 0.12, 'ink'), T('{{specs}}', 0.08, 0.44, 0.84, 0.03, 'sans', 'stone', { align: 'center' }), T('{{address}}', 0.08, 0.5, 0.84, 0.03, 'sans', 'stone', { align: 'center' }),
        R(0.42, 0.62, 0.16, 0.002, 'ink', { opacity: 0.3 }), T('Comment *“TOUR”* for the full listing', 0.1, 0.68, 0.8, 0.06, 'display', 'ink', { align: 'center', lineHeight: 1.05 }), sign(1.14, 'ink', 0.55)),
    ],
  },
  {
    id: 'whatx', name: 'What $X Gets You', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['carousel', 'trending'],
    caption: 'What {{shortprice}} gets you in {{city}} right now 👀\n\n{{specs}}, {{h1}} and {{h2}}.\n\nMore or less than you expected? Tell me below 👇\n\nListed by {{name}}, {{brokerage}}',
    pages: [
      P('char', photo('photo:0', 0.36), count(1, 4), head('What *{{shortprice}}* gets you in {{city}}', 0.4, 0.12, 'white', 'center', { shadow: true }), arrow(0.82)),
      P('char', photo('photo:1', 0.08), count(2, 4), bubble('{{h1}}', 1.02)),
      P('char', photo('photo:2', 0.08), count(3, 4), bubble('{{h2}}', 1.02)),
      P('char', count(4, 4), label('{{city}}', 0.26, 'taupe'), head('*{{price}}*', 0.32, 0.13, 'cream'), T('{{specs}}', 0.08, 0.5, 0.84, 0.03, 'sans', 'cream', { align: 'center' }), T('{{h3}}', 0.08, 0.56, 0.84, 0.03, 'sans', 'taupe', { align: 'center' }),
        T('More or less than you expected?', 0.1, 0.76, 0.8, 0.055, 'display', 'cream', { align: 'center', lineHeight: 1.05 }), sign(1.14, 'cream', 0.5)),
    ],
  },
  {
    id: 'guess', name: 'Guess the Price', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['carousel', 'trending'],
    caption: 'Guess the price! 👀 Drop your guess in the comments BEFORE you swipe to the end.\n\nHint: {{h1}}.\n\nListed by {{name}}, {{brokerage}}',
    pages: [
      P('char', photo('photo:0', 0.38), count(1, 4), label('{{beds}} bed  ·  {{baths}} bath  ·  {{city}}', 0.36), head('Guess the *price*', 0.42, 0.14, 'white', 'center', { shadow: true }), sub('answer on the last slide', 0.72), arrow(0.8)),
      P('char', photo('photo:1', 0.08), count(2, 4), bubble('hint: {{h1}}', 1.02)),
      P('char', photo('photo:2', 0.08), count(3, 4), bubble('hint: {{h2}}', 1.02)),
      P('brand', count(4, 4), T('listed at', 0.08, 0.34, 0.84, 0.06, 'italic', 'white', { align: 'center' }), head('{{price}}', 0.42, 0.14, 'white'), T('{{specs}}', 0.08, 0.62, 0.84, 0.03, 'sans', 'white', { align: 'center', opacity: 0.85 }),
        T('Were you *close?*', 0.08, 0.8, 0.84, 0.065, 'display', 'white', { align: 'center' }), sign(1.14)),
    ],
  },
  {
    id: 'details-boxes', name: 'The Details · Numbered', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['carousel'],
    caption: 'Three things that make {{street}} special 👇\n\n{{specs}} · {{price}}\n\nDM me “TOUR” for a private showing.\n\nListed by {{name}}, {{brokerage}}',
    pages: [
      P('char', photo('photo:0', 0.42), count(1, 2), label('{{street}}', 0.36), head('Three things you’ll *love*', 0.42, 0.115, 'white', 'center', { shadow: true }), arrow(0.78)),
      P('cream', count(2, 2, 'stone'), label('The details', 0.1, 'brand'), head('{{street}}', 0.15, 0.08, 'ink'), box('01', '{{h1}}', 0.34), box('02', '{{h2}}', 0.53), box('03', '{{h3}}', 0.72),
        T('{{specs}}  ·  {{price}}', 0.08, 0.95, 0.84, 0.026, 'bold', 'stone', { align: 'center', upper: true, tracking: 0.1 }), sign(1.14, 'ink', 0.55)),
    ],
  },

  // ======================= LOCAL =======================
  {
    id: 'weekend', name: 'This Weekend In…', category: 'local', pillar: 'local', format: 'feed', tags: ['saveable'],
    caption: 'Your weekend in {{city}}, sorted ✨ Save this and send it to whoever you’re making plans with.\n\nWhat am I missing? Drop it below 👇',
    pages: [P('char', photo('sample:5', 0.55), label('This weekend in', 0.14), head('*{{city}}*', 0.19, 0.15, 'white', 'center', { shadow: true }),
      ...['Farmers market, Saturday 9 AM', 'Live music downtown', 'The new brunch spot', 'A trail with the best view', 'Holiday lights walk'].map((t, i) => T(t, 0.08, 0.5 + i * 0.085, 0.84, 0.042, 'italic', 'white', { align: 'center', shadow: true })),
      label('Save this for later', 1.12))],
  },
  {
    id: 'monthly-edit', name: 'The Monthly Edit', category: 'local', pillar: 'local', format: 'feed', tags: ['carousel', 'trending'],
    caption: 'The {{month}} Edit 📰 What’s happening in {{city}}, what the market’s doing, and what I’ve been up to.\n\nSwipe through and save it for later!',
    pages: [
      P('cream', count(1, 4, 'stone'), I('sample:5', 0.22, 0.12, 0.56, 0.6, { radius: -2, placeholder: true }), T('the', 0.08, 0.77, 0.84, 0.06, 'italic', 'ink', { align: 'center' }), head('{{month}} Edit', 0.83, 0.13, 'ink'), label('{{city}} · {{year}}', 1.0, 'stone')),
      P('char', count(2, 4), label('What’s happening', 0.1, 'taupe'), head('Around *town*', 0.15, 0.1, 'cream'), box('01', 'Tree lighting downtown', 0.36, 'cream', 'cream'), box('02', 'Holiday market weekends', 0.55, 'cream', 'cream'), box('03', 'A new restaurant opening', 0.74, 'cream', 'cream')),
      P('cream', count(3, 4, 'stone'), label('The market', 0.1, 'brand'), head('By the *numbers*', 0.15, 0.1, 'ink'),
        ...[['$000K', 'Median sale price'], ['00', 'Days on market'], ['000', 'New listings']].flatMap(([v, k], i) => [T(v, 0.08, 0.38 + i * 0.2, 0.4, 0.09, 'display', 'ink'), T(k, 0.5, 0.42 + i * 0.2, 0.42, 0.028, 'sans', 'stone', { align: 'right' }), R(0.08, 0.53 + i * 0.2, 0.84, 0.002, 'ink', { opacity: 0.12 })]),
        T('Swap in this month’s numbers from your MLS', 0.08, 1.02, 0.84, 0.022, 'sans', 'stone', { align: 'center' })),
      P('char', count(4, 4), label('Me lately', 0.1, 'taupe'), I('headshot', 0.25, 0.18, 0.5, 0.56, { radius: -2 }), T('Two lines about your month: a closing, a favorite meal, a *win*.', 0.1, 0.8, 0.8, 0.052, 'display', 'cream', { align: 'center', lineHeight: 1.1 }), sign(1.14, 'cream', 0.5)),
    ],
  },
  {
    id: 'spot', name: 'Local Spot', category: 'local', pillar: 'local', format: 'feed',
    caption: 'A {{city}} spot you need to try 📍 Why I love it, what to order, and when to go. Tag who you’re bringing!',
    pages: [P('char', I('sample:2', 0, 0, 1, F, { placeholder: true, dim: 0.05 }), R(0.07, 0.78, 0.86, 0.4, 'cream', { radius: 0.008 }), label('Local spot  ·  {{city}}', 0.83, 'brand'),
      head('Name of the *spot*', 0.88, 0.08, 'ink'), T('Order the thing everyone talks about. Go early on Saturdays.', 0.12, 1.01, 0.76, 0.028, 'sans', 'stone', { align: 'center', lineHeight: 1.4 }))],
  },
  {
    id: 'date-spots', name: 'Date Night by Budget', category: 'local', pillar: 'local', format: 'feed', tags: ['saveable'],
    caption: '{{city}} date night at every budget 💕 Save this for your next night out. Which would you pick?',
    pages: [P('char', label('Save this', 0.08, 'taupe'), head('Date night in *{{city}}*', 0.13, 0.1, 'cream'),
      ...[['$', 'Tacos + a sunset walk'], ['$$', 'Wine bar + small plates'], ['$$$', 'Chef’s tasting menu']].flatMap(([p, t], i) => box(p, t, 0.42 + i * 0.22, 'cream', 'cream', 0.17)), sign(1.16, 'cream', 0.45))],
  },
  {
    id: 'starter-pack', name: 'City Starter Pack', category: 'local', pillar: 'local', format: 'feed', tags: ['relocation'],
    caption: 'Moving to {{city}}? Here’s your starter pack 📦 The coffee, the park, the dinner spot and the weekend plan locals swear by.\n\nRelocating? DM me “MOVE” for my full guide.',
    pages: [P('cream', T('The {{city}}', 0.08, 0.06, 0.84, 0.065, 'display', 'ink', { align: 'center' }), T('starter pack', 0.08, 0.13, 0.84, 0.1, 'italic', 'ink', { align: 'center' }),
      ...([[0.08, 0.32, 'Coffee'], [0.52, 0.32, 'Park'], [0.08, 0.76, 'Dinner'], [0.52, 0.76, 'Weekend']] as [number, number, string][]).flatMap(([x, y, t], i) => [I(`sample:${i + 2}`, x, y, 0.4, 0.34, { radius: 0.012, placeholder: true }), T(t, x, y + 0.36, 0.4, 0.022, 'bold', 'stone', { align: 'center', upper: true, tracking: 0.2 })]))],
  },
  {
    id: 'coffee-guide', name: 'Local’s Guide · List', category: 'local', pillar: 'local', format: 'feed', tags: ['saveable'],
    caption: 'A local’s guide to the best coffee in {{city}} ☕️ Save it for your next work-from-café day. Which one is your go-to?',
    pages: [P('char', photo('sample:2', 0.5), T('a local’s guide to', 0.08, 0.16, 0.84, 0.045, 'italic', 'white', { align: 'center', shadow: true }), head('the best coffee in {{city}}', 0.23, 0.1, 'white', 'center', { shadow: true }),
      ...['Shop name — order the cortado', 'Shop name — the pastries', 'Shop name — best for laptops', 'Shop name — the patio', 'Shop name — weekend pick'].map((t, i) => T(t, 0.08, 0.58 + i * 0.075, 0.84, 0.036, 'italic', 'white', { align: 'center', shadow: true })), sign(1.15))],
  },

  // ======================= AUTHORITY =======================
  {
    id: 'meet', name: 'Meet the Agent', category: 'authority', pillar: 'personal', format: 'feed',
    caption: 'Hi, I’m {{first}} 👋 Your {{city}} real estate agent with {{brokerage}}. Three things to know about me ↑ Now tell me one thing about you!',
    pages: [P('cream', I('headshot', 0.22, 0.08, 0.56, 0.64, { radius: -2 }), head('Hi, I’m *{{first}}*', 0.76, 0.1, 'ink'), label('Your {{city}} agent', 0.89, 'brand'),
      T('Coffee snob  ·  Trail runner  ·  Keys-in-hand crier', 0.08, 0.95, 0.84, 0.028, 'sans', 'stone', { align: 'center' }), sign(1.14, 'ink', 0.5))],
  },
  {
    id: 'testimonial', name: 'Client Love · Text', category: 'authority', pillar: 'authority', format: 'feed',
    caption: 'Messages like this are why I do what I do 🥹 Thank you for trusting me with such a big moment.\n\nThinking about a move? I’d love to help.',
    pages: [P('char', photo('photo:2', 0.42), T('the best kind of message to get', 0.08, 0.3, 0.84, 0.05, 'italic', 'white', { align: 'center', shadow: true }),
      bubble('Paste a line from a client text or review here. Short and specific works best!', 0.45, 0.036), T('— Client name, {{city}}', 0.08, 0.72, 0.84, 0.03, 'bold', 'white', { align: 'center', shadow: true }), sign(1.15))],
  },
  {
    id: 'tip', name: 'Buyer Tip', category: 'authority', pillar: 'authority', format: 'feed',
    caption: 'Buyer tip 💡 Get pre-approved before you start touring. You’ll know your real budget, and sellers take your offer more seriously.\n\nQuestions? DM me.',
    pages: [P('char', label('Buyer tip', 0.14, 'taupe'), head('Get pre-approved *before* you tour.', 0.22, 0.115, 'cream'), sub('Sellers take your offer more seriously, and you’ll know your real budget before you fall in love.', 0.7, 'taupe', 'center', 0.032), sign(1.15, 'cream', 0.5))],
  },
  {
    id: 'myth', name: 'Myth vs Fact', category: 'authority', pillar: 'authority', format: 'feed', tags: ['carousel'],
    caption: 'Myth vs. fact 🤔 This one keeps people renting longer than they need to.\n\nWant to know what you’d qualify for? I can connect you with a great local lender.',
    pages: [
      P('char', count(1, 2), label('Myth', 0.3, 'taupe'), head('“You need *20% down* to buy a home.”', 0.36, 0.11, 'cream'), arrow(0.82, 'cream')),
      P('cream', count(2, 2, 'stone'), label('Fact', 0.3, 'brand'), head('Many loans allow *far less* down.', 0.36, 0.11, 'ink'), sub('Ask a lender what you actually qualify for. I’m happy to introduce you to mine.', 0.76, 'stone', 'center', 0.03), sign(1.15, 'ink', 0.5)),
    ],
  },
  {
    id: 'market', name: 'Market Update', category: 'authority', pillar: 'authority', format: 'feed',
    caption: '{{month}} market update for {{city}} 📊 Here’s what it means for you: [one line for buyers, one for sellers].\n\nWant the numbers for your neighborhood? Comment “MARKET”.',
    pages: [P('char', label('{{month}} market update', 0.08, 'taupe'), head('*{{city}}*', 0.13, 0.13, 'cream'),
      ...([[0.08, 0.4, '$000K', 'Median price'], [0.52, 0.4, '00', 'Days on market'], [0.08, 0.7, '000', 'Active listings'], [0.52, 0.7, '0.0', 'Months of supply']] as [number, number, string, string][]).flatMap(([x, y, v, k]) => [B(x, y, 0.4, 0.26, 'cream', { opacity: 0.35 }), T(v, x, y + 0.05, 0.4, 0.085, 'display', 'cream', { align: 'center' }), T(k, x, y + 0.17, 0.4, 0.02, 'bold', 'taupe', { align: 'center', upper: true, tracking: 0.16 })]),
      T('Replace with your MLS numbers', 0.08, 1.02, 0.84, 0.02, 'sans', 'taupe', { align: 'center', opacity: 0.7 }), sign(1.15, 'cream', 0.5))],
  },
  {
    id: 'checklist', name: 'First-Time Buyer Checklist', category: 'authority', pillar: 'authority', format: 'feed', tags: ['carousel', 'saveable'],
    caption: 'First-time buyer? Save this checklist ✅ The whole process, start to keys. Which step feels scariest? Tell me and I’ll make a post about it.',
    pages: [
      P('char', photo('photo:1', 0.45), count(1, 2), T('the first-time buyer', 0.08, 0.4, 0.84, 0.055, 'italic', 'white', { align: 'center', shadow: true }), head('Checklist', 0.48, 0.16, 'white', 'center', { shadow: true }), label('Save this for later', 0.72), arrow(0.79)),
      P('cream', count(2, 2, 'stone'), ...['Check your credit', 'Set a monthly budget', 'Get pre-approved', 'Must-haves vs nice-to-haves', 'Tour homes with your agent', 'Make an offer', 'Schedule the inspection', 'Close and get the keys'].flatMap((t, i) => [B(0.1, 0.1 + i * 0.12, 0.045, 0.045, 'ink', { opacity: 0.6, radius: 0.006 }), T(t, 0.19, 0.098 + i * 0.12, 0.72, 0.042, 'display', 'ink')]), sign(1.15, 'ink', 0.5)),
    ],
  },
  {
    id: 'never', name: 'What I’d Never Do Buying in…', category: 'authority', pillar: 'authority', format: 'feed', tags: ['carousel', 'trending'],
    caption: 'What I’d never do if I was buying in {{city}} right now 🙅 From someone who sees these mistakes every week. Save this for when you start looking.',
    pages: [
      P('char', photo('photo:0', 0.55), count(1, 3), label('From a local agent', 0.3), head('What I’d *never* do buying in {{city}} right now', 0.36, 0.1, 'white', 'center', { shadow: true }), arrow(0.86)),
      P('cream', count(2, 3, 'stone'), T('01', 0.08, 0.16, 0.84, 0.16, 'italic', 'brand', { align: 'center' }), head('Waive the inspection just to *win*.', 0.4, 0.09, 'ink'), sub('There are smarter ways to stay competitive without flying blind. Ask me how.', 0.74, 'stone', 'center', 0.03)),
      P('cream', count(3, 3, 'stone'), T('02', 0.08, 0.16, 0.84, 0.16, 'italic', 'brand', { align: 'center' }), head('Shop for a house *before* a lender.', 0.4, 0.09, 'ink'), sub('Knowing your real budget first saves heartbreak, and time.', 0.74, 'stone', 'center', 0.03), sign(1.15, 'ink', 0.5)),
    ],
  },
  {
    id: 'oh-questions', name: 'Open House Questions', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saveable'],
    caption: 'Questions to ask at your next open house 📝 Screenshot this before you go!',
    pages: [P('cream', label('Screenshot this', 0.07, 'brand'), head('Ask these at the *open house*', 0.12, 0.085, 'ink'),
      ...['Why are the sellers moving?', 'How old are the roof and HVAC?', 'Any offers yet?', 'What’s included in the sale?'].flatMap((t, i) => box(String(i + 1).padStart(2, '0'), t, 0.37 + i * 0.18, 'ink', 'ink', 0.14)), sign(1.15, 'ink', 0.5))],
  },
  {
    id: 'seller-five', name: 'Before You List', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saveable'],
    caption: 'Thinking about selling in {{city}}? Do these first 🏡 Want a custom plan for your home? Comment “SELL”.',
    pages: [P('char', I('photo:1', 0.08, 0.06, 0.84, 0.42, { radius: 0.01, dim: 0.1 }), label('For sellers', 0.54, 'taupe'), head('Do these *before* you list', 0.59, 0.085, 'cream'),
      ...['Declutter every closet', 'Fix the small stuff', 'Deep clean, then photos'].map((t, i) => T(`0${i + 1}   ${t}`, 0.14, 0.82 + i * 0.075, 0.72, 0.036, 'display', 'cream')), sign(1.16, 'cream', 0.45))],
  },
  {
    id: 'process', name: 'Working With Me', category: 'authority', pillar: 'personal', format: 'feed', tags: ['carousel'],
    caption: 'What working with me actually looks like, from the first DM to the keys 🗝 Questions? My DMs are open.',
    pages: [
      P('char', photo('photo:3', 0.45), count(1, 4), head('What working with me *actually* looks like', 0.38, 0.105, 'white', 'center', { shadow: true }), arrow(0.82)),
      P('cream', count(2, 4, 'stone'), T('01', 0.08, 0.2, 0.84, 0.14, 'italic', 'brand', { align: 'center' }), head('We start with a *plan*, not a showing.', 0.42, 0.085, 'ink'), sub('Budget, timeline, must-haves. One coffee, one hour.', 0.74, 'stone', 'center', 0.03)),
      P('cream', count(3, 4, 'stone'), T('02', 0.08, 0.2, 0.84, 0.14, 'italic', 'brand', { align: 'center' }), head('You see the right homes *first*.', 0.42, 0.085, 'ink'), sub('New listings to your phone the day they hit, plus the ones that never do.', 0.74, 'stone', 'center', 0.03)),
      P('cream', count(4, 4, 'stone'), T('03', 0.08, 0.2, 0.84, 0.14, 'italic', 'brand', { align: 'center' }), head('I negotiate like it’s *my* money.', 0.42, 0.085, 'ink'), sub('Then I stay with you through inspection, appraisal and closing.', 0.74, 'stone', 'center', 0.03), sign(1.15, 'ink', 0.5)),
    ],
  },

  // ======================= TEXT POSTS =======================
  ...([
    ['text-zestimate', 'char', 'cream', 'Your home is worth more than a *Zestimate*.', 'Online estimates can’t see your new kitchen. I can. Want a real number? DM me.'],
    ['text-headlines', 'brand', 'white', 'Buy when it makes sense for *your life*, not the headlines.', 'Every situation is different. If you want to talk through yours, I’m here.'],
    ['text-sign', 'cream', 'ink', 'If you’ve been thinking about moving, this is your *sign*.', 'No pressure, just a plan. Send me a message.'],
    ['text-paint', 'taupe', 'ink', 'Hot take: the house with the ugly paint is the *best deal* on the street.', 'Paint is cheap. Location isn’t. Agree or disagree?'],
  ] as const).map(([id, bg, c, line, cap]): Template => ({
    id, name: `Text · ${line.replace(/\*/g, '').split(' ').slice(0, 4).join(' ')}…`, category: 'text', pillar: 'personal', format: 'feed', caption: cap,
    pages: [P(bg, head(line, 0.36, 0.1, c, 'center', { lineHeight: 1.05 }), sign(1.15, c, 0.55))],
  })),
  {
    id: 'text-photo', name: 'Text on Photo · Honest Take', category: 'text', pillar: 'personal', format: 'feed',
    caption: 'An honest take after years of doing this in {{city}}. Agree?',
    pages: [P('char', photo('sample:5', 0.55), T('my honest take after years of selling homes in {{city}}:', 0.12, 0.42, 0.76, 0.04, 'bold', 'white', { align: 'center', shadow: true, lineHeight: 1.3 }), T('the best house is the one you can *actually* relax in.', 0.1, 0.62, 0.8, 0.07, 'display', 'white', { align: 'center', shadow: true, lineHeight: 1.05 }))],
  },

  // ======================= STORIES =======================
  {
    id: 'story-poll', name: 'Story · This or That', category: 'story', pillar: 'listing', format: 'story', needsListing: true,
    caption: 'This or that? Vote in my story!',
    pages: [P('cream', label('This or that?', 0.1, 'brand'), I('photo:1', 0.06, 0.2, 0.88, 0.66, { radius: 0.02 }), T('A', 0.1, 0.24, 0.1, 0.05, 'bold', 'ink', { align: 'center', highlight: 'white' }),
      I('photo:2', 0.06, 0.9, 0.88, 0.66, { radius: 0.02 }), T('B', 0.1, 0.94, 0.1, 0.05, 'bold', 'ink', { align: 'center', highlight: 'white' }), T('add the poll sticker here', 0.08, 1.63, 0.84, 0.03, 'italic', 'stone', { align: 'center' }))],
  },
  {
    id: 'story-qa', name: 'Story · Ask Me Anything', category: 'story', pillar: 'personal', format: 'story',
    caption: 'Ask me anything about buying in {{city}}!',
    pages: [P('char', photo('photo:3', 0.35, S), T('ask me anything about buying in {{city}}', 0.1, 0.62, 0.8, 0.05, 'bold', 'white', { align: 'center', shadow: true, lineHeight: 1.25 }), R(0.12, 0.86, 0.76, 0.3, 'white', { radius: 0.04, opacity: 0.92 }), T('question sticker goes here', 0.12, 0.99, 0.76, 0.028, 'sans', 'stone', { align: 'center' }))],
  },
  {
    id: 'story-oh', name: 'Story · Open House', category: 'story', pillar: 'listing', format: 'story', needsListing: true,
    caption: 'Open house {{ohdate}}!',
    pages: [P('char', photo('photo:0', 0.3, S), T('open house this weekend', 0.1, 0.5, 0.8, 0.05, 'bold', 'white', { align: 'center', shadow: true }), head('{{ohdate}}', 0.6, 0.09, 'white', 'center', { shadow: true }),
      bubble('{{ohtime}}  ·  {{street}}', 0.86, 0.034), R(0.3, 1.36, 0.4, 0.075, 'white', { radius: 0.0375 }), T('GET DETAILS', 0.3, 1.381, 0.4, 0.03, 'bold', 'brand', { align: 'center', tracking: 0.1 }))],
  },
  // ---- lead magnets: promote a Curbside lead page ("link in bio") ----
  {
    id: 'lm-guide', name: 'Free Guide', category: 'leads', pillar: 'leads', format: 'feed', tags: ['saveable'],
    caption: 'Buying your first home? I put everything in one free guide: pre-approval, offers, inspections and the closing-day mistake that costs buyers the most.\n\nGrab it at the link in my bio.',
    pages: [P('cream', I('photo:1', 0.1, 0.08, 0.8, 0.5, { radius: -2 }), label('Free guide', 0.64, 'brand'), head('The first-time *buyer* guide', 0.69, 0.095, 'ink'), sub('Every step from pre-approval to keys.', 0.95, 'stone', 'center', 0.03), T('Link in bio', 0.3, 1.04, 0.4, 0.024, 'bold', 'ink', { align: 'center', upper: true, tracking: 0.2, highlight: 'sand' }), sign(1.16, 'ink', 0.5))],
  },
  {
    id: 'lm-value', name: 'Home Value', category: 'leads', pillar: 'leads', format: 'feed',
    caption: 'Curious what your home would sell for in {{city}} right now? I’ll look at recent sales near you and send a free value range. No pressure, no algorithm.\n\nTap the link in my bio.',
    pages: [P('char', photo('photo:0', 0.55), frame(), label('{{city}} homeowners', 0.3), head('What is your home *worth* today?', 0.36, 0.11, 'white', 'center', { shadow: true }), sub('A free value range from a local agent, based on recent sales near you.', 0.78, 'white', 'center', 0.03), T('Link in bio', 0.3, 0.98, 0.4, 0.024, 'bold', 'ink', { align: 'center', upper: true, tracking: 0.2, highlight: 'cream' }), sign(1.13))],
  },
  {
    id: 'lm-checklist', name: 'Seller Checklist', category: 'leads', pillar: 'leads', format: 'feed', tags: ['saveable'],
    caption: 'Thinking of selling this year? Here’s what to do 30 days, 2 weeks and 1 day before you list. The full checklist is free at the link in my bio.',
    pages: [P('char', label('Free seller checklist', 0.12, 'taupe'), head('Selling *this year?*', 0.18, 0.12, 'cream'),
      ...box('1', '30 days out: fix the small things', 0.46, 'cream', 'cream', 0.13), ...box('2', '2 weeks out: declutter and deep clean', 0.63, 'cream', 'cream', 0.13), ...box('3', 'Photo day: lights on, counters clear', 0.8, 'cream', 'cream', 0.13),
      T('Full checklist: link in bio', 0.1, 1.02, 0.8, 0.024, 'bold', 'cream', { align: 'center', upper: true, tracking: 0.16 }), sign(1.15, 'cream', 0.5))],
  },
  {
    id: 'lm-quiz', name: 'Neighborhood Quiz', category: 'leads', pillar: 'leads', format: 'feed',
    caption: 'Moving to {{city}} and not sure where to start? Take my 6-question quiz and I’ll send the areas that fit how you want to live.\n\nLink in bio.',
    pages: [P('cream', label('Quiz', 0.1, 'brand'), head('Which part of *{{city}}* fits your life?', 0.15, 0.1, 'ink'), I('photo:0', 0.1, 0.48, 0.8, 0.5, { radius: 0.02 }), T('6 questions · link in bio', 0.1, 1.06, 0.8, 0.024, 'bold', 'ink', { align: 'center', upper: true, tracking: 0.16 }), sign(1.16, 'ink', 0.5))],
  },
  {
    id: 'story-lm', name: 'Story · Free Guide', category: 'story', pillar: 'leads', format: 'story',
    caption: 'Free guide at the link in my bio.',
    pages: [P('char', photo('photo:1', 0.4, S), label('Free for you', 0.5), head('Get my *free* guide', 0.56, 0.12, 'white', 'center', { shadow: true }), bubble('Tap the link sticker', 0.84, 0.034), arrow(0.95), sign(1.62))],
  },
  {
    id: 'story-jl', name: 'Story · Listing Drop', category: 'story', pillar: 'listing', format: 'story', needsListing: true,
    caption: 'Just listed!',
    pages: [P('char', photo('photo:0', 0.32, S), label('This week’s listing drop', 0.58), head('Just *listed*', 0.64, 0.13, 'white', 'center', { shadow: true }), bubble('{{specs}}  ·  {{price}}', 0.86, 0.032), T('DM me “TOUR”', 0.08, 1.5, 0.84, 0.036, 'bold', 'white', { align: 'center', shadow: true }))],
  },
  {
    id: 'story-weekend', name: 'Story · Weekend Picks', category: 'story', pillar: 'local', format: 'story',
    caption: 'My weekend picks!',
    pages: [P('char', photo('sample:5', 0.35, S), T('my honest weekend picks in {{city}}', 0.1, 0.4, 0.8, 0.045, 'bold', 'white', { align: 'center', shadow: true, lineHeight: 1.25 }), T('tap through for all five', 0.1, 0.56, 0.8, 0.04, 'italic', 'white', { align: 'center', shadow: true }))],
  },
  {
    id: 'story-text', name: 'Story · Client Text', category: 'story', pillar: 'authority', format: 'story',
    caption: 'This made my week.',
    pages: [P('char', photo('photo:1', 0.3, S), T('texts like this make my week', 0.1, 0.62, 0.8, 0.05, 'italic', 'white', { align: 'center', shadow: true }), bubble('Paste a short client text here. Keep it real!', 0.76, 0.036),
      T('Can I help you next?', 0.1, 1.06, 0.8, 0.045, 'display', 'white', { align: 'center', shadow: true }), R(0.3, 1.18, 0.4, 0.075, 'white', { radius: 0.0375 }), T('SEND ME A DM', 0.3, 1.201, 0.4, 0.03, 'bold', 'brand', { align: 'center', tracking: 0.1 }))],
  },

  // ======================= SEASONAL =======================
  {
    id: 'thanksgiving', name: 'Happy Thanksgiving', category: 'seasonal', pillar: 'personal', format: 'feed',
    caption: 'Happy Thanksgiving, {{city}} 🧡 So grateful for every client, neighbor and friend who made this year special.',
    pages: [P('cream', label('With gratitude', 0.3, 'brand'), head('Happy *Thanksgiving*', 0.36, 0.13, 'ink'), sub('Grateful for every client, neighbor and friend in {{city}}.', 0.72, 'stone', 'center', 0.032), sign(1.14, 'ink', 0.55))],
  },
  {
    id: 'small-biz', name: 'Shop Small Saturday', category: 'seasonal', pillar: 'local', format: 'feed',
    caption: 'Shop Small Saturday 🛍 My favorite local shops in {{city}}. Tag your favorite so I can add it to my list!',
    pages: [P('char', photo('sample:2', 0.55), label('Shop small Saturday', 0.16), head('My favorite shops in *{{city}}*', 0.22, 0.1, 'white', 'center', { shadow: true }),
      ...['The bookshop on Main', 'The plant store', 'The corner bakery', 'The vintage market'].map((t, i) => T(t, 0.08, 0.62 + i * 0.08, 0.84, 0.042, 'italic', 'white', { align: 'center', shadow: true })), sign(1.15))],
  },
  {
    id: 'holidays', name: 'Happy Holidays', category: 'seasonal', pillar: 'personal', format: 'feed',
    caption: 'Happy holidays from my family to yours ✨ Thank you for an amazing {{year}}.',
    pages: [P('char', frame(F, 'gold', 0.5), label('From my family to yours', 0.3, 'gold'), head('Happy *Holidays*', 0.36, 0.15, 'cream'), sub('Thank you for an amazing {{year}}.', 0.72, 'taupe', 'center', 0.032), sign(1.12, 'cream', 0.5))],
  },
  {
    id: 'year-review', name: 'My Year in Real Estate', category: 'seasonal', pillar: 'personal', format: 'feed', tags: ['carousel'],
    caption: 'My {{year}} in real estate 🗝 Thank you to every client who trusted me this year. Here’s to the next one!',
    pages: [
      P('char', photo('photo:0', 0.5), count(1, 2), T('my {{year}} in', 0.08, 0.42, 0.84, 0.06, 'italic', 'white', { align: 'center', shadow: true }), head('Real Estate', 0.5, 0.15, 'white', 'center', { shadow: true }), arrow(0.8)),
      P('cream', count(2, 2, 'stone'), ...[['00', 'Homes closed'], ['00', 'Clients helped'], ['000', 'Showings'], ['01', 'Favorite moment: write it here']].flatMap(([v, k], i) => [T(v, 0.08, 0.1 + i * 0.25, 0.36, 0.13, 'italic', 'brand'), T(k, 0.42, 0.16 + i * 0.25, 0.5, 0.036, 'display', 'ink')]), sign(1.15, 'ink', 0.5)),
    ],
  },
  {
    id: 'new-year', name: 'Moving Next Year?', category: 'seasonal', pillar: 'authority', format: 'feed',
    caption: 'Thinking about moving next year? The best moves start with a plan, not a listing. DM me “PLAN” and let’s map yours out.',
    pages: [P('sage', label('Next year', 0.3, 'ink'), head('Thinking about moving? Let’s make a *plan*.', 0.36, 0.105, 'ink', 'center', { lineHeight: 1.05 }), arrow(0.8, 'ink'), sign(1.15, 'ink', 0.55))],
  },
  ...MORE_TEMPLATES,
];

export const templateById = (id?: string) => TEMPLATES.find((t) => t.id === id);

/** Five done-for-you picks per week, balanced across content pillars, rotating weekly. */
export function weeklyPicks(hasListing: boolean, now = new Date()): Template[] {
  const week = Math.floor((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / (7 * 86400000));
  const month = now.getMonth();
  const pool = (p: Template['pillar']) => TEMPLATES.filter((t) => t.pillar === p && t.format === 'feed' && (hasListing || !t.needsListing));
  const pick = (arr: Template[], k: number) => (arr.length ? arr[(week + k) % arr.length] : undefined);
  const seasonal = TEMPLATES.filter((t) => t.category === 'seasonal' && ((month === 10 && ['thanksgiving', 'small-biz'].includes(t.id)) || (month === 11 && ['holidays', 'year-review', 'new-year'].includes(t.id))));
  const picks = [
    hasListing ? pick(pool('listing').filter((t) => t.tags?.includes('trending')), 0) : undefined,
    pick(pool('local'), 0),
    pick(pool('authority'), 0),
    seasonal.length ? seasonal[week % seasonal.length] : pick(pool('personal'), 0),
    pick(pool('authority'), 3),
    hasListing ? undefined : pick(pool('local'), 2),
  ].filter(Boolean) as Template[];
  return [...new Map(picks.map((t) => [t.id, t])).values()].slice(0, 5);
}

