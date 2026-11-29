import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { C } from '@/components/theme';

import { api } from './api';
import { exportFile } from './files';

export const KIND_NAME: Record<string, string> = {
  buyer_guide: 'Buyer guide', seller_guide: 'Seller checklist', relocation: 'Relocation guide', valuation: 'Home value',
  quiz: 'Neighborhood quiz', alerts: 'Listing alerts', open_house: 'Open house sign-in', listing: 'Listing page',
};
export const STATUS: Record<string, { label: string; color: string; bg: string }> = {
  new: { label: 'New', color: '#fff', bg: C.accent },
  contacted: { label: 'Contacted', color: C.ink, bg: C.fill },
  nurture: { label: 'Nurture', color: C.warn, bg: C.warnBg },
  client: { label: 'Client', color: C.accent, bg: C.accentSoft },
  closed: { label: 'Closed', color: C.ink3, bg: C.fill },
};

export const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  if (m < 10080) return `${Math.round(m / 1440)}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export async function exportLeadsCsv() {
  const csv = await api<string>('/api/leads.csv', { raw: true });
  const name = `curbside-leads-${new Date().toISOString().slice(0, 10)}.csv`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
  }
  const f = exportFile(name);
  f.write(csv);
  await Sharing.shareAsync(f.uri, { mimeType: 'text/csv', UTI: 'public.comma-separated-values-text', dialogTitle: 'Export leads' });
}

