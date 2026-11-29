import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Strategist } from '@/components/Strategist';
import { C, SERIF } from '@/components/theme';
import { Button, Chip, Icon, tap } from '@/components/ui';
import { imageSource } from '@/lib/files';
import { addDays, dayLabel, streetOnly, today, ymd } from '@/lib/format';
import { useStore } from '@/lib/store';
import { KIND_LABEL, Post } from '@/lib/types';

export default function Plan() {
  const { data, updatePost } = useStore();
  const [show, setShow] = useState<'upcoming' | 'posted'>('upcoming');
  const t = today();

  const posts = data.posts
    .filter((p) => (show === 'upcoming' ? p.status === 'draft' : p.status === 'posted'))
    .sort((a, b) => (show === 'upcoming' ? a.scheduledFor.localeCompare(b.scheduledFor) : (b.postedAt ?? '').localeCompare(a.postedAt ?? '')));

  const groups = new Map<string, Post[]>();
  for (const p of posts) {
    const key = show === 'posted' ? p.postedAt ?? p.scheduledFor : p.scheduledFor < t ? 'overdue' : p.scheduledFor;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }

  // 7-day strip
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i));
  const countOn = (d: string) => data.posts.filter((p) => p.status === 'draft' && p.scheduledFor === d).length;
  const postedThisWeek = data.posts.filter((p) => p.status === 'posted' && (p.postedAt ?? '') >= addDays(t, -6)).length;

  const toggle = (p: Post) => {
    tap();
    updatePost(p.id, p.status === 'posted' ? { status: 'draft', postedAt: undefined } : { status: 'posted', postedAt: ymd(new Date()) });
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={st.body}>
        <Text style={st.title}>Plan</Text>

        <Strategist />

        <View style={st.streak}>
          <View style={{ flex: 1 }}>
            <Text style={st.streakNum}>{postedThisWeek}</Text>
            <Text style={st.streakLabel}>posts in the last 7 days</Text>
          </View>
          <View style={st.week}>
            {week.map((d) => {
              const n = countOn(d);
              const dt = new Date(d + 'T12:00:00');
              return (
                <View key={d} style={st.day}>
                  <Text style={st.dayName}>{dt.toLocaleDateString('en-US', { weekday: 'narrow' })}</Text>
                  <View style={[st.dayDot, n > 0 && st.dayDotOn, d === t && st.dayToday]}>
                    <Text style={[st.dayNum, n > 0 && { color: '#fff' }]}>{dt.getDate()}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Upcoming" selected={show === 'upcoming'} onPress={() => setShow('upcoming')} />
          <Chip label="Posted" selected={show === 'posted'} onPress={() => setShow('posted')} />
        </View>

        {posts.length === 0 ? (
          <View style={st.empty}>
            <Icon name="calendar" color={C.ink3} size={34} weight="regular" />
            <Text style={st.emptyTitle}>{show === 'upcoming' ? 'Nothing planned yet' : 'No posts marked as posted'}</Text>
            <Text style={st.emptyText}>{show === 'upcoming' ? 'Add a listing and Curbside will plan a week of posts for it.' : 'After you share a post, tap the circle to mark it posted.'}</Text>
            {show === 'upcoming' ? <Button title="Add a listing" icon="plus" onPress={() => router.push('/listing/new')} small /> : null}
          </View>
        ) : (
          [...groups.entries()].map(([key, items]) => (
            <View key={key} style={{ gap: 8 }}>
              <Text style={[st.group, key === 'overdue' && { color: C.danger }]}>{key === 'overdue' ? 'Ready now' : dayLabel(key)}</Text>
              <View style={st.list}>
                {items.map((p, i) => {
                  const l = data.listings.find((x) => x.id === p.listingId);
                  const src = imageSource(l?.photos[p.photoIndex] ?? l?.photos[0]);
                  const done = p.status === 'posted';
                  return (
                    <View key={p.id} style={[st.item, i < items.length - 1 && st.line]}>
                      <Pressable onPress={() => toggle(p)} hitSlop={10} accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel="Mark as posted">
                        <Icon name={done ? 'checkmark.circle.fill' : 'circle'} color={done ? C.accent : C.ink3} size={24} weight="regular" />
                      </Pressable>
                      <Pressable style={st.itemMain} onPress={() => router.push(`/post/${p.id}`)} accessibilityRole="button">
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={[st.itemTitle, done && st.struck]}>{KIND_LABEL[p.kind]}</Text>
                          <Text style={st.itemSub} numberOfLines={1}>{l ? streetOnly(l.address) : ''} · {p.platform[0].toUpperCase() + p.platform.slice(1)}</Text>
                        </View>
                        {src ? <Image source={src} style={st.thumb} /> : null}
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  body: { padding: 20, gap: 18, paddingBottom: 40 },
  title: { fontFamily: SERIF, fontSize: 36, color: C.ink, letterSpacing: -0.6, paddingTop: 8 },
  streak: { backgroundColor: C.ink, borderRadius: 20, padding: 18, gap: 16 },
  streakNum: { fontFamily: SERIF, fontSize: 40, color: '#fff' },
  streakLabel: { color: '#A3A8B0', fontSize: 14, marginTop: -2 },
  week: { flexDirection: 'row', justifyContent: 'space-between' },
  day: { alignItems: 'center', gap: 6 },
  dayName: { color: '#80858D', fontSize: 12, fontWeight: '700' },
  dayDot: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: '#24272C' },
  dayDotOn: { backgroundColor: C.accent },
  dayToday: { borderWidth: 2, borderColor: C.gold },
  dayNum: { color: '#C9CDD3', fontWeight: '700', fontSize: 13 },
  group: { fontSize: 13, fontWeight: '700', color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.8 },
  list: { backgroundColor: C.card, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 14 },
  itemMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingRight: 12 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  itemTitle: { fontSize: 16, fontWeight: '600', color: C.ink },
  struck: { color: C.ink3, textDecorationLine: 'line-through' },
  itemSub: { fontSize: 13, color: C.ink2 },
  thumb: { width: 44, height: 54, borderRadius: 8 },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 40 },
  emptyTitle: { fontFamily: SERIF, fontSize: 22, color: C.ink },
  emptyText: { color: C.ink2, textAlign: 'center', lineHeight: 21, maxWidth: 300, marginBottom: 6 },
});
