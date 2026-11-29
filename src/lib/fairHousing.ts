export type FairHousingFlag = { phrase: string; why: string; tryInstead: string };

const RULES: { re: RegExp; why: string; tryInstead: string }[] = [
  { re: /\bfamily[- ]friendly\b/gi, why: 'Can read as a preference for families (familial status).', tryInstead: 'spacious, flexible layout' },
  { re: /\bperfect for (a |the )?(young |growing |new )?(famil(y|ies)|couples?|singles?|retirees|empty[- ]nesters|kids|children)\b/gi, why: 'Describe the home, not who should buy it.', tryInstead: 'room to spread out' },
  { re: /\bmaster (bed(room)?|suite|bath(room)?)\b/gi, why: 'Many MLSs now ask for "primary".', tryInstead: 'primary suite' },
  { re: /\bbachelor pad\b/gi, why: 'Implies a preferred buyer (sex, familial status).', tryInstead: 'low-maintenance retreat' },
  { re: /\b(safe|exclusive|crime[- ]free|integrated|desirable) (neighbou?rhood|area|community|street)\b/gi, why: 'Can be read as steering. Point to facts like parks or commute.', tryInstead: 'quiet, tree-lined street' },
  { re: /\b(christian|church[- ]going|jewish|muslim|catholic)\b/gi, why: 'References to religion are protected-class language.', tryInstead: 'near (name the landmark)' },
  { re: /\b(handicap(ped)?|able[- ]bodied|wheelchair[- ]bound|crippled)\b/gi, why: 'Describe the feature, not the person.', tryInstead: 'step-free entry' },
  { re: /\bno (kids|children|students|section ?8|vouchers)\b/gi, why: 'Exclusionary language.', tryInstead: 'remove this phrase' },
  { re: /\b(mature|adult) (buyers?|community|living)\b/gi, why: 'Only valid for legally age-restricted (55+) housing.', tryInstead: 'low-maintenance living' },
  { re: /\bmother[- ]in[- ]law (suite|unit|apartment)\b/gi, why: 'Some boards discourage it; ADU is neutral.', tryInstead: 'guest suite / ADU' },
  { re: /\bman cave\b/gi, why: 'Gendered wording some MLSs flag.', tryInstead: 'bonus room' },
];

export function checkFairHousing(text: string): FairHousingFlag[] {
  const out: FairHousingFlag[] = [];
  const seen = new Set<string>();
  for (const r of RULES) {
    for (const m of text.matchAll(r.re)) {
      const phrase = m[0];
      const key = phrase.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ phrase, why: r.why, tryInstead: r.tryInstead });
    }
  }
  return out;
}
