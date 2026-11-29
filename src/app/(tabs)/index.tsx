import { router } from 'expo-router';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { C, SERIF } from '@/components/theme';
import { Button, Icon, Pill, tap } from '@/components/ui';
import { imageSource } from '@/lib/files';
import { dayLabel, money, specLine, today } from '@/lib/format';
import { launchKit } from '@/lib/kit';
import { useShell } from '@/lib/layout';
import { sampleListing, useStore } from '@/lib/store';
import { KIND_LABEL, STATUS_LABEL } from '@/lib/types';

export default function Listings() {
  const { data, saveListing, addPosts } = useStore();
  const t = today();
  const dueToday = data.posts.filter((p) => p.status === 'draft' && p.scheduledFor <= t);
  const first = data.brand.name.split(' ')[0];
  // Desktop web: listing cards sit in a grid instead of one long column.
  const grid = useShell() !== 'none';

  const trySample = () => {
    const l = sampleListing();
    saveListing(l);
    addPosts(launchKit(l, data.brand));
    router.push(`/listing/${l.id}`);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={st.body}>
        <View style={st.head}>
          <View style={{ flex: 1 }}>
            <Text style={st.hello}>{first ? `Hi, ${first}` : 'Welcome'}</Text>
            <Text style={st.title}>Listings</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="New listing" onPress={() => { tap(); router.push('/listing/new'); }} style={st.add}>
            <Icon name="plus" color="#fff" size={20} />
          </Pressable>
        </View>

        {dueToday.length > 0 && (
          <Pressable onPress={() => router.push('/plan')} style={st.due} accessibilityRole="button">
            <View style={st.dueDot} />
            <View style={{ flex: 1 }}>
              <Text style={st.dueTitle}>{dueToday.length === 1 ? '1 post ready for today' : `${dueToday.length} posts ready for today`}</Text>
              <Text style={st.dueSub} numberOfLines={1}>{dueToday.map((p) => KIND_LABEL[p.kind]).join(' · ')}</Text>
            </View>
            <Icon name="chevron.right" color={C.accent} size={14} />
          </Pressable>
        )}

        {data.listings.length === 0 ? (
          <View style={st.empty}>
            <View style={st.emptyArt}>
              <Image source={require('@/assets/sample/home-1.jpg')} style={st.emptyImg} />
              <View style={st.emptyBadge}>
                <Text style={st.emptyBadgeText}>JUST LISTED</Text>
              </View>
            </View>
            <Text style={st.emptyTitle}>Add a listing to get a week of posts</Text>
            <Text style={st.emptyText}>Pick the photos, add the basics, and Curbside builds your launch kit: graphics, captions and a posting plan.</Text>
            <Button title="Add a listing" icon="plus" onPress={() => router.push('/listing/new')} style={{ alignSelf: 'stretch' }} />
            <Button title="Try a sample listing" kind="ghost" onPress={trySample} />
          </View>
        ) : (
          <View style={grid ? st.grid : { gap: 16 }}>
            {data.listings.map((l) => {
              const posts = data.posts.filter((p) => p.listingId === l.id);
              const next = posts.filter((p) => p.status === 'draft').sort((a, b) => a.scheduledFor.localeCompare(b.scheduledFor))[0];
              const posted = posts.filter((p) => p.status === 'posted').length;
              const src = imageSource(l.photos[0]);
              return (
                <Pressable key={l.id} onPress={() => router.push(`/listing/${l.id}`)} style={({ pressed }) => [st.card, grid && st.gridCard, pressed && { opacity: 0.9 }]} accessibilityRole="button" accessibilityLabel={l.address}>
                  {src ? <Image source={src} style={st.cardImg} /> : <View style={[st.cardImg, { backgroundColor: C.fill }]} />}
                  <View style={st.cardStatus}>
                    <Pill label={STATUS_LABEL[l.status]} color="#fff" bg="rgba(0,0,0,0.55)" />
                  </View>
                  <View style={st.cardBody}>
                    <Text style={st.price}>{money(l.price)}</Text>
                    <Text style={st.addr} numberOfLines={1}>{[l.address, l.city].filter(Boolean).join(', ')}</Text>
                    <Text style={st.spec}>{specLine(l)}</Text>
                    <View style={st.cardFoot}>
                      <Text style={st.foot}>{posts.length ? `${posted}/${posts.length} posted` : 'No posts yet'}</Text>
                      {next ? <Text style={st.footNext} numberOfLines={1}>Next: {KIND_LABEL[next.kind]} · {dayLabel(next.scheduledFor)}</Text> : null}
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, paddingBottom: 40, gap: 20 },
  head: { flexDirection: 'row', alignItems: 'flex-end', paddingTop: 8 },
  hello: { fontSize: 15, color: C.ink2, fontWeight: '500' },
  title: { fontFamily: SERIF, fontSize: 36, color: C.ink, letterSpacing: -0.6 },
  add: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  due: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.accentSoft, borderRadius: 16, padding: 14 },
  dueDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent },
  dueTitle: { fontSize: 15, fontWeight: '700', color: C.accent },
  dueSub: { fontSize: 13, color: C.accent, opacity: 0.8 },
  empty: { alignItems: 'center', gap: 14, paddingTop: 24 },
  emptyArt: { width: 200, height: 250, borderRadius: 20, overflow: 'hidden', marginBottom: 10, transform: [{ rotate: '-3deg' }], shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 16, shadowOffset: { width: 0, height: 8 } },
  emptyImg: { width: 200, height: 250 },
  emptyBadge: { position: 'absolute', left: 0, top: 18, backgroundColor: C.accent, paddingHorizontal: 12, paddingVertical: 8 },
  emptyBadgeText: { color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 1 },
  emptyTitle: { fontFamily: SERIF, fontSize: 24, color: C.ink, textAlign: 'center', lineHeight: 30 },
  emptyText: { fontSize: 15, color: C.ink2, textAlign: 'center', lineHeight: 22, marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  gridCard: { width: 300, flexGrow: 1, maxWidth: 420 },
  card: { backgroundColor: C.card, borderRadius: 20, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cardImg: { width: '100%', height: 200 },
  cardStatus: { position: 'absolute', top: 12, left: 12 },
  cardBody: { padding: 16, gap: 3 },
  price: { fontFamily: SERIF, fontSize: 24, color: C.ink },
  addr: { fontSize: 15, color: C.ink, fontWeight: '500' },
  spec: { fontSize: 14, color: C.ink2 },
  cardFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, gap: 8 },
  foot: { fontSize: 13, color: C.ink3, fontWeight: '600' },
  footNext: { fontSize: 13, color: C.accent, fontWeight: '600', flexShrink: 1 },
});
