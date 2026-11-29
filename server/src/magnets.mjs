// Done-for-you lead magnets. Every page starts from one of these and the agent only edits what they want.
// The guide text is general and checkable (no local facts invented); agents add their own local picks.

export const MAGNETS = {
  buyer_guide: {
    label: 'First-time buyer guide',
    slug: 'buyer-guide',
    title: 'The first-time buyer guide',
    subtitle: 'Every step from pre-approval to keys, on one page.',
    bullets: ['What to do before you tour a single home', 'How offers, inspections and appraisals work', 'The closing-day mistake that costs buyers the most'],
    button: 'Send me the guide',
    fields: ['name', 'email', 'phone'],
    questions: [{ id: 'timeline', label: 'When are you hoping to buy?', options: ['0-3 months', '3-6 months', '6-12 months', 'Just exploring'] }],
    thanks: 'Here is your guide. Save this page, and reach out any time you have a question.',
    guide: [
      { h: 'Before you look', items: [
        'Pull your credit reports for free at AnnualCreditReport.com and fix any errors.',
        'Pick a monthly payment you are comfortable with, including taxes, insurance and any HOA fee, not just the loan.',
        'Get pre-approved (not just pre-qualified) so sellers take your offer seriously.',
        'Ask lenders about first-time buyer and down payment assistance programs.',
      ] },
      { h: 'Working with an agent', items: [
        'In most markets you will sign a written buyer agreement before touring homes.',
        'It spells out what your agent does and how they are paid. The terms are negotiable, so ask questions.',
      ] },
      { h: 'Touring and making an offer', items: [
        'Write down your must-haves and nice-to-haves before you start touring.',
        'See your favorite at a different time of day, and drive the commute.',
        'An offer covers price, earnest money, contingencies (inspection, appraisal, financing) and a closing date.',
      ] },
      { h: 'Under contract', items: [
        'Schedule the inspection right away, inside the window in your contract.',
        'The lender orders an appraisal and finishes underwriting. Avoid new credit or big purchases until closing.',
        'Line up homeowners insurance and do a final walkthrough before closing.',
        'You should get your Closing Disclosure at least 3 business days before closing. Compare it with your Loan Estimate.',
      ] },
      { h: 'Closing day', items: [
        'Bring a photo ID.',
        'Before wiring any money, call your title or escrow company at a number you already know. Never trust wiring instructions sent by email.',
      ] },
    ],
  },
  seller_guide: {
    label: 'Seller prep checklist',
    slug: 'seller-checklist',
    title: 'The seller prep checklist',
    subtitle: 'What to do 30 days, 2 weeks and 1 day before you list.',
    bullets: ['The small fixes buyers notice first', 'How to get the house photo-ready in an afternoon', 'What to have ready for showings'],
    button: 'Send me the checklist',
    fields: ['name', 'email', 'phone', 'address'],
    questions: [{ id: 'timeline', label: 'When are you thinking of selling?', options: ['0-3 months', '3-6 months', '6-12 months', 'Just curious'] }],
    thanks: 'Here is your checklist. When you are ready, I can walk through the house with you and tell you what is worth doing.',
    guide: [
      { h: '30 days out', items: [
        'Ask your agent for a market analysis of recent nearby sales.',
        'Gather documents: HOA info, utility costs, warranties, permits and any past inspection reports.',
        'Fix the small things: dripping taps, loose handles, burnt-out bulbs, sticky doors.',
        'Consider a pre-listing inspection so there are no surprises later.',
      ] },
      { h: '2 weeks out', items: [
        'Declutter every room and pack away personal photos.',
        'Deep clean, including windows, baseboards and grout.',
        'Touch up scuffed paint in neutral colors.',
        'Curb appeal: trim the hedges, add fresh mulch, clean the front door and check the house numbers.',
      ] },
      { h: 'Photo day', items: [
        'Turn on every light and open the blinds.',
        'Clear the kitchen and bathroom counters.',
        'Move cars off the driveway and put away pet bowls and toys.',
      ] },
      { h: 'Showings', items: [
        'Lock away valuables and prescriptions.',
        'Have a plan for pets.',
        'Your state may require you to disclose known problems with the home. Ask your agent for the form early.',
      ] },
    ],
  },
  relocation: {
    label: 'Relocation guide',
    slug: 'moving-guide',
    title: 'Moving to {{market}}',
    subtitle: 'A local’s guide to choosing where to live before you move.',
    bullets: ['How to test a neighborhood before you commit', 'The costs that change from town to town', 'My own local picks'],
    button: 'Send me the guide',
    fields: ['name', 'email', 'phone'],
    questions: [
      { id: 'moving_from', label: 'Where are you moving from?', type: 'text' },
      { id: 'timeline', label: 'When is the move?', options: ['0-3 months', '3-6 months', '6-12 months', 'Not sure yet'] },
    ],
    thanks: 'Here is your guide. Tell me a little about what you need and I will put together a short list of areas to see.',
    guide: [
      { h: 'Test it before you commit', items: [
        'Drive your commute at rush hour, both ways.',
        'Visit on a weekday morning and a weekend evening. They can feel very different.',
        'Walk the street and look at the closest grocery store, park and coffee shop.',
        'If you are not sure, renting for a few months first is a smart, common move.',
      ] },
      { h: 'Costs that change from town to town', items: [
        'Property tax rates and how often homes are reassessed.',
        'Homeowners insurance, including flood insurance if the home is in a flood zone.',
        'HOA fees, utilities and trash service.',
      ] },
      { h: 'How I help', items: [
        'Video tours for homes you cannot see in person yet.',
        'A short list of areas based on your commute and budget.',
      ] },
    ],
  },
  valuation: {
    label: 'Home value request',
    slug: 'home-value',
    title: 'What is your home worth?',
    subtitle: 'A free, no-pressure value range based on recent sales near you.',
    bullets: ['Recent sales of similar homes nearby', 'What buyers are paying for right now', 'A value range from a local agent, not an algorithm'],
    button: 'Get my value range',
    fields: ['name', 'email', 'phone', 'address'],
    questions: [
      { id: 'beds', label: 'Bedrooms', options: ['1-2', '3', '4', '5+'] },
      { id: 'condition', label: 'Condition', options: ['Updated', 'Original but cared for', 'Needs work'] },
      { id: 'timeline', label: 'Thinking of selling?', options: ['0-3 months', '3-6 months', '6-12 months', 'Just curious'] },
    ],
    thanks: 'Thanks! I will look at recent sales near you and send your value range within one business day.',
    guide: [],
  },
  quiz: {
    label: 'Neighborhood quiz',
    slug: 'neighborhood-quiz',
    title: 'Which part of {{market}} fits your life?',
    subtitle: 'Six quick questions. I will send the areas that match.',
    bullets: [],
    button: 'See my matches',
    fields: ['name', 'email', 'phone'],
    // Lifestyle and property questions only; never ask about who lives in an area.
    questions: [
      { id: 'getting_around', label: 'How do you want to get around?', options: ['Walk to coffee and shops', 'A short drive is fine', 'I work from home'] },
      { id: 'yard', label: 'Yard?', options: ['Big yard', 'A small patio is plenty', 'No yard work, please'] },
      { id: 'style', label: 'What kind of home?', options: ['Move-in ready', 'Happy to renovate', 'New construction'] },
      { id: 'evenings', label: 'Your ideal evening?', options: ['Out on the town', 'Quiet street, early night', 'Trails and parks'] },
      { id: 'budget', label: 'Price range', type: 'text' },
      { id: 'timeline', label: 'When are you hoping to move?', options: ['0-3 months', '3-6 months', '6-12 months', 'Just exploring'] },
    ],
    thanks: 'Thanks! I will send you the areas that match your answers, with a few homes in your range.',
    guide: [],
  },
  alerts: {
    label: 'New listing alerts',
    slug: 'new-listings',
    title: 'See new listings first',
    subtitle: 'Homes that match what you want, sent as soon as they hit the market.',
    bullets: ['Only homes that match your search', 'Coming-soon homes when I hear about them', 'Unsubscribe any time'],
    button: 'Sign me up',
    fields: ['name', 'email', 'phone'],
    questions: [
      { id: 'area', label: 'Where are you looking?', type: 'text' },
      { id: 'budget', label: 'Price range', type: 'text' },
      { id: 'beds', label: 'Bedrooms', options: ['1+', '2+', '3+', '4+'] },
    ],
    thanks: 'You are on the list. I will send new listings that match.',
    guide: [],
  },
  open_house: {
    label: 'Open house sign-in',
    slug: 'open-house',
    title: 'Welcome in',
    subtitle: 'Sign in and I will send you the details on this home.',
    bullets: [],
    button: 'Sign in',
    fields: ['name', 'email', 'phone'],
    questions: [
      { id: 'agent', label: 'Are you working with an agent?', options: ['Yes', 'No'] },
      { id: 'timeline', label: 'When are you hoping to move?', options: ['0-3 months', '3-6 months', '6-12 months', 'Just looking'] },
    ],
    thanks: 'Thanks for stopping by! I will send the full details shortly.',
    guide: [],
  },
  listing: {
    label: 'Listing details page',
    slug: 'home',
    title: 'Get the details',
    subtitle: 'Photos, the full feature list and showing times.',
    bullets: [],
    button: 'Send me the details',
    fields: ['name', 'email', 'phone'],
    questions: [{ id: 'interest', label: 'What would you like?', options: ['Book a showing', 'More photos and details', 'Similar homes'] }],
    thanks: 'Thanks! I will be in touch shortly with everything on this home.',
    guide: [],
  },
};

