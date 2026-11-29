export const REEL_W: number;
export const REEL_H: number;
export const TRANSITION: number;
export type Look = { name: string; ground: string; ink: string; soft: string; accent: string; overlay: string; display: string; displayWeight: number; displayCase: string; body: string; track: string; pace: number };
export const LOOKS: Record<'editorial' | 'luxury' | 'bold', Look>;
export const GOOGLE_FONTS: string;
export type ReelSpec = { look: Look & { id: string }; accent?: string; brand?: { name?: string; brokerage?: string; license?: string; phone?: string; email?: string; headshot?: string }; watermark?: boolean; transition?: string; scenes: Array<Record<string, unknown> & { kind: string; dur: number }> };
export function reelDuration(spec: ReelSpec): number;
export function buildReelHtml(spec: ReelSpec, opts?: { mode?: 'preview' | 'render'; gsap?: { src: string }; fontCss?: string; audio?: { src: string; volume?: number } }): string;
