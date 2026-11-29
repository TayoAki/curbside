# Curbside: listing posts for real estate agents

**One listing in. A week of posts out.** Add your listing photos and the basics, and Curbside builds a launch kit: enhanced photos, branded graphics, captions for each platform, a fair-housing check, and a 7-day posting plan. No account and no paywall. Everything stays on the phone.

Built with Expo SDK 58 (React Native 0.88), Expo Router and React Native Skia.

## Why this product (research, Nov 2026)

- **Time is the blocker.** Agents say they don't post because they don't have time, and that consistency beats volume. Curbside drafts a full week from one listing.
- **Static "Just Listed" graphics underperform.** Photo-tour carousels and feature spotlights reach further, so the kit mixes formats instead of one graphic.
- **AI photo edits are now a compliance risk.** California AB 723 took effect Jan 1, 2026, and most large MLSs require disclosure of AI-enhanced images. Curbside only changes light and color, never what's in the home, and it adds an "Enhanced" label plus a caption line by default.
- **Feeds are full of generic AI posts, and Meta is moving more ad review to AI.** Captions use the listing's real facts, the agent's name and brokerage, and a fair-housing phrase check before anything goes out.

## Flows (with the Mobbin references they follow)

| # | Flow | Screens | Pattern taken from |
|---|------|---------|--------------------|
| 1 | Onboarding + brand kit | Welcome → name/brokerage → contact/license → brand color → headshot | Doji "Completing an account setup" (one question per screen, progress bar, Skip), Photoroom "Adding brand info" (labeled fields with helper text) |
| 2 | Add a listing | Photo picker (multi-select, cover) → basics → status → highlights → open house | Redfin / Opendoor listing detail (price, bd · ba · sqft line) |
| 3 | Launch kit | One tap creates 5–7 dated posts | — |
| 4 | Listing detail | Photo pager, facts, kit list, "Create a post" sheet, status updates (Under contract / Sold) | Redfin listing detail with sticky bottom CTA |
| 5 | Post editor: Enhance | Preset strip with live filtered thumbnails, strength, disclosure toggle | X "Applying a filter", VSCO "Applying a preset" |
| 6 | Post editor: Design | 4 layouts × 3 sizes (feed 4:5, square, story 9:16) | VSCO / Halide dark editor chrome |
| 7 | Post editor: Caption | Platform + tone chips, editable caption, New version, optional "Write with AI", fair-housing check | Instagram "Adding a caption" (AI label toggle), Instagram/Meta AI rewrite sheet, Grab "Rewriting with AI" chips |
| 8 | Share / save | Render 1080px JPEG(s) → copy caption → iOS share sheet or Save to Photos (carousels) → "Mark as posted" | Instagram "Sharing a post" |
| 8b | AI Photo Studio | Pick photo → stage/declutter/twilight/sky → hold to compare → "Make Empty vs Staged carousel" | VSCO-style dark editor; labels follow MLS disclosure rules |
| 8c | Carousel formulas | What $X gets you, Guess the price, Annotated tour, Empty vs Staged: slide list, per-slide text/photo, "Write slides with AI" | Instagram "Rewriting with AI", Grab rewrite chips. Formats from `RESEARCH.md` |
| 9 | Plan | 7-day strip, posts grouped Today / Tomorrow / date, check off as posted | Twitch schedule grouping, Tiimo day list with check circles |
| 10 | Settings | Brand kit, caption toggles, support, privacy, terms, delete all data | — |

## Templates + editor (Coffee & Contracts parity, done for you)

- **Create tab:** 38 templates in Listings, Local, Authority, Stories, Seasonal and Text posts. Each one opens already filled in with the agent's name, brokerage, phone, market, headshot, brand color and listing photos and facts. Every template has a ready caption.
- **Done for you this week:** 5 picks a week, balanced across listing, local, authority and personal posts. Seasonal picks rotate in (Thanksgiving and Shop Small in November; holidays and year-in-review in December).
- **Editor (iPhone and web, same code):**
  - Tap to select, drag to move with center snapping, and drag the corner to resize.
  - 6 fonts, size, alignment, uppercase, and brand-aware colors.
  - Photos from listings, AI edits, the headshot or the camera roll, with square, rounded or circle frames.
  - Shapes, background, layer order, duplicate, multi-page carousels, and undo/redo.
  - Export to Photos or share, with the caption copied automatically. On wide screens the tools move to a side panel.
