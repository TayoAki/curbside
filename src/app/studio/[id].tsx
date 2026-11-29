import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Dimensions, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAiConsent } from '@/components/AiConsent';
import { C } from '@/components/theme';
import { Button, Chip, Icon, tap } from '@/components/ui';
import { aiEditPhoto, aiEnabled, STAGE_STYLES } from '@/lib/ai';
import { imageSource, photoSource, removePhoto } from '@/lib/files';
import { today } from '@/lib/format';
import { newPost } from '@/lib/kit';
import { photoDataUrl } from '@/lib/render';
import { useStore } from '@/lib/store';
import { EDIT_LABEL, EditMode } from '@/lib/types';

const SW = Dimensions.get('window').width;

const TOOLS: { mode: EditMode; name: string; blurb: string }[] = [
  { mode: 'stage', name: 'Virtual staging', blurb: 'Furnish an empty room' },
  { mode: 'declutter', name: 'Declutter', blurb: 'Remove personal items' },
  { mode: 'twilight', name: 'Twilight', blurb: 'Day exterior to dusk' },
  { mode: 'sky', name: 'Blue sky', blurb: 'Swap a gray sky' },
];

export default function Studio() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, saveListing, addPosts } = useStore();
  const insets = useSafeAreaInsets();
  const l = data.listings.find((x) => x.id === id);
  const [sel, setSel] = useState(0);
  const [mode, setMode] = useState<EditMode>('stage');
  const [style, setStyle] = useState(STAGE_STYLES[0]);
  const [busy, setBusy] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  const { ask, modal } = useAiConsent();
  if (!l) return null;

  const uri = l.photos[sel];
  const edit = l.edits?.[uri];
  const shown = edit && !showOriginal ? imageSource(edit.uri) : imageSource(uri);
  const stagedCount = l.photos.filter((p) => l.edits?.[p]?.mode === 'stage').length;

  const run = async () => {
    if (!aiEnabled) {
      Alert.alert('AI isn’t set up yet', 'Add your Curbside AI server URL (EXPO_PUBLIC_AI_API_URL) to turn on OpenAI photo editing.');
      return;
    }
    if (!(await ask())) return;
    tap();
    setBusy(true);
    try {
      const dataUrl = await photoDataUrl(photoSource(uri), 1536, 90);
      if (!dataUrl) throw new Error('Couldn’t read that photo.');
      const result = await aiEditPhoto(dataUrl, mode, mode === 'stage' ? style : undefined);
      if (edit) removePhoto(edit.uri);
      saveListing({ ...l, edits: { ...(l.edits ?? {}), [uri]: result } });
      setShowOriginal(false);
    } catch (e: any) {
      Alert.alert('AI edit failed', e?.message ?? 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const discard = () => {
    if (!edit) return;
    removePhoto(edit.uri);
    const edits = { ...(l.edits ?? {}) };
    delete edits[uri];
    saveListing({ ...l, edits });
  };

  const makeCompare = () => {
    const p = newPost(l, data.brand, 'before_after', today(), 0, stagedCount);
    addPosts([p]);
    router.replace(`/post/${p.id}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.editor }}>
      <Stack.Screen options={{ title: 'AI Photo Studio', headerStyle: { backgroundColor: C.editor }, headerTintColor: '#fff', contentStyle: { backgroundColor: C.editor } }} />
      <ScrollView contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}>
        <Pressable onPressIn={() => setShowOriginal(true)} onPressOut={() => setShowOriginal(false)} disabled={!edit} accessibilityLabel="Hold to see the original">
          {shown ? <Image source={shown} style={{ width: SW, height: SW * 1.0 }} resizeMode="cover" /> : null}
          {busy ? (
            <View style={st.busy}>
              <ActivityIndicator color="#fff" size="large" />
              <Text style={st.busyText}>OpenAI is editing your photo…{'\n'}This can take up to a minute.</Text>
            </View>
          ) : null}
          {edit ? (
            <View style={st.badge}>
              <Text style={st.badgeText}>{showOriginal ? 'ORIGINAL' : EDIT_LABEL[edit.mode].toUpperCase()}</Text>
            </View>
          ) : null}
        </Pressable>
        {edit ? <Text style={st.hold}>Hold the photo to compare with the original</Text> : null}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 16 }}>
          {l.photos.map((p, i) => (
            <Pressable key={p + i} onPress={() => { tap(); setSel(i); }} style={[st.thumb, sel === i && st.thumbOn]}>
              <Image source={imageSource(l.edits?.[p]?.uri ?? p)!} style={{ width: '100%', height: '100%' }} />
              {l.edits?.[p] ? (
                <View style={st.dot}>
                  <Icon name="sparkles" color="#fff" size={9} />
                </View>
              ) : null}
            </Pressable>
          ))}
        </ScrollView>

        <View style={{ paddingHorizontal: 16, gap: 14 }}>
          <View style={st.tools}>
            {TOOLS.map((t) => (
              <Pressable key={t.mode} onPress={() => { tap(); setMode(t.mode); }} style={[st.tool, mode === t.mode && st.toolOn]} accessibilityRole="button" accessibilityState={{ selected: mode === t.mode }}>
                <Text style={[st.toolName, mode === t.mode && { color: C.ink }]}>{t.name}</Text>
                <Text style={[st.toolBlurb, mode === t.mode && { color: C.ink2 }]}>{t.blurb}</Text>
              </Pressable>
            ))}
          </View>
          {mode === 'stage' ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {STAGE_STYLES.map((x) => (
                <Chip key={x} dark label={x} selected={style === x} onPress={() => setStyle(x)} />
              ))}
            </View>
          ) : null}
          <View style={st.note}>
            <Icon name="exclamationmark.triangle.fill" color={C.gold} size={14} />
            <Text style={st.noteText}>AI edits are labelled on every post (“{EDIT_LABEL[mode]}”), and the original is kept. California AB 723 and most MLSs require this disclosure. Edits never change walls, windows, views or condition.</Text>
          </View>
          {edit ? <Button kind="dark" small title="Remove AI version" icon="trash" onPress={discard} /> : null}
        </View>
      </ScrollView>

      <View style={[st.bar, { paddingBottom: insets.bottom + 10 }]}>
        <Button kind="light" title={busy ? 'Working…' : edit ? 'Try again' : `Run ${TOOLS.find((t) => t.mode === mode)!.name}`} icon="sparkles" onPress={run} loading={busy} disabled={busy} />
        {stagedCount > 0 ? <Button kind="dark" title={`Make “Empty vs Staged” carousel (${stagedCount})`} onPress={makeCompare} /> : null}
      </View>
      {modal}
    </View>
  );
}

const st = StyleSheet.create({
  busy: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', gap: 12 },
  busyText: { color: '#fff', textAlign: 'center', fontWeight: '600', lineHeight: 20 },
  badge: { position: 'absolute', left: 12, top: 12, backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  badgeText: { color: '#fff', fontWeight: '800', fontSize: 11, letterSpacing: 0.6 },
  hold: { color: '#8C9199', fontSize: 12, textAlign: 'center', marginTop: 8 },
  thumb: { width: 64, height: 80, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  thumbOn: { borderColor: '#fff' },
  dot: { position: 'absolute', right: 4, top: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tool: { width: '48%', flexGrow: 1, backgroundColor: C.editor2, borderRadius: 14, padding: 12, gap: 2 },
  toolOn: { backgroundColor: '#fff' },
  toolName: { color: '#fff', fontWeight: '700', fontSize: 15 },
  toolBlurb: { color: '#8C9199', fontSize: 12 },
  note: { flexDirection: 'row', gap: 10, backgroundColor: C.editor2, borderRadius: 12, padding: 12, alignItems: 'flex-start' },
  noteText: { color: '#C9CDD3', fontSize: 12.5, lineHeight: 18, flex: 1 },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 8, paddingHorizontal: 16, paddingTop: 10, backgroundColor: C.editor, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#2A2D32' },
});
