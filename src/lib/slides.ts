import { money, shortMoney, specLine, streetOnly } from './format';
import type { Listing, PostKind, Slide } from './types';

/**
 * Offline slide plans for each carousel formula (see RESEARCH.md).
 * The AI server replaces the copy with photo-aware annotations when it's configured.
 */
export function localSlides(kind: PostKind, l: Listing): Slide[] {
  const n = l.photos.length;
  const hl = l.highlights.filter(Boolean);
  const photos = Array.from({ length: n }, (_, i) => i);
  const city = l.city || 'town';
  const reveal: Slide = { kind: 'reveal', title: money(l.price), text: [specLine(l), streetOnly(l.address)].filter(Boolean).join('\n') };

  switch (kind) {
    case 'price_point':
      return [
        { kind: 'cover', photo: 0, title: `What ${shortMoney(l.price) || 'this'} gets you in ${city}`, text: 'Swipe →' },
        ...photos.slice(1, 6).map((p, i): Slide => ({ kind: 'photo', photo: p, text: hl[i] ?? '' })),
        { ...reveal, title: `${money(l.price)} gets you…` , text: [specLine(l), ...hl.slice(0, 3)].filter(Boolean).join('\n') },
        { kind: 'cta', title: 'Want the full tour?', text: 'Comment “TOUR” and I’ll send you every detail.' },
      ];
    case 'guess_price':
      return [
        { kind: 'cover', photo: 0, title: 'Guess the price', text: `${l.beds || ''} bd in ${city} · answer on the last slide`.trim() },
        ...photos.slice(1, 6).map((p, i): Slide => ({ kind: 'photo', photo: p, text: hl[i] ? `Hint: ${hl[i]}` : '' })),
        { ...reveal, title: `Listed at ${money(l.price)}` },
        { kind: 'cta', title: 'Were you close?', text: 'Comment your guess before you peek at the caption!' },
      ];
    case 'before_after': {
      const staged = photos.filter((p) => l.edits?.[l.photos[p]]?.mode === 'stage');
      if (!staged.length) return [];
      return [
        { kind: 'cover', photo: staged[0], edited: true, title: 'Empty vs Staged', text: `${streetOnly(l.address)} · swipe to compare` },
        ...staged.map((p): Slide => ({ kind: 'compare', photo: p, text: '' })),
        { kind: 'cta', title: 'Want to see it in person?', text: 'DM me for a private showing.' },
      ];
    }
    case 'tour':
    default:
      return [
        { kind: 'cover', photo: 0, title: 'Take the tour', text: hl[0] ? `A rare find: ${hl[0].toLowerCase()}` : streetOnly(l.address) },
        ...photos.slice(1, 9).map((p, i): Slide => ({ kind: 'photo', photo: p, text: hl[i + 1] ?? '' })),
        reveal,
        { kind: 'cta', title: 'Want to see it?', text: 'DM me “TOUR” for a private showing.' },
      ];
  }
}
