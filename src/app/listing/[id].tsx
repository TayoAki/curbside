import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useContentWidth, useShell } from '@/lib/layout';
import { C, SERIF } from '@/components/theme';
import { Button, Icon, Pill, Section, tap } from '@/components/ui';
import { imageSource } from '@/lib/files';
import { dayLabel, money, shortDay, specLine, today } from '@/lib/format';
import { launchKit, newPost } from '@/lib/kit';
import { useStore } from '@/lib/store';
import { KIND_LABEL, PostKind, STATUS_LABEL } from '@/lib/types';

const CREATE: PostKind[] = ['price_point', 'guess_price', 'tour', 'before_after', 'just_listed', 'feature', 'open_house', 'price_improved', 'neighborhood', 'under_contract', 'just_sold', 'coming_soon'];
const TRENDING: Partial<Record<PostKind, string>> = { price_point: 'Trending · carousel', guess_price: 'Trending · carousel', tour: 'Carousel', before_after: 'AI staging · carousel' };

export default function ListingDetail() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { data, addPosts, saveListing, deleteListing } = useStore();
  const insets = useSafeAreaInsets();
  // Photos fill the column: the window on phones, the main column (shorter) in the desktop web shell.
  const W = useContentWidth();
  const PH = useShell() === 'none' ? W * 1.05 : Math.min(W * 0.62, 480);
  const l = data.listings.find((x) => x.id === id);
  const [page, setPage] = useState(0);
  const [sheet, setSheet] = useState(false);
  if (!l) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const posts = data.posts.filter((p) => p.listingId === l.id).sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor));
  const posted = posts.filter((p) => p.status === 'posted').length;

  const create = (kind: PostKind) => {
    setSheet(false);
    const next = { ...l };
    if (kind === 'under_contract') next.status = 'pending';
    if (kind === 'just_sold') next.status = 'sold';
    if (next.status !== l.status) saveListing(next);
    const p = newPost(next, data.brand, kind, today(), kind === 'feature' ? 2 : 0, posts.length);
    addPosts([p]);
    router.push(`/post/${p.id}`);
  };

  const regenerate = () => addPosts(launchKit(l, data.brand));

  const remove = () =>
    Alert.alert('Delete this listing?', 'Its photos and posts will be removed from this device.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteListing(l.id);
          router.back();
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Stack.Screen
        options={{
          title: '',
          headerTransparent: true,
          headerStyle: { backgroundColor: 'transparent' },
          headerTintColor: '#fff',
          headerRight: () => (
            <Pressable onPress={() => router.push(`/listing/new?id=${l.id}`)} style={st.headBtn} accessibilityRole="button" accessibilityLabel="Edit listing">
              <Icon name="pencil" color={C.ink} size={15} />
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 120 + insets.bottom }}>
        <View>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / W))}>
            {l.photos.map((p, i) => {
              const src = imageSource(p);
              return src ? <Image key={p + i} source={src} style={{ width: W, height: PH }} /> : null;
            })}
          </ScrollView>
          <View style={st.counter}>
            <Text style={st.counterText}>{page + 1} / {l.photos.length}</Text>
          </View>
        </View>

        <View style={st.body}>
          {fresh ? (
            <View style={st.fresh}>
              <Icon name="sparkles" color={C.accent} size={18} />
              <Text style={st.freshText}>Your launch kit is ready: {posts.length} posts planned. Open one to fine-tune it, then share.</Text>
            </View>
          ) : null}

          <View style={{ gap: 4 }}>
            <Pill label={STATUS_LABEL[l.status]} />
            <Text style={st.price}>{money(l.price)}</Text>
            <Text style={st.spec}>{specLine(l)}</Text>
            <Text style={st.addr}>{[l.address, l.city].filter(Boolean).join(', ')}</Text>
            {l.openHouse?.date ? <Text style={st.oh}>Open house {shortDay(l.openHouse.date)}{l.openHouse.time ? `, ${l.openHouse.time}` : ''}</Text> : null}
          </View>

          {l.highlights.length > 0 && (
            <View style={st.wrap}>
              {l.highlights.map((h) => (
                <View key={h} style={st.hl}>
                  <Text style={st.hlText}>{h}</Text>
                </View>
              ))}
            </View>
          )}

          <Pressable onPress={() => router.push(`/studio/${l.id}`)} style={st.studio} accessibilityRole="button">
            <View style={st.studioIcon}>
              <Icon name="sparkles" color="#fff" size={18} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={st.studioTitle}>AI Photo Studio</Text>
              <Text style={st.studioSub}>
                {Object.keys(l.edits ?? {}).length ? `${Object.keys(l.edits ?? {}).length} photo${Object.keys(l.edits ?? {}).length > 1 ? 's' : ''} edited · ` : ''}Virtual staging, declutter, twilight. Labelled for MLS rules.
              </Text>
            </View>
            <Icon name="chevron.right" color="#fff" size={13} />
          </Pressable>

          <Pressable onPress={() => router.push({ pathname: '/create', params: { listing: l.id } })} style={[st.studio, { backgroundColor: C.card, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line }]} accessibilityRole="button">
            <View style={[st.studioIcon, { backgroundColor: C.accentSoft }]}>
              <Icon name="square.grid.2x2" color={C.accent} size={18} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[st.studioTitle, { color: C.ink }]}>Templates for this listing</Text>
              <Text style={[st.studioSub, { color: C.ink2 }]}>Just listed, open house, carousels, stories. Already filled in.</Text>
            </View>
            <Icon name="chevron.right" color={C.ink3} size={13} />
          </Pressable>

          <Section title={`Launch kit · ${posted}/${posts.length} posted`} action={posts.length === 0 ? undefined : <Text style={st.link} onPress={() => setSheet(true)}>+ New post</Text>}>
            {posts.length === 0 ? (
              <View style={st.emptyKit}>
                <Text style={st.emptyKitText}>No posts yet for this listing.</Text>
                <Button title="Generate launch kit" icon="sparkles" onPress={regenerate} small />
              </View>
            ) : (
              <View style={st.list}>
                {posts.map((p, i) => {
                  const src = imageSource(l.photos[p.photoIndex] ?? l.photos[0]);
                  const done = p.status === 'posted';
                  return (
                    <Pressable key={p.id} onPress={() => router.push(`/post/${p.id}`)} style={({ pressed }) => [st.item, i < posts.length - 1 && st.itemLine, pressed && { backgroundColor: C.fill }]} accessibilityRole="button">
                      {src ? <Image source={src} style={st.itemImg} /> : <View style={st.itemImg} />}
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text style={[st.itemTitle, done && { color: C.ink3 }]}>{KIND_LABEL[p.kind]}</Text>
                        <Text style={st.itemSub} numberOfLines={1}>{done ? 'Posted' : dayLabel(p.scheduledFor)} · {p.platform[0].toUpperCase() + p.platform.slice(1)}</Text>
                      </View>
                      {done ? <Icon name="checkmark.circle.fill" color={C.accent} size={22} /> : <Icon name="chevron.right" color={C.ink3} size={13} />}
                    </Pressable>
                  );
                })}
              </View>
            )}
          </Section>

          <Pressable onPress={remove} style={{ alignSelf: 'center', padding: 12 }} accessibilityRole="button">
            <Text style={{ color: C.danger, fontWeight: '600' }}>Delete listing</Text>
          </Pressable>
        </View>
      </ScrollView>

      <View style={[st.bar, { paddingBottom: insets.bottom + 12 }]}>
        <Button title="Create a post" icon="plus" onPress={() => { tap(); setSheet(true); }} />
      </View>

      <Modal visible={sheet} transparent animationType="slide" onRequestClose={() => setSheet(false)}>
        <Pressable style={st.scrim} onPress={() => setSheet(false)} />
        <View style={[st.sheet, { paddingBottom: insets.bottom + 16 }]}>
          <View style={st.grabber} />
          <Text style={st.sheetTitle}>What’s the news?</Text>
          <View style={st.grid}>
            {CREATE.map((k) => (
              <Pressable key={k} onPress={() => create(k)} style={({ pressed }) => [st.kind, pressed && { backgroundColor: C.fill }]} accessibilityRole="button">
                <Text style={st.kindText}>{KIND_LABEL[k]}</Text>
                {TRENDING[k] ? <Text style={[st.kindSub, k !== 'tour' && { color: C.accent }]}>{TRENDING[k]}</Text> : null}
                {k === 'under_contract' || k === 'just_sold' ? <Text style={st.kindSub}>Updates status</Text> : null}
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  headBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center' },
  counter: { position: 'absolute', right: 14, bottom: 14, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  counterText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  body: { padding: 20, gap: 22 },
  fresh: { flexDirection: 'row', gap: 10, backgroundColor: C.accentSoft, padding: 14, borderRadius: 14, alignItems: 'flex-start' },
  freshText: { flex: 1, color: C.accent, fontSize: 14, lineHeight: 20, fontWeight: '600' },
  price: { fontFamily: SERIF, fontSize: 34, color: C.ink, marginTop: 6 },
  spec: { fontSize: 16, color: C.ink, fontWeight: '500' },
  addr: { fontSize: 15, color: C.ink2 },
  oh: { fontSize: 14, color: C.accent, fontWeight: '600', marginTop: 4 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  hl: { backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  hlText: { fontSize: 13, color: C.ink, fontWeight: '500' },
  link: { color: C.accent, fontWeight: '700', fontSize: 14 },
  emptyKit: { backgroundColor: C.card, borderRadius: 16, padding: 16, gap: 12, alignItems: 'flex-start' },
  emptyKitText: { color: C.ink2 },
  list: { backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  itemLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  itemImg: { width: 48, height: 60, borderRadius: 8, backgroundColor: C.fill },
  itemTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  itemSub: { fontSize: 13, color: C.ink2 },
  studio: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.ink, borderRadius: 18, padding: 14 },
  studioIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  studioTitle: { color: '#fff', fontWeight: '700', fontSize: 16 },
  studioSub: { color: '#A3A8B0', fontSize: 13, lineHeight: 18, marginTop: 1 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: 'rgba(246,244,239,0.96)', borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  scrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, gap: 14 },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center' },
  sheetTitle: { fontFamily: SERIF, fontSize: 24, color: C.ink },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  kind: { width: '48%', flexGrow: 1, backgroundColor: C.card, borderRadius: 14, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, minHeight: 58, justifyContent: 'center' },
  kindText: { fontSize: 15, fontWeight: '600', color: C.ink },
  kindSub: { fontSize: 12, color: C.ink3, marginTop: 2 },
});
