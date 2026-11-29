import { writeCaption } from './captions';
import { addDays, today, uid } from './format';
import { localSlides } from './slides';
import { CAROUSEL_KINDS, type Brand, type Listing, type Post, type PostKind, type TemplateId } from './types';

const TEMPLATE_FOR: Record<PostKind, TemplateId> = {
  coming_soon: 'bold',
  just_listed: 'editorial',
  tour: 'clean',
  feature: 'gallery',
  neighborhood: 'clean',
  open_house: 'bold',
  price_improved: 'editorial',
  under_contract: 'gallery',
  just_sold: 'editorial',
  price_point: 'editorial',
  guess_price: 'bold',
  before_after: 'clean',
};

export function newPost(listing: Listing, brand: Brand, kind: PostKind, scheduledFor: string, photoIndex = 0, seed = 0): Post {
  const post: Post = {
    id: uid(),
    listingId: listing.id,
    kind,
    photoIndex: listing.photos.length ? photoIndex % listing.photos.length : 0,
    template: TEMPLATE_FOR[kind],
    format: 'feed',
    preset: 'auto',
    strength: 0.8,
    tone: 'warm',
    platform: 'instagram',
    seed,
    caption: '',
    captionEdited: false,
    scheduledFor,
    status: 'draft',
  };
  if (CAROUSEL_KINDS.includes(kind)) {
    post.slides = localSlides(kind, listing);
    post.slidesBy = 'local';
    post.template = 'editorial';
  }
  post.caption = writeCaption({ listing, brand, kind, tone: post.tone, platform: post.platform, seed, enhanced: true });
  return post;
}

/**
 * One listing in, a week of posts out. The schedule follows the cadence agents
 * say works: announce, tour, spotlight details, sell the location, open house, follow up.
 */
export function launchKit(listing: Listing, brand: Brand, start = today()): Post[] {
  const n = Math.max(listing.photos.length, 1);
  const plan: { kind: PostKind; day: number; photo: number; seed?: number }[] = [];
  let d = 0;
  if (listing.status === 'coming_soon') {
    plan.push({ kind: 'coming_soon', day: 0, photo: 0 });
    d = 3;
  }
  // Hooks that beat "Just Listed" lead the week (RESEARCH.md): price-point, tour, guess-the-price.
  plan.push({ kind: 'just_listed', day: d, photo: 0 });
  plan.push({ kind: 'price_point', day: d + 1, photo: 0 });
  plan.push({ kind: 'feature', day: d + 2, photo: 2 % n });
  plan.push({ kind: 'tour', day: d + 3, photo: 0 });
  plan.push({ kind: 'guess_price', day: d + 5, photo: 0 });
  if (listing.openHouse?.date) {
    const ohDay = Math.max(d + 1, daysBetween(start, listing.openHouse.date) - 1);
    plan.push({ kind: 'open_house', day: ohDay, photo: 0 });
  }
  plan.push({ kind: 'feature', day: d + 7, photo: 4 % n, seed: 1 });

  return plan
    .sort((a, b) => a.day - b.day)
    .map((p, i) => {
      const post = newPost(listing, brand, p.kind, addDays(start, p.day), p.photo, p.seed ?? i);
      if (p.kind === 'feature' && p.seed === 1) {
        // Second spotlight talks about the second highlight.
        const swapped = { ...listing, highlights: [...listing.highlights.slice(1), ...listing.highlights.slice(0, 1)] };
        post.caption = writeCaption({ listing: swapped, brand, kind: 'feature', tone: post.tone, platform: post.platform, seed: 1, enhanced: true });
      }
      return post;
    });
}

function daysBetween(a: string, b: string) {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

export const STATUS_POST: Partial<Record<Listing['status'], PostKind>> = {
  pending: 'under_contract',
  sold: 'just_sold',
};
