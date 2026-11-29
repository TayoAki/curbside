# What real estate slideshows and carousels are winning (Nov 2026)

## How this was researched, and its limits

The slideshow-content skill's outlier engine (ScrapeCreators + research app) isn't available in this workspace, and TikTok/Instagram can't be scraped from here. So this is built from sources that themselves measure posts against the account's own usual reach, plus agent-industry write-ups. Measured sources are marked **[measured]**; the rest are practitioner claims **[claim]**. Before scaling a format, run the real outlier engine with `SCRAPECREATORS_API_KEY` set (keywords below).

Measured sources used:
- **Virlo**, real estate place-showcase videos, Oct 6–Nov 16, 2026: 2,732 videos analysed; 25.4% beat their account's usual views by 2× or more (vs 24% for all real estate). Top: @girlmeetsmortgage 2.6M views, 915× usual (Nov 16); @grantjbates 2.8M, 48× (Oct 11).
- **Volume**, slideshow formats measured Nov 2026 (2× own-account baseline, 3+ accounts): home niche "same-angle before/after photo pairs, room by room": 6 accounts, median 12× their usual. Hook: "[Time] since we got the keys, here's [Then] vs [Now]". Measured Nov 26: no real-estate *listing* slideshow format cleared their bar this week, so listing posts need a hook from outside "Just Listed".
- **ListingLeads Viral Leaderboard**, "What $A vs $B vs $C gets you in [Area]": Justin Martinez, 528K views, 100× his usual.

## The formulas, ranked

Ranked by strength of evidence, then fit (the app can make it from one listing, honestly, with no filming).

| # | Formula | Evidence | Slides | In the app as |
|---|---------|----------|--------|---------------|
| 1 | **Then vs Now / Before & After, same angle** | [measured] Volume: 6 accounts, median 12×. Staging write-ups claim 3–4× swipe rate [claim] | Cover "Empty vs staged: [street]" → pairs: original, then staged (labelled) → agent card | `before_after`: AI virtual staging (OpenAI image edit) of the listing's own photos; every staged slide carries a "Virtually staged" label and the original sits next to it |
| 2 | **What $X gets you in [City]** | [measured] 528K views, 100× (3-tier version). Recurring viral price/size posts covered by Narcity/Daily Dot [claim] | Cover "What $685K gets you in Asheville" → 4–6 photos, one feature each, short annotation → specs + price → CTA "Comment TOUR" | `price_point` |
| 3 | **Guess the price** | [claim] Vizuera lists it as one of the highest-engagement formulas; ListingLeads' "Can you guess the price? Only 1 in 4 get it right" got their highest email CTR. Risk: a Beacon, NY guess-the-price post drew backlash when it looked like a flip | Cover "Guess the price 👀" + city → 4–6 annotated rooms → reveal slide (price big, specs) → "Were you close? Comment your guess" | `guess_price` (never on flips, never mocking) |
| 4 | **Annotated tour, standout feature first** ("You don't see this often") | [claim] Coffee & Contracts template; 8–10 annotated photos claimed 2–3× saves/DMs over a single hero photo | Cover = best angle + rarest feature → one room per slide with a one-line note → price/specs → CTA | `tour` (upgraded: AI writes room-specific annotations from the photos) |
| 5 | **Neighborhood / local guide** | [measured] place showcases 25.4% breakout rate, Oct–Nov 2026. C&C: local guides are the most shared | Needs real local photos, so not generated | Left to the agent's own photos (no fake places) |
| 6 | **Text-on-black "comfort" post** | [claim] Ricky Carruth: 17K likes, 570+ comments on a one-line text post | One line, plain background | Future: "market take" post |

Patterns across winners:
- **The hook is never "Just Listed."** It's a question, a price, or a transformation. A plain "Just Listed" is "billboard content" (C&C, Aug 2026).
- **One idea per slide**, short annotation, readable in 2 seconds.
- **Price as a payoff**: price-point and guess-price both turn the price into the reason to swipe.
- **Ask for a comment keyword** ("Comment TOUR") on the last slide; carousels place the CTA last.
- **Sizes**: Instagram carousel 1080×1350 (4:5), up to 20 slides; TikTok Photo Mode 1080×1920 (9:16), 5–15 slides works best.
- **Authenticity matters more each month**: audiences tune out generic AI copy (C&C), and Inman reports the "AI slop" backlash. AI should write *from the listing's facts and photos*, in the agent's tone, and every altered image is labelled.

## Compliance built into the formats
- California AB 723 (in force Jan 1, 2026) and most large MLSs require disclosure of AI-altered photos. Staged, decluttered, twilight and sky-swapped images get a non-removable "Virtually staged" / "AI-edited" label, and the original is kept.
- "Improve the photo, not the property": AI tools never remove defects, change structure, views, or add features. Prompts forbid it.
- Fair-housing phrase check runs on every AI caption.
- Apple 5.1.2(i): the app asks permission before sending photos or listing details to OpenAI.

## Keywords for a real outlier run
`just listed, house tour, what $500k gets you, guess the price house, empty vs staged, virtual staging before after, home for sale [city], realtor tips, first time home buyer`
Study accounts: @coffeeandcontracts, @girlmeetsmortgage, @grantjbates, @krysbenyamein, plus Justin Martinez (from the ListingLeads leaderboard; handle not verified).

## Template design references (Nov 2026)

Studied, not copied: no layouts, photos or headline copy were reused.
- **Coffee & Contracts public blog** (16 full-size post and story templates, 1080×1350 / 1080×1920): full-bleed lifestyle or listing photo, condensed serif headline with one italic word, small sans sub-line, thin arrow, tiny page counter, almost no on-image branding. Stories use native-looking white text, white text bubbles and link-sticker pills.
- **Etsy realtor template bundles** (2026 listings): dark, moody photo-led editorial; thin serif headlines; tracked small caps; outlined numbered boxes; cream cards over photos; arch photo frames; thin outline frames.

Engine features added to match: `*italic*` emphasis inside a headline, letter tracking, soft text shadow, per-line text bubbles, arch frames, photo dim, outline-only shapes, thin arrows.
