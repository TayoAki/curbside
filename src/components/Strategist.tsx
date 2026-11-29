import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { useAiConsent } from '@/components/AiConsent';
import { C, SERIF } from '@/components/theme';
import { Button, Icon, tap } from '@/components/ui';
import { aiEnabled } from '@/lib/ai';
import { useAuth } from '@/lib/api';
import { change, compact, useInsights } from '@/lib/insights';
import { today } from '@/lib/format';
import { useStore } from '@/lib/store';
import { dayName, designFromItem, getWeek, PlanItem, WeekPlan } from '@/lib/strategist';
import { templateById } from '@/lib/templates';

const GOAL: Record<PlanItem['goal'], { label: string; color: string }> = {
  reach: { label: 'Reach', color: '#2F5D8A' },
  trust: { label: 'Trust', color: C.gold },
  leads: { label: 'Leads', color: C.accent },
};

export function Strategist() {
  const { data, saveDesign } = useStore();
  const { user } = useAuth();
  const { ask, modal } = useAiConsent();
  const [plan, setPlan] = useState<WeekPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const canAi = aiEnabled && !!user;
  const useAi = canAi && !!data.aiConsent;
  const listingKey = data.listings.map((l) => l.id).join(',');

  useEffect(() => {
    getWeek(data, { useAi }).then(setPlan);
    // Re-plan only when listings or AI access change, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listingKey, useAi]);

  const replan = async () => {
    if (!canAi) return;
    if (!(await ask())) return;
    setBusy(true);
    const p = await getWeek(data, { useAi: true, refresh: true });
    setPlan(p);
    setBusy(false);
    if (p.source !== 'ai') Alert.alert('Using the standard plan', 'The AI strategist couldn’t be reached, so this is the done-for-you plan. Try again in a bit.');
  };

  const make = (item: Pick<PlanItem, 'template_id' | 'listing_id' | 'hook'>) => {
    const d = designFromItem(item, data);
    if (!d) {
      Alert.alert('Add a listing first', 'This post uses one of your listings.', [{ text: 'OK' }, { text: 'Add listing', onPress: () => router.push('/listing/new') }]);
      return;
    }
    tap();
    saveDesign(d);
    router.push(`/design/${d.id}`);
  };

  const t = today();
  if (!plan) return <View style={st.card}><ActivityIndicator /></View>;

  return (
    <View style={st.card}>
      {modal}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Icon name="sparkles" color={C.accent} size={14} />
        <Text style={st.kicker}>{plan.source === 'ai' ? 'Your AI strategist' : 'This week’s plan'}</Text>
        <View style={{ flex: 1 }} />
        {canAi ? (
          <Pressable onPress={replan} hitSlop={10} accessibilityRole="button" accessibilityLabel="Re-plan my week" disabled={busy}>
            {busy ? <ActivityIndicator size="small" /> : <Text style={st.action}>{plan.source === 'ai' ? 'Re-plan' : 'Plan with AI'}</Text>}
          </Pressable>
        ) : null}
      </View>
      <Text style={st.theme}>{plan.theme}</Text>
      <Text style={st.focus}>{plan.focus}</Text>

      <View style={st.list}>
        {plan.items.filter((it) => it.date >= t).map((it, i, items) => {
          const tpl = templateById(it.template_id);
          const listing = data.listings.find((l) => l.id === it.listing_id);
          const g = GOAL[it.goal] ?? GOAL.reach;
          return (
            <View key={i} style={[st.item, i < items.length - 1 && st.line]}>
              <View style={[st.day, it.date === t && st.dayToday]}>
                <Text style={[st.dayText, it.date === t && { color: '#fff' }]}>{it.date === t ? 'Today' : dayName(it.date)}</Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={st.hook} numberOfLines={2}>{it.hook || tpl?.name}</Text>
                <Text style={st.why} numberOfLines={2}>
                  <Text style={{ color: g.color, fontWeight: '700' }}>{g.label}</Text> · {tpl?.name}{listing ? ` · ${listing.address.split(',')[0]}` : ''}. {it.why}
                </Text>
              </View>
              <Button small kind="secondary" title="Make" onPress={() => make(it)} />
            </View>
          );
        })}
      </View>

      {plan.story?.idea ? (
        <View style={st.story}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={st.storyLabel}>Story idea for today</Text>
            <Text style={st.storyText}>{plan.story.idea}</Text>
          </View>
          {templateById(plan.story.template_id) ? <Button small kind="light" title="Make" onPress={() => make({ template_id: plan.story.template_id, listing_id: data.listings[0]?.id ?? '', hook: '' })} /> : null}
        </View>
      ) : null}

      <IgStrip />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Button small kind="ghost" icon="chart.bar" title="Monthly report" onPress={() => router.push('/report')} />
        <Button small kind="ghost" icon="sparkles" title="Brand Brain" onPress={() => router.push('/brain')} />
        {user ? <Button small kind="ghost" icon="paperplane.fill" title="Scheduled & auto-DMs" onPress={() => router.push('/social')} /> : null}
        {!user && aiEnabled ? <Button small kind="ghost" title="Sign in for AI planning" onPress={() => router.push('/account')} /> : null}
      </View>
    </View>
  );
}

function IgStrip() {
  const { user } = useAuth();
  const { data } = useInsights();
  if (!user || !data) return null;
  if (!data.connected) {
    if (!data.available) return null;
    return (
      <Pressable onPress={() => router.push('/insights')} style={st.ig} accessibilityRole="button">
        <Icon name="chart.bar" color={C.ink} size={14} />
        <Text style={st.igText}>Connect Instagram so the plan learns from your real numbers</Text>
        <Icon name="chevron.right" color={C.ink3} size={12} />
      </Pressable>
    );
  }
  const d = change(data.totals.reach, data.totals.reachPrev);
  return (
    <Pressable onPress={() => router.push('/insights')} style={st.ig} accessibilityRole="button">
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={st.igText}>
          <Text style={{ fontWeight: '700' }}>{compact(data.totals.reach)}</Text> reached in 30 days{d != null ? ` (${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}%)` : ''} · <Text style={{ fontWeight: '700' }}>{compact(data.totals.linkTaps)}</Text> link taps
        </Text>
        {data.insights[0] ? <Text style={st.igSub} numberOfLines={2}>{data.insights[0]}</Text> : null}
      </View>
      <Icon name="chevron.right" color={C.ink3} size={12} />
    </Pressable>
  );
}

const st = StyleSheet.create({
  ig: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.fill, borderRadius: 14, padding: 12 },
  igText: { flex: 1, fontSize: 13, color: C.ink, lineHeight: 18 },
  igSub: { fontSize: 12, color: C.ink2, lineHeight: 17 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, gap: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  kicker: { fontSize: 12, fontWeight: '700', color: C.accent, textTransform: 'uppercase', letterSpacing: 0.8 },
  action: { color: C.accent, fontWeight: '700', fontSize: 14 },
  theme: { fontFamily: SERIF, fontSize: 24, color: C.ink, letterSpacing: -0.3 },
  focus: { fontSize: 14, color: C.ink2, lineHeight: 20 },
  list: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  day: { width: 52, paddingVertical: 6, borderRadius: 10, backgroundColor: C.fill, alignItems: 'center' },
  dayToday: { backgroundColor: C.ink },
  dayText: { fontSize: 12, fontWeight: '700', color: C.ink2 },
  hook: { fontSize: 15, fontWeight: '600', color: C.ink },
  why: { fontSize: 12, color: C.ink2, lineHeight: 17 },
  story: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.ink, borderRadius: 14, padding: 14 },
  storyLabel: { fontSize: 11, fontWeight: '700', color: '#A3A8B0', textTransform: 'uppercase', letterSpacing: 0.8 },
  storyText: { fontSize: 14, color: '#fff', lineHeight: 20 },
});
