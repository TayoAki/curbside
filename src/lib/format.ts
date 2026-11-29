export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const money = (n: number) =>
  n > 0 ? '$' + Math.round(n).toLocaleString('en-US') : 'Price on request';

export const shortMoney = (n: number) => {
  if (!n) return '';
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(n % 1_000_000 === 0 ? 0 : 2).replace(/\.?0+$/, '') + 'M';
  if (n >= 1000) return '$' + Math.round(n / 1000) + 'K';
  return '$' + n;
};

export const num = (n: number) => (n ? n.toLocaleString('en-US') : '');

export const specLine = (l: { beds: number; baths: number; sqft: number }) =>
  [l.beds ? `${l.beds} bd` : '', l.baths ? `${l.baths} ba` : '', l.sqft ? `${num(l.sqft)} sq ft` : '']
    .filter(Boolean)
    .join('  ·  ');

/** Local yyyy-mm-dd */
export const ymd = (d: Date) => {
  const p = (x: number) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export const parseYmd = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

export const addDays = (s: string, n: number) => {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
};

export const today = () => ymd(new Date());

export const dayLabel = (s: string) => {
  const t = today();
  if (s === t) return 'Today';
  if (s === addDays(t, 1)) return 'Tomorrow';
  if (s === addDays(t, -1)) return 'Yesterday';
  return parseYmd(s).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
};

export const shortDay = (s: string) =>
  parseYmd(s).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export const streetOnly = (address: string) => address.split(',')[0].trim();