export const MAGNET_KINDS = Object.keys(MAGNETS);

const fill = (s, ctx) => String(s || '').replace(/\{\{(\w+)\}\}/g, (_, k) => ctx[k] || (k === 'market' ? 'town' : ''));

/** A ready-to-publish page for a magnet kind, personalised with the agent's profile. */
export function defaultPage(kind, profile = {}, listing) {
  const m = MAGNETS[kind];
  if (!m) return null;
  const ctx = { market: profile.market || '', name: profile.name || '' };
  const content = {
    bullets: m.bullets.map((b) => fill(b, ctx)),
    button: m.button,
    fields: m.fields,
    questions: m.questions,
    thanks: m.thanks,
    guide: m.guide,
    local: [],
  };
  let title = fill(m.title, ctx);
  let subtitle = fill(m.subtitle, ctx);
  let slug = m.slug;
  if (listing && (kind === 'listing' || kind === 'open_house')) {
    content.listing = {
      address: listing.address, city: listing.city, price: listing.price, beds: listing.beds, baths: listing.baths,
      sqft: listing.sqft, highlights: (listing.highlights || []).slice(0, 6), openHouse: listing.openHouse,
    };
    const street = String(listing.address || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (street) slug = `${kind === 'open_house' ? 'oh-' : ''}${street}`.slice(0, 48);
    if (kind === 'listing') title = listing.address || title;
    if (kind === 'open_house' && listing.address) title = `Welcome to ${listing.address}`;
  }
  return { kind, slug, title, subtitle, content };
}
