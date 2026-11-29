import { A, B, I, Layer, Page, R, T, Template } from './design';

/*
 * Library expansion, Nov 2026. Formats mirror what sells most in realtor template bundles
 * (black-and-white minimal, black-and-gold luxury, neutral editorial): just listed collages,
 * price improved, back on market, tips lists ("what buyers notice", "nobody warns you"),
 * reasons to hire an agent, this-or-that, glossary, checklists, FAQ, day in the life,
 * referral thank-you, seasonal maintenance. Layouts and copy are original.
 */
const P = (bg: string, ...layers: (Layer | Layer[])[]): Page => ({ bg, layers: layers.flat() });
const F = 1.25;
const S = 16 / 9;
const kick = (t: string, y: number, c = 'ink', align: 'left' | 'center' = 'center', x = 0.08, w = 0.84) => T(t, x, y, w, 0.022, 'bold', c, { align, upper: true, tracking: 0.24 });
const big = (t: string, y: number, size = 0.11, c = 'ink', align: 'left' | 'center' = 'center', x = 0.08, w = 0.84, extra: Partial<Layer> = {}) => T(t, x, y, w, size, 'display', c, { align, lineHeight: 1.0, ...extra });
const body = (t: string, y: number, c = 'stone', align: 'left' | 'center' = 'center', size = 0.03, x = 0.1, w = 0.8) => T(t, x, y, w, size, 'sans', c, { align, lineHeight: 1.4 });
const sig = (y: number, c = 'ink', op = 0.55) => T('{{name}}  ·  {{brokerage}}', 0.08, y, 0.84, 0.019, 'bold', c, { align: 'center', upper: true, tracking: 0.18, opacity: op });
const rule = (y: number, c = 'ink', x = 0.42, w = 0.16) => R(x, y, w, 0.003, c, { opacity: 0.6 });
const n = (i: number, total: number, c = 'stone') => T(`${String(i).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, 0.7, 0.05, 0.24, 0.02, 'bold', c, { align: 'right', tracking: 0.12 });
const swipe = (y: number, c = 'ink') => [T('Swipe', 0.3, y, 0.3, 0.02, 'bold', c, { align: 'right', upper: true, tracking: 0.2 }), A(0.62, y + 0.004, 0.08, c)];
const row = (num: string, text: string, y: number, c = 'ink', accent = 'brand') => [
  T(num, 0.1, y, 0.12, 0.05, 'italic', accent),
  T(text, 0.23, y + 0.006, 0.67, 0.034, 'sans', c, { lineHeight: 1.3 }),
  R(0.1, y + 0.1, 0.8, 0.0015, c, { opacity: 0.18 }),
];
const tick = (text: string, y: number, c = 'ink') => [B(0.1, y, 0.04, 0.04, c, { opacity: 0.7 }), T(text, 0.18, y + 0.002, 0.72, 0.032, 'sans', c, { lineHeight: 1.25 })];

export const MORE_TEMPLATES: Template[] = [
  // ---------------- Listings: black & white minimal ----------------
  {
    id: 'bw-listed', name: 'Just Listed · Minimal B&W', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['bestseller look'],
    caption: 'Just listed: {{address}}.\n\n{{specs}} · {{price}}\n\nComment “TOUR” for a private showing.\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('white', I('photo:0', 0.06, 0.05, 0.88, 0.72, { radius: 0 }), kick('Just listed', 0.83, 'ink', 'left', 0.06), big('{{street}}', 0.87, 0.08, 'ink', 'left', 0.06, 0.88),
      T('{{specs}}', 0.06, 1.0, 0.6, 0.024, 'sans', 'stone'), T('{{price}}', 0.6, 0.995, 0.34, 0.034, 'bold', 'ink', { align: 'right' }), R(0.06, 1.06, 0.88, 0.002, 'ink'), sig(1.14, 'ink', 0.6))],
  },
  {
    id: 'bw-collage', name: 'Just Listed · 3-Photo Collage', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Just listed in {{city}}! {{street}}\n\n{{h1}}, {{h2}} and {{h3}}.\n{{specs}} · {{price}}\n\nDM me for the full tour.',
    pages: [P('white', I('photo:0', 0.05, 0.05, 0.9, 0.56), I('photo:1', 0.05, 0.63, 0.44, 0.3), I('photo:2', 0.51, 0.63, 0.44, 0.3),
      kick('Just listed', 0.97, 'ink'), big('{{street}}', 1.01, 0.06, 'ink'), T('{{specs}}  ·  {{price}}', 0.08, 1.1, 0.84, 0.022, 'bold', 'stone', { align: 'center', upper: true, tracking: 0.1 }), sig(1.17, 'ink', 0.5))],
  },
  {
    id: 'bw-details', name: 'Listing Details · 3 Slides', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['carousel'],
    caption: 'All the details on {{street}} 👇\n\n{{specs}} · {{price}}\n\nSave this and DM me “TOUR” to see it.',
    pages: [
      P('char', I('photo:0', 0, 0, 1, F, { dim: 0.35 }), n(1, 3, 'white'), kick('New listing', 0.62, 'white'), big('{{street}}', 0.67, 0.1, 'white'), T('{{city}}', 0.08, 0.86, 0.84, 0.05, 'italic', 'white', { align: 'center' }), ...swipe(1.12, 'white')),
      P('white', n(2, 3), kick('The highlights', 0.12), big('Why you’ll *love* it', 0.17, 0.085), ...row('01', '{{h1}}', 0.42), ...row('02', '{{h2}}', 0.6), ...row('03', '{{h3}}', 0.78), ...swipe(1.12)),
      P('paper', n(3, 3), I('photo:1', 0.08, 0.1, 0.84, 0.5), kick('Offered at', 0.66), big('{{price}}', 0.71, 0.1), T('{{beds}} beds  ·  {{baths}} baths  ·  {{sqft}} sq ft', 0.08, 0.86, 0.84, 0.026, 'bold', 'stone', { align: 'center', upper: true, tracking: 0.1 }), body('DM me “TOUR” for a private showing.', 0.94), sig(1.15)),
    ],
  },
  {
    id: 'swipe-tour', name: 'Swipe the Tour · 5 Slides', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['carousel', 'saves'],
    caption: 'Take the tour of {{street}} 🏡 Swipe through every room.\n\n{{specs}} · {{price}}\n\nWhich room is your favorite?',
    pages: [
      P('char', I('photo:0', 0, 0, 1, F, { dim: 0.3 }), n(1, 5, 'white'), kick('Take the tour', 0.72, 'white'), big('{{street}}', 0.77, 0.09, 'white'), ...swipe(1.12, 'white')),
      P('char', I('photo:1', 0, 0, 1, F), n(2, 5, 'white'), T('{{h1}}', 0.06, 1.09, 0.88, 0.03, 'sans', 'ink', { highlight: 'white', lineHeight: 1.5 })),
      P('char', I('photo:2', 0, 0, 1, F), n(3, 5, 'white'), T('{{h2}}', 0.06, 1.09, 0.88, 0.03, 'sans', 'ink', { highlight: 'white', lineHeight: 1.5 })),
      P('char', I('photo:3', 0, 0, 1, F), n(4, 5, 'white'), T('{{h3}}', 0.06, 1.09, 0.88, 0.03, 'sans', 'ink', { highlight: 'white', lineHeight: 1.5 })),
      P('paper', n(5, 5), kick('Your favorite room?', 0.32), big('Want to see it *in person*?', 0.38, 0.1), body('{{specs}}  ·  {{price}}', 0.66, 'stone', 'center', 0.028), body('DM me “TOUR”', 0.74, 'ink', 'center', 0.034), sig(1.15)),
    ],
  },
  {
    id: 'price-improved', name: 'Price Improved', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'New price on {{street}}! Now {{price}}.\n\n{{specs}}. This one is worth a second look.\n\nDM me to set up a showing.',
    pages: [P('char', I('photo:0', 0, 0, 1, F, { dim: 0.42 }), B(0.08, 0.3, 0.84, 0.46, 'white', { opacity: 0.7 }), kick('Price improved', 0.36, 'white'), big('{{price}}', 0.42, 0.12, 'white'), T('{{street}}', 0.08, 0.6, 0.84, 0.045, 'italic', 'white', { align: 'center' }), sig(1.14, 'white', 0.7))],
  },
  {
    id: 'back-market', name: 'Back on the Market', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true,
    caption: 'Back on the market! {{street}} in {{city}} is available again.\n\n{{specs}} · {{price}}\n\nSecond chances don’t last. DM me.',
    pages: [P('white', I('photo:0', 0.08, 0.08, 0.84, 0.66, { radius: -2 }), big('Back on the *market*', 0.8, 0.085), T('{{street}}  ·  {{price}}', 0.08, 0.98, 0.84, 0.024, 'bold', 'stone', { align: 'center', upper: true, tracking: 0.12 }), sig(1.14))],
  },
  {
    id: 'gold-listed', name: 'Just Listed · Black & Gold', category: 'listing', pillar: 'listing', format: 'feed', needsListing: true, tags: ['luxury'],
    caption: 'Introducing {{address}}.\n\n{{specs}} · Offered at {{price}}\n\nPrivate showings by appointment.\n\nListed by {{name}}, {{brokerage}}',
    pages: [P('char', B(0.05, 0.04, 0.9, 1.17, 'gold', { opacity: 0.8 }), kick('Introducing', 0.09, 'gold'), I('photo:0', 0.12, 0.14, 0.76, 0.66), big('{{street}}', 0.85, 0.075, 'cream', 'center', 0.08, 0.84, { upper: true, tracking: 0.08 }),
      rule(0.96, 'gold'), T('Offered at {{price}}', 0.08, 0.99, 0.84, 0.03, 'italic', 'gold', { align: 'center' }), sig(1.12, 'cream', 0.6))],
  },
  // ---------------- Tips (the most-saved text posts) ----------------
  {
    id: 'buyers-notice', name: 'What Buyers Notice First', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'Selling soon? These are the first things buyers notice when they walk in. Save this before your listing photos.',
    pages: [P('paper', kick('For sellers', 0.1), big('What buyers notice in the first *10 seconds*', 0.15, 0.085), ...row('01', 'How it smells', 0.5), ...row('02', 'How bright it feels', 0.64), ...row('03', 'Clutter on the counters', 0.78), ...row('04', 'The front door', 0.92), sig(1.15))],
  },
  {
    id: 'nobody-warns', name: 'Nobody Warns You About', category: 'authority', pillar: 'authority', format: 'feed', tags: ['carousel', 'saves'],
    caption: 'The part of buying a home nobody warns you about 👀 First-time buyers, save this.',
    pages: [
      P('char', n(1, 2, 'taupe'), kick('First-time buyers', 0.32, 'taupe'), big('The part of buying *nobody* warns you about', 0.38, 0.1, 'cream'), ...swipe(1.1, 'cream')),
      P('paper', n(2, 2), kick('Closing costs', 0.14, 'brand'), big('Plan for them on top of your *down payment*.', 0.2, 0.08), body('Ask your lender for an estimate early, so it isn’t a surprise at the table.', 0.5),
        ...tick('Inspection', 0.66), ...tick('Moving costs', 0.74), ...tick('Insurance', 0.82), ...tick('Day-one repairs', 0.9), sig(1.15)),
    ],
  },
  {
    id: 'ready-signs', name: '5 Signs You’re Ready to Buy', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'How many of these are you? 5 signs you might be ready to buy. Tell me your number below 👇',
    pages: [P('white', kick('Checklist', 0.08, 'brand'), big('5 signs you’re *ready* to buy', 0.13, 0.085), ...tick('Your rent keeps going up', 0.38), ...tick('You plan to stay 5+ years', 0.5), ...tick('You have savings set aside', 0.62), ...tick('You’ve talked to a lender', 0.74), ...tick('You’re tired of asking permission', 0.86), sig(1.15))],
  },
  {
    id: 'why-agent', name: 'Why Hire an Agent · 4 Slides', category: 'authority', pillar: 'authority', format: 'feed', tags: ['carousel'],
    caption: 'Thinking about doing it alone? Here’s what an agent actually does for you. Save this, and send it to a friend who’s house hunting.',
    pages: [
      P('char', I('photo:0', 0, 0, 1, F, { dim: 0.55 }), n(1, 4, 'white'), kick('Real talk', 0.36, 'white'), big('Why hire an *agent*?', 0.42, 0.12, 'white'), ...swipe(1.1, 'white')),
      P('paper', n(2, 4), T('01', 0.08, 0.16, 0.84, 0.16, 'italic', 'brand', { align: 'center' }), big('Pricing it *right*', 0.42, 0.09), body('Recent sales, not guesses, so you don’t overpay or leave money on the table.', 0.62)),
      P('paper', n(3, 4), T('02', 0.08, 0.16, 0.84, 0.16, 'italic', 'brand', { align: 'center' }), big('Spotting problems *early*', 0.42, 0.09), body('Inspections, disclosures, deadlines: I read the fine print so you don’t have to.', 0.62)),
      P('paper', n(4, 4), T('03', 0.08, 0.16, 0.84, 0.16, 'italic', 'brand', { align: 'center' }), big('Negotiating for *you*', 0.42, 0.09), body('Repairs, credits and terms. Questions? DM me, no pressure.', 0.62), sig(1.15)),
    ],
  },
  {
    id: 'seller-mistakes', name: '3 Mistakes Sellers Make', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: '3 mistakes I see sellers make in {{city}} (and how to avoid them). Thinking of selling this year? DM me “PLAN”.',
    pages: [P('char', kick('For sellers', 0.08, 'taupe'), big('3 mistakes sellers *make*', 0.13, 0.09, 'cream'), ...row('01', 'Pricing high “to leave room”', 0.42, 'cream', 'gold'), ...row('02', 'Skipping small repairs', 0.6, 'cream', 'gold'), ...row('03', 'Listing before it’s photo-ready', 0.78, 'cream', 'gold'), sig(1.15, 'cream'))],
  },
  {
    id: 'this-or-that', name: 'This or That', category: 'authority', pillar: 'personal', format: 'feed', tags: ['comments'],
    caption: 'This or that? 🤔 Tell me in the comments!',
    pages: [P('white', kick('This or that?', 0.06, 'ink'), I('photo:1', 0.05, 0.12, 0.44, 0.78), I('photo:3', 0.51, 0.12, 0.44, 0.78), T('*This*', 0.05, 0.94, 0.44, 0.06, 'display', 'ink', { align: 'center' }), T('*That*', 0.51, 0.94, 0.44, 0.06, 'display', 'ink', { align: 'center' }), body('Comment your pick', 1.06, 'stone', 'center', 0.026), sig(1.15))],
  },
  {
    id: 'glossary', name: 'Real Estate Terms, Explained', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'Real estate terms, in plain English 📖 Which one confused you the most? Save this for later.',
    pages: [P('paper', kick('Plain English', 0.07, 'brand'), big('Real estate terms, *explained*', 0.11, 0.08),
      T('Pre-approval', 0.1, 0.34, 0.8, 0.04, 'display', 'ink'), body('A lender’s written okay for a loan amount, after checking your finances.', 0.4, 'stone', 'left', 0.028),
      T('Contingency', 0.1, 0.56, 0.8, 0.04, 'display', 'ink'), body('A condition in your offer, like a good inspection, that must be met.', 0.62, 'stone', 'left', 0.028),
      T('Escrow', 0.1, 0.78, 0.8, 0.04, 'display', 'ink'), body('A neutral third party holds the money and papers until closing.', 0.84, 'stone', 'left', 0.028), sig(1.15))],
  },
  {
    id: 'under-contract-dos', name: 'Under Contract: Do’s & Don’ts', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'Just went under contract? Read this before you buy that couch 🛋 Save it for your closing.',
    pages: [P('white', kick('Under contract?', 0.07, 'brand'), big('Do’s & *don’ts*', 0.11, 0.1),
      T('Do', 0.1, 0.32, 0.38, 0.045, 'italic', 'brand'), ...['Keep your job steady', 'Save every document', 'Answer your lender fast'].map((t, i) => body(t, 0.4 + i * 0.12, 'ink', 'left', 0.028, 0.1, 0.38)),
      T('Don’t', 0.54, 0.32, 0.38, 0.045, 'italic', 'brand'), ...['Open new credit', 'Make big purchases', 'Move money around'].map((t, i) => body(t, 0.4 + i * 0.12, 'ink', 'left', 0.028, 0.54, 0.38)),
      R(0.5, 0.33, 0.002, 0.6, 'ink', { opacity: 0.2 }), sig(1.15))],
  },
  {
    id: 'did-you-know', name: 'Did You Know?', category: 'authority', pillar: 'authority', format: 'feed',
    caption: 'Did you know? Most offers include an inspection contingency, which lets you renegotiate or walk away if something big turns up. Questions? Ask me below.',
    pages: [P('sand', kick('Did you know?', 0.24, 'ink'), big('You can ask for repairs *after* the inspection.', 0.3, 0.095), rule(0.72), body('An inspection contingency gives you room to renegotiate, or walk away, if something big turns up.', 0.78, 'ink', 'center', 0.028), sig(1.15))],
  },
  {
    id: 'faq', name: 'Ask Me Anything', category: 'authority', pillar: 'personal', format: 'feed',
    caption: 'Ask me anything about buying or selling in {{city}} 👇 No question is too small.',
    pages: [P('char', I('photo:0', 0, 0, 1, F, { dim: 0.6 }), kick('Ask me anything', 0.34, 'white'), big('Buying or selling in *{{city}}*?', 0.4, 0.1, 'white'), T('Drop your question below', 0.15, 0.72, 0.7, 0.03, 'sans', 'ink', { align: 'center', highlight: 'white', lineHeight: 1.6 }), sig(1.14, 'white', 0.7))],
  },
  {
    id: 'buyer-checklist', name: 'First-Time Buyer Checklist', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'First-time buyer? Here’s your checklist, in order. Save it and send it to your house-hunting partner.',
    pages: [P('paper', kick('Save this', 0.06, 'brand'), big('First-time buyer *checklist*', 0.1, 0.08),
      ...['Check your credit', 'Set a monthly budget', 'Get pre-approved', 'Pick your must-haves', 'Tour and make an offer', 'Inspection and appraisal', 'Close and get your keys'].flatMap((t, i) => tick(t, 0.32 + i * 0.1)), sig(1.16))],
  },
  {
    id: 'moving-checklist', name: 'Moving Day Checklist', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'Moving soon? Here’s what to do before moving day. Save this one!',
    pages: [P('white', kick('Moving soon?', 0.06, 'brand'), big('Moving day *checklist*', 0.1, 0.085),
      ...['Book movers 4 to 6 weeks out', 'Forward your mail', 'Set up utilities and internet', 'Pack an open-first box', 'Photograph the old place', 'Change the locks'].flatMap((t, i) => tick(t, 0.32 + i * 0.11)), sig(1.16))],
  },
  {
    id: 'maintenance', name: 'Monthly Home Maintenance', category: 'authority', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'Your {{month}} home to-do list ✅ Small jobs now save big repairs later. Save this!',
    pages: [P('sage', kick('{{month}} home to-do', 0.08, 'ink'), big('Little jobs, *big* savings', 0.13, 0.085),
      ...['Change the HVAC filter', 'Test smoke detectors', 'Clean the dryer vent', 'Check for leaks under sinks', 'Clear the gutters'].flatMap((t, i) => tick(t, 0.38 + i * 0.12)), sig(1.16))],
  },
  // ---------------- About you ----------------
  {
    id: 'get-to-know', name: 'Get to Know Me', category: 'authority', pillar: 'personal', format: 'feed',
    caption: 'Hi, I’m {{first}}! A little about me 👋 Tell me one thing about you in the comments.',
    pages: [P('paper', I('headshot', 0.3, 0.08, 0.4, 0.4, { radius: -1 }), kick('Get to know me', 0.54, 'brand'), big('Hi, I’m *{{first}}*', 0.58, 0.1), body('Real estate in {{market}}', 0.72, 'stone', 'center', 0.028),
      ...row('01', 'Fun fact about you', 0.82), ...row('02', 'Your favorite local spot', 0.94), sig(1.16))],
  },
  {
    id: 'day-in-life', name: 'A Day in the Life', category: 'authority', pillar: 'personal', format: 'feed',
    caption: 'A day in the life of a {{city}} agent ☕ It’s not all open houses! What surprised you?',
    pages: [P('white', kick('A day in the life', 0.07, 'brand'), big('What I *actually* do all day', 0.11, 0.08),
      ...([['8:00', 'Coffee and new listings'], ['10:00', 'Showings'], ['1:00', 'Negotiating an offer'], ['3:30', 'Inspection'], ['6:00', 'Calls with clients']] as [string, string][]).flatMap(([t, d], i) => [T(t, 0.1, 0.36 + i * 0.13, 0.2, 0.034, 'bold', 'brand'), T(d, 0.3, 0.362 + i * 0.13, 0.6, 0.034, 'sans', 'ink')]), sig(1.16))],
  },
  {
    id: 'referral', name: 'Referral Thank You', category: 'authority', pillar: 'personal', format: 'feed',
    caption: 'The biggest compliment I can get is a referral. Thank you for trusting me with your friends and family 💛',
    pages: [P('blush', big('The best *compliment*', 0.3, 0.11), T('is a referral', 0.08, 0.5, 0.84, 0.06, 'italic', 'ink', { align: 'center' }), rule(0.64), body('Thank you for trusting me with the people you love.', 0.7, 'ink', 'center', 0.03), sig(1.15))],
  },
  {
    id: 'client-love', name: 'Client Love', category: 'authority', pillar: 'personal', format: 'feed',
    caption: 'Kind words from a client 💛 Thank you for trusting me!',
    pages: [P('char', I('photo:0', 0, 0, 1, F, { dim: 0.62 }), kick('Client love', 0.24, 'gold'), T('“', 0.08, 0.28, 0.84, 0.2, 'display', 'gold', { align: 'center' }), big('Paste a real client review here, with their permission.', 0.44, 0.06, 'white'), T('Client first name', 0.08, 0.8, 0.84, 0.024, 'bold', 'white', { align: 'center', upper: true, tracking: 0.16 }), sig(1.14, 'white', 0.6))],
  },
  // ---------------- Local + seasonal + leads ----------------
  {
    id: 'neighborhood-guide', name: 'Neighborhood Guide · 3 Slides', category: 'local', pillar: 'local', format: 'feed', tags: ['carousel'],
    caption: 'Your guide to living in {{city}} 🗺 Save this if you’re thinking of moving here.',
    pages: [
      P('char', I('photo:0', 0, 0, 1, F, { dim: 0.4 }), n(1, 3, 'white'), kick('Neighborhood guide', 0.4, 'white'), big('Living in *{{city}}*', 0.46, 0.12, 'white'), ...swipe(1.1, 'white')),
      P('paper', n(2, 3), kick('Why people love it', 0.12), ...row('01', 'Your favorite coffee shop', 0.3), ...row('02', 'The best park for a walk', 0.46), ...row('03', 'Where to eat on a Friday', 0.62), ...row('04', 'Something only locals know', 0.78)),
      P('paper', n(3, 3), kick('Thinking of moving?', 0.3), big('Let me show you *around*', 0.36, 0.1), body('DM me “MOVE” and I’ll send homes in your budget.', 0.62), sig(1.15)),
    ],
  },
  {
    id: 'relocating', name: 'Relocating Here?', category: 'leads', pillar: 'leads', format: 'feed', tags: ['lead magnet'],
    caption: 'Moving to {{city}}? I made a free relocation guide: areas, costs and how to test a neighborhood before you commit. Link in my bio!',
    pages: [P('cream', I('photo:0', 0.08, 0.08, 0.84, 0.52, { radius: 0.02 }), kick('Free guide', 0.66, 'brand'), big('Moving to *{{city}}*?', 0.7, 0.095), body('Areas, costs and how to test a neighborhood first.', 0.86, 'stone', 'center', 0.028), T('Link in bio', 0.3, 0.98, 0.4, 0.022, 'bold', 'ink', { align: 'center', upper: true, tracking: 0.2, highlight: 'sand' }), sig(1.15))],
  },
  {
    id: 'fall-maintenance', name: 'Fall Home Checklist', category: 'seasonal', pillar: 'authority', format: 'feed', tags: ['saves'],
    caption: 'Your fall home checklist 🍂 Knock these out before the first freeze. Save this!',
    pages: [P('sand', kick('Fall checklist', 0.08, 'ink'), big('Get your home *ready*', 0.13, 0.09),
      ...['Clean the gutters', 'Service the furnace', 'Seal drafty windows', 'Drain outdoor hoses', 'Test smoke and CO alarms'].flatMap((t, i) => tick(t, 0.38 + i * 0.12)), sig(1.16))],
  },
  {
    id: 'winter-selling', name: 'Selling in Winter', category: 'seasonal', pillar: 'authority', format: 'feed',
    caption: 'Thinking about waiting until spring to sell? Here’s why winter can work in your favor. DM me “WINTER” and I’ll walk you through it.',
    pages: [P('char', I('photo:0', 0, 0, 1, F, { dim: 0.55 }), kick('Myth', 0.3, 'white'), big('“Nobody buys in *winter*.”', 0.36, 0.11, 'white'), rule(0.66, 'white'), body('Fewer homes for sale can mean less competition for yours.', 0.7, 'white', 'center', 0.03), sig(1.14, 'white', 0.7))],
  },
  {
    id: 'new-year-goals', name: 'Homeownership Goals', category: 'seasonal', pillar: 'personal', format: 'feed',
    caption: 'Is this the year you buy or sell? Tell me your goal below and I’ll help you make a plan.',
    pages: [P('white', kick('New year, new goals', 0.2, 'brand'), big('Is this the year you *move*?', 0.26, 0.11), ...tick('Buy my first home', 0.62), ...tick('Sell and size up', 0.72), ...tick('Move closer to family', 0.82), ...tick('Just exploring', 0.92), sig(1.16))],
  },
  // ---------------- Stories ----------------
  {
    id: 'story-tip', name: 'Story · Quick Tip', category: 'story', pillar: 'authority', format: 'story',
    caption: 'Quick tip for buyers.',
    pages: [P('paper', kick('Quick tip', 0.5, 'brand'), big('Drive the commute at *rush hour* before you make an offer.', 0.56, 0.1), sig(1.6))],
  },
  {
    id: 'story-ask', name: 'Story · Ask Me', category: 'story', pillar: 'personal', format: 'story',
    caption: 'Ask me anything!',
    pages: [P('char', I('photo:0', 0, 0, 1, S, { dim: 0.5 }), big('Ask me *anything*', 0.6, 0.12, 'white'), T('Add a question sticker here', 0.15, 0.95, 0.7, 0.03, 'sans', 'ink', { align: 'center', highlight: 'white', lineHeight: 1.6 }), sig(1.62, 'white', 0.7))],
  },
];