- Templates are data (`src/lib/templates.ts`): fractions of width plus `{{tokens}}`. Adding a new one is a small object, and it renders the same on iOS, web and export.

## Run it

```bash
npm install
npx expo start          # press i for the iOS simulator
```

Skia, media library and the others ship in Expo Go. For a production-like build use a development build: `npx eas-cli@latest build --profile development --platform ios`.

A browser preview exists (`npx expo start --web`). It's only for checking the design: `index.web.js` loads Skia's CanvasKit from `public/canvaskit.wasm` before the app starts.

### The server: accounts, lead pages, AI strategist, OpenAI (`server/`)

One Node 22 service (Hono + Better Auth + Postgres). Your OpenAI key never ships in the app.

| Route | Does |
|---|---|
| `/api/auth/*` | Better Auth: email + password sign-up/sign-in, sign-out, `delete-user` (App Store 5.1.1(v)). Bearer tokens from the `set-auth-token` header, stored in SecureStore on the phone |
| `GET/PUT /api/profile` | Link name (`curbside.app/jamie-rivera`) + public profile synced from the brand kit |
| `/api/pages` | Done-for-you lead pages: buyer guide, seller checklist, relocation guide, home value, neighborhood quiz (lifestyle questions only), listing alerts, listing page, open house sign-in |
| `/api/leads`, `/api/leads.csv` | Inbox with status and notes; CSV export (formula-injection safe) |
| `POST /api/strategy/week` / `month` | AI strategist: a 7-day plan of real template ids + hooks from the agent's listings, posting history and lead counts; monthly report. Cached per period |
| `POST /v1/edit-photo`, `/v1/carousel`, `/v1/caption` | OpenAI image editing (`gpt-image-2.5-sunburst`) and writing (`gpt-5.6-terra`). Signed-in users, or the old `x-curbside-key` |
| `POST /v1/learn-voice` | Brand Brain: reads captions the agent wrote and returns their voice (summary, tone, phrases, emoji habit, CTA, hashtags). Every caption, carousel and plan prompt then gets the Brand Brain block |
| `/api/instagram/connect`, `/instagram/callback`, `/api/instagram/sync`, `GET /api/insights`, `DELETE /api/instagram` | Instagram analytics via **Business Login for Instagram** (read-only scopes `instagram_business_basic`, `instagram_business_manage_insights`). Long-lived token stored AES-GCM encrypted and refreshed. Pulls the last 50 posts with reach, views, saves, shares, likes, comments, plus 30-day account totals (reach, views, profile link taps, accounts engaged). Groups by format, formula and weekday, matches posts back to Curbside templates, writes plain-language findings, and feeds the strategist and monthly report |
| `GET /:handle`, `/:handle/:slug` | Public link-in-bio and landing pages (server-rendered, no JS). Form posts need a consent checkbox; honeypot + per-IP rate limit; consent text and time stored with each lead |

```bash
cd server && npm install
OPENAI_API_KEY=... npm run dev       # PGlite database in ./.data, no Postgres needed locally
EXPO_PUBLIC_API_URL=http://localhost:8787 npx expo start
```

Environment variables (set them in Railway, never in the app or in git):

| Variable | |
|---|---|
| `DATABASE_URL` | Railway Postgres reference `${{Postgres.DATABASE_URL}}`. Tables are created on boot |
| `BETTER_AUTH_SECRET` | 32+ random characters (`openssl rand -base64 32`) |
| `PUBLIC_URL` | The public domain, e.g. `https://curbside.app`. Lead page links use it |
| `OPENROUTER_API_KEY` | AI through OpenRouter (preferred): `openai/gpt-5.6-terra` for writing via Chat Completions with JSON schema, `openai/gpt-image-2.5-sunburst` for photo edits via `POST /images`. Override with `TEXT_MODEL` / `IMAGE_MODEL` |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Photo and video storage for accounts (Railway bucket `media`, referenced as `${{media.*}}`). Without them, files go to `FILES_DIR` on disk |
| `OUTSTAND_IMPORT_LIMIT` | Posts to import once per connected Instagram account so Insights include posts made outside Curbside (default 30, each is one Outstand usage unit, 0 turns it off) |
| `OPENAI_API_KEY` | Alternative: OpenAI directly. Without either key, AI routes return 503 and the app uses its offline plan and captions |
| `RESEND_API_KEY`, `RESEND_FROM` | Optional. Emails you each new lead and sends guides to the lead |
| `WEB_ORIGINS` | Comma-separated origins allowed to call the API from a browser (the web app) |
| `IMAGE_MODEL`, `TEXT_MODEL` | Override if OpenAI renames models |
| `OUTSTAND_API_KEY`, `OUTSTAND_WEBHOOK_SECRET` | Posting, scheduling and auto-DMs through Outstand |
| `REEL_WORKERS`, `REEL_QUALITY` | Parallel reel renders (default 1) and HyperFrames quality (default `standard`) |
| `IG_APP_ID`, `IG_APP_SECRET` | Instagram app from developers.facebook.com (Instagram product → API setup with Instagram login). Add `https://<domain>/instagram/callback` as the OAuth redirect URI. Optional `IG_TOKEN_KEY` for token encryption (defaults to a key derived from `BETTER_AUTH_SECRET`) |

