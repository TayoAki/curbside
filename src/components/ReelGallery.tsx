import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useContentWidth } from '@/lib/layout';
import { C } from '@/components/theme';
import { Chip, Icon, tap } from '@/components/ui';
import { imageSource } from '@/lib/files';
import { instantiateReel, Reel, REEL_GROUPS, REEL_TEMPLATES, reelLength, ReelTemplate } from '@/lib/reels';
import { sampleListing, useStore } from '@/lib/store';
import type { Listing } from '@/lib/types';

const LOOK_FONT: Record<string, { fontFamily: string; textTransform?: 'uppercase'; letterSpacing?: number }> = {
  editorial: { fontFamily: 'InstrumentSerif_400Regular' },
  luxury: { fontFamily: 'PlayfairDisplay_500Medium', textTransform: 'uppercase', letterSpacing: 1.5 },
  bold: { fontFamily: 'Inter_800ExtraBold' },
};
const LOOK_BG: Record<string, string> = { editorial: '#F3EEE6', luxury: '#0D0D0C', bold: '#111' };

const posterPhoto = (t: ReelTemplate, listing?: Listing) => {
  const first = t.scenes.find((s) => s.photo)?.photo;
  if (!first) return undefined;
  const n = Number(/(\d+)$/.exec(first)?.[1] ?? 0);
  const photos = listing?.photos?.length ? listing.photos : ['sample:1', 'sample:2', 'sample:3', 'sample:4', 'sample:5'];
  return photos[n % photos.length];
};

export function ReelGallery({ listing, onListing }: { listing?: Listing; onListing: (id: string) => void }) {
  const { data, saveReel, saveListing } = useStore();
  const [group, setGroup] = useState<(typeof REEL_GROUPS)[number] | 'All'>('All');
  const width = useContentWidth();
  const cols = width >= 1100 ? 6 : width >= 760 ? 5 : width >= 600 ? 4 : 2;
  const gap = 12;
  const cardW = (Math.min(width, 1200) - 40 - gap * (cols - 1)) / cols;
  const mine = data.reels ?? [];

  const open = (t: ReelTemplate) => {
    tap();
    if (t.needsListing && !listing) {
      Alert.alert('This reel uses a listing', 'Add a listing first, or try it with a sample home.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Use sample home', onPress: () => { const s = sampleListing(); saveListing(s); onListing(s.id); const r = instantiateReel(t, data.brand, s); saveReel(r); router.push(`/reel/${r.id}`); } },
        { text: 'Add listing', onPress: () => router.push('/listing/new') },
      ]);
      return;
    }
    const r = instantiateReel(t, data.brand, listing);
    saveReel(r);
    router.push(`/reel/${r.id}`);
  };

  const shown = REEL_TEMPLATES.filter((t) => group === 'All' || t.group === group);
  return (
    <View style={{ gap: 16 }}>
      {mine.length ? (
        <View style={{ gap: 10 }}>
          <Text style={st.secTitle}>My reels</Text>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            {mine.slice(0, 10).map((r) => <MyReel key={r.id} r={r} />)}
          </View>
        </View>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {(['All', ...REEL_GROUPS] as const).map((g) => <Chip key={g} label={g} selected={group === g} onPress={() => setGroup(g)} />)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
        {shown.map((t) => {
          const src = imageSource(posterPhoto(t, listing));
          const f = LOOK_FONT[t.look];
          return (
            <Pressable key={t.id} onPress={() => open(t)} style={({ pressed }) => [{ width: cardW }, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={`${t.name} reel`}>
              <View style={[st.poster, { height: (cardW * 16) / 9, backgroundColor: LOOK_BG[t.look] }]}>
                {src ? <Image source={src} style={StyleSheet.absoluteFill} /> : null}
                <View style={[StyleSheet.absoluteFill, { backgroundColor: src ? 'rgba(0,0,0,.32)' : 'transparent' }]} />
                <View style={st.posterTop}>
                  <View style={st.pill}><Icon name="play.fill" color="#fff" size={9} /><Text style={st.pillText}>{reelLength(t as unknown as Reel).toFixed(0)}s</Text></View>
                  {t.tags?.[0] ? <View style={[st.pill, { backgroundColor: C.accent }]}><Text style={st.pillText}>{t.tags[0]}</Text></View> : null}
                </View>
                <Text style={[st.posterTitle, f, { color: src || t.look !== 'editorial' ? '#fff' : C.ink, fontSize: Math.max(16, cardW / 8.5) }]} numberOfLines={3}>{t.name}</Text>
              </View>
              <Text style={st.name} numberOfLines={1}>{t.name}</Text>
              <Text style={st.meta} numberOfLines={1}>{t.scenes.length} scenes · {t.look === 'editorial' ? 'Editorial' : t.look === 'luxury' ? 'Luxury' : 'Bold'}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function MyReel({ r }: { r: Reel }) {
  const src = imageSource(r.scenes.find((s) => s.photo)?.photo);
  return (
    <Pressable onPress={() => router.push(`/reel/${r.id}`)} style={{ width: 96 }} accessibilityRole="button" accessibilityLabel={r.name}>
      <View style={[st.poster, { height: 170, backgroundColor: C.ink }]}>
        {src ? <Image source={src} style={StyleSheet.absoluteFill} /> : null}
        <View style={st.myPlay}><Icon name="play.fill" color="#fff" size={12} /></View>
      </View>
      <Text style={st.name} numberOfLines={1}>{r.name}</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  secTitle: { fontSize: 13, fontWeight: '700', color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.8 },
  poster: { borderRadius: 14, overflow: 'hidden', justifyContent: 'flex-end', padding: 12 },
  posterTop: { position: 'absolute', top: 10, left: 10, right: 10, flexDirection: 'row', gap: 6 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(0,0,0,.55)', borderRadius: 99, paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  posterTitle: { lineHeight: undefined },
  myPlay: { position: 'absolute', left: 8, bottom: 8, width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(0,0,0,.55)', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 13, fontWeight: '600', color: C.ink, marginTop: 6 },
  meta: { fontSize: 12, color: C.ink3 },
});
