import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { C, SERIF } from '@/components/theme';
import { Chip, Icon, Pill, tap } from '@/components/ui';
import { api, LeadPage } from '@/lib/api';
import { imageSource, photoSource } from '@/lib/files';
import { shortDay, streetOnly } from '@/lib/format';
import { photoDataUrl } from '@/lib/render';
import { useStore } from '@/lib/store';

type Opt = { kind: string; title: string; text: string; tag?: string; needsListing?: boolean; who: 'Buyers' | 'Sellers' | 'Movers' | 'Everyone' };

// Ordered by what tends to convert: a home value page and a buyer guide are the classic agent lead magnets.
const OPTIONS: Opt[] = [
  { kind: 'valuation', title: 'What is your home worth?', text: 'A home value request form. You send a value range from recent sales.', tag: 'Best for sellers', who: 'Sellers' },
  { kind: 'buyer_guide', title: 'First-time buyer guide', text: 'Every step from pre-approval to keys. Delivered the moment they sign up.', tag: 'Most popular', who: 'Buyers' },
  { kind: 'seller_guide', title: 'Seller prep checklist', text: '30 days, 2 weeks and photo day. Collects their address and timeline.', who: 'Sellers' },
  { kind: 'relocation', title: 'Moving to your town', text: 'A relocation guide plus your own local picks.', who: 'Movers' },
  { kind: 'quiz', title: 'Neighborhood quiz', text: 'Six lifestyle questions. You send the areas that fit.', who: 'Movers' },
  { kind: 'alerts', title: 'New listing alerts', text: 'Area, budget and bedrooms for your listing alerts.', who: 'Buyers' },
  { kind: 'listing', title: 'Listing details page', text: 'Photo, price and features for one listing, with a showing request.', needsListing: true, who: 'Buyers' },
  { kind: 'open_house', title: 'Open house sign-in', text: 'Visitors sign in on their phone from a QR code or your link.', needsListing: true, who: 'Buyers' },
];

export default function NewPage() {
  const { data } = useStore();
  const params = useLocalSearchParams<{ listing?: string }>();
  const [listingId, setListingId] = useState(params.listing ?? data.listings[0]?.id);
  const [busy, setBusy] = useState<string | null>(null);
  const [who, setWho] = useState<Opt['who'] | 'All'>('All');
  const listing = data.listings.find((l) => l.id === listingId);

  const make = async (o: Opt) => {
    if (o.needsListing && !listing) {
      Alert.alert('Add a listing first', 'This page shows one of your listings.', [{ text: 'OK' }, { text: 'Add listing', onPress: () => router.push('/listing/new') }]);
      return;
    }
    tap();
    setBusy(o.kind);
    try {
      let image: string | undefined;
      if (o.needsListing && listing?.photos[0]) image = (await photoDataUrl(photoSource(listing.photos[0]), 1200, 78)) ?? undefined;
      const r = await api<{ page: LeadPage }>('/api/pages', {
        body: {
          kind: o.kind,
          image,
          listing: o.needsListing && listing ? { address: listing.address, city: listing.city, price: listing.price, beds: listing.beds, baths: listing.baths, sqft: listing.sqft, highlights: listing.highlights, openHouse: listing.openHouse ? `${shortDay(listing.openHouse.date)} · ${listing.openHouse.time}` : undefined } : undefined,
        },
      });
      router.replace(`/page/${r.page.id}`);
    } catch (e: any) {
      Alert.alert('Couldn’t create the page', e.message);
    } finally {
      setBusy(null);
    }
  };

  const shown = OPTIONS.filter((o) => who === 'All' || o.who === who);

  return (
    <ScrollView contentContainerStyle={st.body}>
      <Text style={st.lead}>Pick one. The copy, form and guide are written for you, and you can edit anything after.</Text>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {(['All', 'Buyers', 'Sellers', 'Movers'] as const).map((w) => <Chip key={w} label={w} selected={who === w} onPress={() => setWho(w)} />)}
      </View>
      {shown.map((o) => (
        <Pressable key={o.kind} onPress={() => make(o)} disabled={!!busy} style={({ pressed }) => [st.card, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={o.title}>
          <View style={{ flex: 1, gap: 4 }}>
            {o.tag ? <Pill label={o.tag} /> : null}
            <Text style={st.cardTitle}>{o.title}</Text>
            <Text style={st.cardText}>{o.text}</Text>
            {o.needsListing && listing ? <Text style={st.for}>For {streetOnly(listing.address)}</Text> : null}
          </View>
          {busy === o.kind ? <Text style={st.for}>Creating…</Text> : <Icon name="plus" color={C.ink} size={18} />}
        </Pressable>
      ))}
      {data.listings.length > 1 ? (
        <View style={{ gap: 8 }}>
          <Text style={st.label}>Listing for listing and open house pages</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {data.listings.map((l) => {
              const src = imageSource(l.photos[0]);
              return (
                <Pressable key={l.id} onPress={() => setListingId(l.id)} style={[st.listing, l.id === listingId && st.listingOn]} accessibilityRole="button" accessibilityState={{ selected: l.id === listingId }}>
                  {src ? <Image source={src} style={st.thumb} /> : null}
                  <Text style={st.listingText} numberOfLines={1}>{streetOnly(l.address)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 12, paddingBottom: 48 },
  lead: { fontSize: 15, color: C.ink2, lineHeight: 21 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 18, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cardTitle: { fontFamily: SERIF, fontSize: 20, color: C.ink },
  cardText: { fontSize: 14, color: C.ink2, lineHeight: 20 },
  for: { fontSize: 13, color: C.accent, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '700', color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 8 },
  listing: { width: 120, gap: 6, padding: 6, borderRadius: 12, borderWidth: 2, borderColor: 'transparent' },
  listingOn: { borderColor: C.ink },
  thumb: { width: '100%', height: 80, borderRadius: 8 },
  listingText: { fontSize: 13, color: C.ink, fontWeight: '600' },
});
