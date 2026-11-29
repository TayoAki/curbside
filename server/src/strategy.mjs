// AI strategist: a weekly plan built from the agent's own listings, posting history and leads.
import { brainBlock, RULES, httpError, openai, outputText, TEXT_MODEL } from './ai.mjs';

const STR = { type: 'string' };
const WEEK_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['theme', 'items', 'story', 'focus'],
  properties: {
    theme: { type: 'string', description: 'The week in one short line, max 8 words' },
    focus: { type: 'string', description: 'One or two sentences: why this mix this week, citing their numbers' },
    items: {
      type: 'array', description: '4-6 posts for the week, in date order',
      items: {
        type: 'object', additionalProperties: false,
        required: ['date', 'template_id', 'listing_id', 'hook', 'why', 'goal'],
        properties: {
          date: { type: 'string', description: 'YYYY-MM-DD, within the week given' },
          template_id: { type: 'string', description: 'Exactly one id from the template list' },
          listing_id: { type: 'string', description: 'A listing id from the data, or "" for non-listing posts' },
          hook: { type: 'string', description: 'Cover headline, max 8 words, using only facts given' },
          why: { type: 'string', description: 'One sentence on why this post, this day' },
          goal: { type: 'string', enum: ['reach', 'trust', 'leads'] },
        },
      },
    },
    story: { type: 'object', additionalProperties: false, required: ['idea', 'template_id'], properties: { idea: STR, template_id: STR } },
  },
};

const MONTH_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['headline', 'summary', 'wins', 'next'],
  properties: {
    headline: { type: 'string', description: 'Max 8 words' },
    summary: { type: 'string', description: '2-3 sentences using the numbers given' },
    wins: { type: 'array', items: STR, description: '1-3 things that worked, from the data' },
    next: { type: 'array', items: STR, description: '2-3 specific things to do next month' },
  },
};

const STRATEGY_RULES = `${RULES}
You are also the agent's social media strategist. Proven formats for real estate agents, in order of reach:
- Before/after (Empty vs Staged) and "What $X gets you in [city]" carousels travel furthest.
- "Guess the price" drives comments; annotated photo tours earn saves.
- Local guides (weekend picks, coffee spots) and myth/tip posts build trust between listings.
- A free guide or home value page "link in bio" turns followers into leads: promote one at least once a week.
Rules: plan only with the data given. Never invent listings, prices, sales, reviews or results. Spread listing posts across the week, mix in local and authority posts, and do not repeat a template used in the last 7 days unless it is a listing announcement.`;

function json(schema, name, instructions, input) {
  return openai('/responses', {
    model: TEXT_MODEL,
    instructions,
    input,
    text: { format: { type: 'json_schema', name, strict: true, schema } },
  }).then((r) => JSON.parse(outputText(r)));
}

function clean(b) {
  const listings = (b.listings || []).slice(0, 12).map((l) => ({
    id: String(l.id), address: l.address, city: l.city, price: l.price, beds: l.beds, baths: l.baths, status: l.status,
    openHouse: l.openHouse, highlights: (l.highlights || []).slice(0, 4), photos: l.photos,
  }));
  const posts = (b.posts || []).slice(0, 40).map((p) => ({ template: p.template || p.kind, listing_id: p.listingId || '', date: p.date, status: p.status }));
  const templates = (b.templates || []).slice(0, 80).map((t) => ({ id: String(t.id), name: t.name, category: t.category }));
  return { listings, posts, templates, brand: { name: b.brand?.name, market: b.brand?.market }, brain: b.brand?.brain, leads: b.leads || {}, pages: (b.pages || []).slice(0, 10), instagram: b.instagram || null };
}

export async function weekPlan(b) {
  const d = clean(b);
  if (!d.templates.length) throw httpError(400, 'templates required');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b.weekStart || '')) throw httpError(400, 'weekStart required');
  const out = await json(WEEK_SCHEMA, 'week_plan', STRATEGY_RULES,
    `Plan the week starting ${b.weekStart} (7 days) for ${d.brand.name || 'the agent'} in ${d.brand.market || 'their market'}.
Today is ${b.today || b.weekStart}. Only plan dates from today onward.${brainBlock(d.brain)}
${d.instagram ? 'Their real Instagram results are in data.instagram (last 30 days). Lean into the formats, formulas and days that work for them, and say so in "focus" and "why" with their numbers.' : 'No Instagram data is connected; rely on the proven formats.'}
Data (JSON): ${JSON.stringify({ ...d, brain: undefined })}`);
  const ids = new Set(d.templates.map((t) => t.id));
  const listingIds = new Set(d.listings.map((l) => l.id));
  out.items = (out.items || []).filter((i) => ids.has(i.template_id)).map((i) => ({ ...i, listing_id: listingIds.has(i.listing_id) ? i.listing_id : '' }));
  if (!ids.has(out.story?.template_id)) out.story = { ...out.story, template_id: '' };
  return out;
}

export async function monthReport(b) {
  const d = clean(b);
  return json(MONTH_SCHEMA, 'month_report', STRATEGY_RULES,
    `Write ${d.brand.name || 'the agent'}'s report for ${b.month}. Use only these numbers. If a number is zero, say what to try instead of praising it.
Numbers (JSON): ${JSON.stringify(b.numbers || {})}${b.instagram ? `\nInstagram findings (JSON): ${JSON.stringify(b.instagram)}` : ''}
Context (JSON): ${JSON.stringify({ listings: d.listings.map(({ photos, ...l }) => l), pages: d.pages, leads: d.leads, instagram: d.instagram })}${brainBlock(d.brain)}`);
}
