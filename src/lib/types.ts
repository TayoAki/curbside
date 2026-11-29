export type ListingStatus = 'coming_soon' | 'active' | 'pending' | 'sold';

export type PostKind =
  | 'coming_soon'
  | 'just_listed'
  | 'tour'
  | 'feature'
  | 'neighborhood'
  | 'open_house'
  | 'price_improved'
  | 'under_contract'
  | 'just_sold'
  | 'price_point'
  | 'guess_price'
  | 'before_after';

export type TemplateId = 'editorial' | 'gallery' | 'bold' | 'clean';
export type FormatId = 'feed' | 'story' | 'square';
export type PresetId = 'original' | 'auto' | 'airy' | 'warm' | 'crisp' | 'twilight';
export type Tone = 'professional' | 'warm' | 'luxury';
export type Platform = 'instagram' | 'facebook' | 'linkedin' | 'tiktok';
export type PostStatus = 'draft' | 'posted';

/** Brand Brain: what Curbside knows about the agent's voice, used by every caption, carousel and plan. */
export type BrandBrain = {
  /** Tone words, e.g. warm, witty, straight-talking. */
  voice: string[];
  /** A line or two about the agent, in their words. */
  about: string;
  /** Who they help, described by situation (never by who people are). */
  serve: string[];
  /** Neighborhoods and towns they cover. */
  areas: string[];
  /** Phrases they actually say. */
  phrases: string[];
  /** Words and clichés to never use. */
  avoid: string[];
  emoji: 'none' | 'some' | 'lots';
  /** Their go-to call to action, e.g. "DM me 'TOUR'". */
  cta: string;
  /** Their own hashtags, added to the generated ones. */
  hashtags: string[];
  /** Captions in their voice: pasted, or learned from captions they edited and posted. */
  examples: string[];
  /** Learn from captions they edit before posting. */
  learnFromEdits: boolean;
  /** Short description of their voice, written by the AI from their examples. */
  summary?: string;
  updatedAt?: string;
};

export type Brand = {
  name: string;
  brokerage: string;
  phone: string;
  email: string;
  license: string;
  /** Home market (city), used by local templates. */
  market?: string;
  color: string;
  headshot?: string;
  /** Adds "Listed by {name}, {brokerage}" to every caption. */
  brokerageLine: boolean;
  /** Labels enhanced photos and notes it in the caption. */
  enhanceLabel: boolean;
  brain?: BrandBrain;
};

export type EditMode = 'stage' | 'declutter' | 'twilight' | 'sky';

/** An AI-edited version of one listing photo. The original is always kept. */
export type PhotoEdit = { uri: string; mode: EditMode; style?: string; at: string };

export type SlideKind = 'cover' | 'photo' | 'compare' | 'reveal' | 'cta';

export type Slide = {
  kind: SlideKind;
  /** Index into listing.photos. */
  photo?: number;
  /** Use the AI-edited version of the photo, when one exists. */
  edited?: boolean;
  title?: string;
  text?: string;
};

export type Listing = {
  id: string;
  address: string;
  city: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  highlights: string[];
  notes: string;
  photos: string[];
  status: ListingStatus;
  openHouse?: { date: string; time: string };
  /** AI edits keyed by photo uri. */
  edits?: Record<string, PhotoEdit>;
  createdAt: string;
};

export type Adjust = { exposure: number; contrast: number; saturation: number; warmth: number };

export type Post = {
  id: string;
  listingId: string;
  kind: PostKind;
  photoIndex: number;
  template: TemplateId;
  format: FormatId;
  preset: PresetId;
  strength: number;
  /** Cached result of the auto-enhance analysis for the chosen photo. */
  autoAdjust?: Adjust;
  tone: Tone;
  platform: Platform;
  seed: number;
  caption: string;
  captionEdited: boolean;
  /** Single-image posts: show the AI-edited version of the photo. */
  useEdit?: boolean;
  /** Carousel formulas carry their own slides. */
  slides?: Slide[];
  slidesBy?: 'ai' | 'local';
  scheduledFor: string; // yyyy-mm-dd
  status: PostStatus;
  postedAt?: string;
};

export type AppData = {
  version: 1;
  onboarded: boolean;
  /** User agreed to send photos/listing details to OpenAI for AI features. */
  aiConsent?: boolean;
  brand: Brand;
  listings: Listing[];
  posts: Post[];
  designs?: import('./design').Design[];
  reels?: import('./reels').Reel[];
};

export const KIND_LABEL: Record<PostKind, string> = {
  coming_soon: 'Coming Soon',
  just_listed: 'Just Listed',
  tour: 'Photo Tour',
  feature: 'Feature Spotlight',
  neighborhood: 'Neighborhood',
  open_house: 'Open House',
  price_improved: 'Price Improved',
  under_contract: 'Under Contract',
  just_sold: 'Just Sold',
  price_point: 'What $X Gets You',
  guess_price: 'Guess the Price',
  before_after: 'Empty vs Staged',
};

export const CAROUSEL_KINDS: PostKind[] = ['tour', 'price_point', 'guess_price', 'before_after'];

export const EDIT_LABEL: Record<EditMode, string> = {
  stage: 'Virtually staged',
  declutter: 'AI-edited: decluttered',
  twilight: 'AI-edited: twilight',
  sky: 'AI-edited: sky',
};

export const STATUS_LABEL: Record<ListingStatus, string> = {
  coming_soon: 'Coming soon',
  active: 'Active',
  pending: 'Under contract',
  sold: 'Sold',
};