**Instagram app review:** until Meta approves `instagram_business_manage_insights` (Advanced Access) for your app, only Instagram accounts you add as testers in the app dashboard can connect. Submit for review with a screencast of the Insights screen.

### Reels and video

`shared/reel-runtime.js` is the Reels engine: a spec (scenes, text, photos, look) becomes one HTML page with a paused GSAP timeline. The app plays it live in the Reel editor (an iframe on web, a WebView on the phone), and the server renders the same page to a 1080x1920, 30 fps MP4 with [HyperFrames](https://github.com/heygen-com/hyperframes) (open source, Apache-2.0) and headless Chrome + FFmpeg (`server/src/reels.mjs`, `POST /api/reels/render`, `GET /r/<id>.mp4`). After editing `shared/reel-player.browser.js`, run `node scripts/gen-reel-player.mjs`.

20 reel templates (`src/lib/reels.ts`) follow the formats agents buy and post most: listing tour, luxury listing, coming soon, open house, just sold, under contract, what $X gets you, guess the price, empty vs staged, meet your agent, client review, 5 reasons to hire an agent, what buyers notice first, nobody warns you, 5 signs you’re ready, market update, neighborhood spotlight, free buyer guide, home value, holiday. Three looks (Editorial, Luxury, Bold). AI-edited photos keep their label on every frame.

Bring your own music: agents add a track they have rights to, or post silent and add a trending sound in Instagram.

### Posting, scheduling and auto-DMs (Outstand)

`server/src/outstand.mjs` uses the [Outstand](https://www.outstand.so/docs) API: connect accounts (`POST /v1/social-networks/{network}/auth-url` with `tenant_id` = the Curbside user), upload media (presigned upload + confirm), create or schedule posts (`POST /v1/posts`, reels, carousels, stories, up to 30 days ahead, Instagram “AI info” label when a photo was virtually staged), cancel scheduled posts. Comment-keyword auto-DMs: Outstand sends `comment.received` to `POST /webhooks/outstand` (HMAC-SHA256 `X-Outstand-Signature`), Curbside matches the agent’s keyword rules and sends one private reply per comment (`POST /v1/conversations`), with an optional lead page link.

Set up in Outstand: an API key (`OUTSTAND_API_KEY`), and a webhook at `https://<domain>/webhooks/outstand` for `post.published`, `post.error`, `account.token_expired` and `comment.received`, with a signing secret (`OUTSTAND_WEBHOOK_SECRET`). Instagram DMs need `instagram_business_manage_messages`, which Curbside requests when connecting.

**Deploy on Railway:** new project → add **PostgreSQL** → add a service from this repo with root directory `server` (`railway.json` sets the start command and `/health` check) → set the variables above → generate a domain and set `PUBLIC_URL` to it. Build the app with `EXPO_PUBLIC_API_URL=https://<that domain>`.

Without `EXPO_PUBLIC_API_URL` the app still works fully offline: on-device templates, local plans and captions, no account or Leads features.

**Compliance built in:** AI-edited photos always carry "Virtually staged" or "AI-edited" on the image (it can't be turned off), the original is kept, Empty vs Staged shows both, and the app asks permission before anything goes to OpenAI (Apple 5.1.2(i)). Listing pages use the original photo, never an AI edit. Lead pages show the agent's brokerage and license, "Equal Housing Opportunity", and a TCPA-style consent line.

## App Store submission checklist

Already handled in the code:

- [x] Accounts are optional (only for lead pages). **Settings → Account → Delete account** deletes the account, pages and leads on the server; **Delete all data** wipes the device.
- [x] Photo permission strings for read and add-only (`app.json`). No camera, mic, location or tracking.
- [x] Privacy manifest with required-reason APIs (UserDefaults, file timestamps, disk space, boot time). `NSPrivacyTracking: false`.
- [x] `usesNonExemptEncryption: false` (no export-compliance prompt).
- [x] In-app Privacy Policy and Terms, plus a support contact.
- [x] iPhone only (`supportsTablet: false`), so no iPad screenshots are needed.
- [x] Real functionality on first launch: **Try a sample listing** loads bundled, original illustrations so reviewers can test every flow without their own photos.
- [x] No paywall, ads or external purchase links.

You still need to:

1. Change `ios.bundleIdentifier` (`app.curbside.listings`) and the support email in `src/lib/legal.ts` to yours.
2. Host the privacy policy text at a public URL (App Store Connect requires a link). Copy it from `src/lib/legal.ts`.
3. `npx eas-cli@latest build -p ios --profile production`, then `npx eas-cli@latest submit -p ios`.
4. App Privacy answers (with the server on): **Contact Info** (name, email, phone), **Photos or Videos** and **Other User Content**, used for App Functionality, linked to the user, not used for tracking. Name OpenAI as the third-party AI in the review notes.
5. Screenshots: 6.9" iPhone (1320×2868). Good ones are Listings, the editor (Enhance), the editor (Caption with the fair-housing check) and Plan.
6. Review notes: *"No account is needed for the main features: tap 'Try a sample listing' on the Listings tab, open any post, then Share or Save. Lead pages need a free account (Leads tab → Create free account); a demo login is: [create one and paste it here]. Account deletion: Settings → Account → Delete account. AI features send user-selected photos and listing text to OpenAI after an in-app consent screen."*

## Project map

```
src/app/                 routes (Expo Router)
  onboarding.tsx         5-step setup
  (tabs)/index|create|leads|plan|settings
  account.tsx            sign in / create account / pick link / delete account
  page/new.tsx, page/[id].tsx   lead page gallery + editor
  lead/[id].tsx          lead detail (call, text, email, status, notes)
  report.tsx             monthly report
  listing/new.tsx        add/edit listing (modal)
  listing/[id].tsx       listing detail + kit
  post/[id].tsx          editor: photo, enhance, design, caption, share
  brand.tsx, legal/*
src/components/PostScene.tsx   Skia renderer for all layouts (preview + 1080px export)
src/lib/presets.ts       color-matrix presets + auto-enhance analysis
src/lib/captions.ts      caption writer (+ optional AI endpoint)
src/lib/fairHousing.ts   phrase checker
src/lib/kit.ts           launch-kit scheduler
src/lib/store.tsx        on-device storage (AsyncStorage + app file storage)
src/lib/api.ts           Better Auth session + API client
src/lib/strategist.ts    weekly plan (AI or offline), monthly report, plan item → design
server/src/index.mjs     API + public pages      server/src/magnets.mjs  lead magnet content
server/src/html.mjs      public page templates   server/src/strategy.mjs AI strategist prompts
```


## Accounts and cloud sync

Accounts use Better Auth (email + password). Each account's workspace (brand kit, Brand Brain, listings, posts, designs, reels) is stored in Postgres (`user_state`, one versioned row per user) and its photos and videos in the bucket (`user_files` records who owns each file). The app keeps a local copy and syncs it: on sign-in, about 1.5 s after each change, when the app comes back to the foreground, and every minute. Saves carry the revision they started from; if another device saved first, the server answers 409 and the app merges both item by item before saving again. Signing out clears the device. Deleting the account deletes the row and every file.

The web app requires an account (`/welcome`). On phones, people can start on-device and sign in later; what they made joins their account.

## Deploy (Railway)

| Service | Builds | Domain |
|---|---|---|
| `api` | `server/Dockerfile` (Node API, Reel renderer) | `api-production-f2fdc96b.up.railway.app` |
| `web` | `web/Dockerfile` (Expo web export served by Caddy; `EXPO_PUBLIC_API_URL` is a build arg) | `web-production-35727380.up.railway.app` |
| `Postgres` | Railway Postgres | private |
| `media` | Railway bucket for photos and videos | private, served through `/f/<random name>` on the API |

Add the web domain to the API's `WEB_ORIGINS` (CORS and Better Auth trusted origins).
