import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useContentWidth } from '@/lib/layout';
import { C, SERIF } from '@/components/theme';
import { Chip, Icon, tap } from '@/components/ui';
import { Category, CATEGORY_LABEL, Design, instantiate, ratio, Template } from '@/lib/design';
import { streetOnly } from '@/lib/format';
import { designSrcs, designThumb, useDesignFonts, useDesignImages } from '@/lib/render';
import { sampleListing, useStore } from '@/lib/store';
import { ReelGallery } from '@/components/ReelGallery';
import { REEL_TEMPLATES } from '@/lib/reels';
import { TEMPLATES, weeklyPicks } from '@/lib/templates';

const CATS: (Category | 'all')[] = ['all', 'listing', 'leads', 'local', 'authority', 'story', 'seasonal', 'text'];

export default function Create() {
  const { listing: listingParam, mode: modeParam } = useLocalSearchParams<{ listing?: string; mode?: string }>();
  const { data, saveDesign, saveListing } = useStore();
  const width = useContentWidth();
  const [cat, setCat] = useState<Category | 'all'>('all');
  const [mode, setMode] = useState<'posts' | 'reels'>(modeParam === 'reels' ? 'reels' : 'posts');
  const [listingId, setListingId] = useState<string | undefined>(listingParam ?? data.listings[0]?.id);
  const listing = data.listings.find((l) => l.id === (listingParam ?? listingId)) ?? data.listings[0];
  const brand = data.brand;
  const fonts = useDesignFonts();

  // Previews are each template filled with this agent's brand and listing.
  const previews = useMemo(() => Object.fromEntries(TEMPLATES.map((t) => [t.id, instantiate(t, brand, listing)])), [brand, listing]);
  const images = useDesignImages(Object.values(previews).flatMap(designSrcs));
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  const thumbKey = `${brand.name}|${brand.color}|${brand.headshot}|${listing?.id}|${Object.keys(images).length}`;

  useEffect(() => {
    if (!fonts) return;
    let alive = true;
    (async () => {
      const out: Record<string, string> = {};
      for (const t of TEMPLATES) {
        const d = previews[t.id];
        if (designSrcs(d).some((s) => s !== 'headshot' && !(s in images))) continue;
        const uri = await designThumb(d, brand, fonts, images, 320);
        if (!alive) return;
        if (uri) out[t.id] = uri;
        if (Object.keys(out).length % 6 === 0) setThumbs((m) => ({ ...m, ...out }));
      }
      if (alive) setThumbs((m) => ({ ...m, ...out }));
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fonts, thumbKey]);

  const open = (t: Template) => {
    tap();
    if (t.needsListing && !listing) {
      Alert.alert('This one uses a listing', 'Add a listing first, or try it with a sample home.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Use sample home', onPress: () => { const s = sampleListing(); saveListing(s); setListingId(s.id); } },
        { text: 'Add listing', onPress: () => router.push('/listing/new') },
      ]);
      return;
    }
    const d = instantiate(t, brand, t.needsListing ? listing : listing);
    saveDesign(d);
    router.push(`/design/${d.id}`);
  };

  const cols = width >= 1100 ? 6 : width >= 760 ? 5 : width >= 600 ? 3 : 2;
  const gap = 12;
  const cardW = (Math.min(width, 1200) - 40 - gap * (cols - 1)) / cols;
  const shown = TEMPLATES.filter((t) => cat === 'all' || t.category === cat);
  const picks = weeklyPicks(!!listing);
  const mine = data.designs ?? [];

  const Thumb = ({ t, w }: { t: Template; w: number }) => (
    <Pressable onPress={() => open(t)} style={({ pressed }) => [{ width: w }, pressed && { opacity: 0.85 }]} accessibilityRole="button" accessibilityLabel={t.name}>
      <View style={[st.thumb, { width: w, height: w * ratio(t.format) }]}>
        {thumbs[t.id] ? <Image source={{ uri: thumbs[t.id] }} style={{ width: '100%', height: '100%' }} /> : <ActivityIndicator color={C.ink3} />}
        {t.pages.length > 1 ? (
          <View style={st.badge}>
            <Text style={st.badgeText}>{t.pages.length} slides</Text>
          </View>
        ) : null}
        {t.tags?.includes('trending') ? (
          <View style={st.trend}>
            <Text style={st.badgeText}>Trending</Text>
          </View>
        ) : null}
      </View>
      <Text style={st.name} numberOfLines={1}>{t.name}</Text>
    </Pressable>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={[st.body, { maxWidth: 1200, alignSelf: 'center', width: '100%' }]}>
        <Text style={st.title}>Create</Text>
        <Text style={st.sub}>{TEMPLATES.length} post templates and {REEL_TEMPLATES.length} reels, already filled in with your brand{listing ? ' and listing' : ''}. Tap one to tweak and post.</Text>

        <View style={st.seg}>
          {(['posts', 'reels'] as const).map((m) => (
            <Pressable key={m} onPress={() => setMode(m)} style={[st.segBtn, mode === m && st.segOn]} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}>
              <Icon name={m === 'reels' ? 'play.rectangle.fill' : 'square.grid.2x2'} color={mode === m ? '#fff' : C.ink} size={14} />
              <Text style={[st.segText, mode === m && { color: '#fff' }]}>{m === 'posts' ? 'Posts & carousels' : 'Reels & video'}</Text>
            </Pressable>
          ))}
        </View>

        {data.listings.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {data.listings.map((l) => (
              <Chip key={l.id} label={streetOnly(l.address)} selected={l.id === listing?.id} onPress={() => setListingId(l.id)} />
            ))}
          </ScrollView>
        ) : null}

        {mode === 'reels' ? <ReelGallery listing={listing} onListing={setListingId} /> : null}
        {mode === 'posts' ? (<>
        <View style={{ gap: 10 }}>
          <View style={st.secHead}>
            <Icon name="sparkles" color={C.accent} size={16} />
            <Text style={st.secTitle}>Done for you this week</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
            {picks.map((t) => (
              <Thumb key={t.id} t={t} w={150} />
            ))}
          </ScrollView>
        </View>

        {mine.length ? (
          <View style={{ gap: 10 }}>
            <Text style={st.secTitle}>My designs</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              {mine.slice(0, 20).map((d) => (
                <MyDesign key={d.id} d={d} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {CATS.map((c) => (
            <Chip key={c} label={c === 'all' ? 'All' : CATEGORY_LABEL[c]} selected={cat === c} onPress={() => setCat(c)} />
          ))}
        </ScrollView>

        <View style={[st.grid, { gap }]}>
          {shown.map((t) => (
            <Thumb key={t.id} t={t} w={cardW} />
          ))}
        </View>
        </>) : null}
      </ScrollView>
    </SafeAreaView>
  );

  function MyDesign({ d }: { d: Design }) {
    const [uri, setUri] = useState<string | null>(null);
    const imgs = useDesignImages(designSrcs(d));
    const ready = designSrcs(d).every((s) => s === 'headshot' || s in imgs);
    useEffect(() => {
      if (!fonts || !ready) return;
      designThumb(d, brand, fonts, imgs, 260).then(setUri);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [d.updatedAt, ready]);
    return (
      <Pressable onPress={() => router.push(`/design/${d.id}`)} style={{ width: 120 }} accessibilityRole="button" accessibilityLabel={d.name}>
        <View style={[st.thumb, { width: 120, height: 120 * ratio(d.format) }]}>{uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} /> : <ActivityIndicator color={C.ink3} />}</View>
        <Text style={st.name} numberOfLines={1}>{d.name}</Text>
      </Pressable>
    );
  }
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 20, paddingBottom: 40 },
  title: { fontFamily: SERIF, fontSize: 36, color: C.ink, letterSpacing: -0.6, paddingTop: 8 },
  sub: { fontSize: 15, color: C.ink2, lineHeight: 21, marginTop: -12 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  secTitle: { fontSize: 13, fontWeight: '700', color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  thumb: { borderRadius: 12, overflow: 'hidden', backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  name: { fontSize: 13, fontWeight: '600', color: C.ink, marginTop: 6 },
  badge: { position: 'absolute', right: 8, top: 8, backgroundColor: 'rgba(0,0,0,0.6)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  trend: { position: 'absolute', left: 8, bottom: 8, backgroundColor: C.accent, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  seg: { flexDirection: 'row', gap: 6, backgroundColor: C.fill, borderRadius: 14, padding: 4, alignSelf: 'flex-start' },
  segBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 10 },
  segOn: { backgroundColor: C.ink },
  segText: { fontSize: 14, fontWeight: '600', color: C.ink },
});
