import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { ReelPlayer, ReelPlayerHandle } from '@/components/ReelPlayer';
import { C, SERIF } from '@/components/theme';
import { Button, Chip, Icon, tap } from '@/components/ui';
import { apiEnabled, useAuth } from '@/lib/api';
import { checkFairHousing } from '@/lib/fairHousing';
import { imageSource, persistPhoto } from '@/lib/files';
import { copyCaption } from '@/lib/render';
import { buildSpec, previewHtml, RenderJob, renderReel, saveReelToPhotos, shareReel } from '@/lib/reelSpec';
import { LookId, Motion, Reel, reelLength, reelTemplateById, ReelScene, SCENE_KINDS, SceneKind, Transition } from '@/lib/reels';
import { uid } from '@/lib/format';
import { useStore } from '@/lib/store';

const LOOK_NAMES: Record<LookId, string> = { editorial: 'Editorial', luxury: 'Luxury', bold: 'Bold' };
const MOTIONS: [Motion, string][] = [['in', 'Push in'], ['out', 'Pull out'], ['left', 'Pan left'], ['right', 'Pan right'], ['up', 'Tilt'], ['none', 'Still']];
const TRANSITIONS: [Transition, string][] = [['fade', 'Fade'], ['slide', 'Slide'], ['up', 'Rise'], ['zoom', 'Zoom'], ['wipe', 'Wipe'], ['cut', 'Cut']];
const HAS_PHOTO: SceneKind[] = ['cover', 'photo', 'specs', 'text', 'list', 'stamp', 'reveal', 'compare', 'quote', 'agent', 'cta'];
const HAS_ITEMS: SceneKind[] = ['specs', 'list', 'stats', 'agent'];

export default function ReelEditor() {
  'use no memo';
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, saveReel, deleteReel } = useStore();
  const { user } = useAuth();
  const saved = data.reels?.find((r) => r.id === id);
  const [reel, setReel] = useState<Reel | undefined>(saved);
  const [sel, setSel] = useState(0);
  const [html, setHtml] = useState<string | null>(null);
  const [time, setTime] = useState({ t: 0, total: 1, playing: true });
  const [job, setJob] = useState<RenderJob | null>(null);
  const [busy, setBusy] = useState(false);
  const player = useRef<ReelPlayerHandle>(null);
  const { width, height } = useWindowDimensions();
  const wide = width >= 900;
  const listing = data.listings.find((l) => l.id === reel?.listingId) ?? data.listings[0];
  const photos = useMemo(() => {
    const ps = listing?.photos ?? [];
    const edits = ps.map((p) => listing?.edits?.[p]?.uri).filter(Boolean) as string[];
    return [...ps, ...edits];
  }, [listing]);

  // First load: build the whole document once; later edits hot-swap the spec.
  const first = useRef(true);
  useEffect(() => {
    if (!reel) return;
    let live = true;
    const t = setTimeout(async () => {
      const spec = await buildSpec(reel, data.brand, { width: 720 });
      if (!live) return;
      if (first.current) {
        first.current = false;
        setHtml(previewHtml(spec));
      } else {
        player.current?.load(spec, sceneStart(reel, sel) + 0.9);
      }
    }, first.current ? 0 : 300);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reel, data.brand]);

  if (!reel) return <View style={st.center}><Text>This reel was deleted.</Text></View>;

  const update = (patch: Partial<Reel>) => {
    const next = { ...reel, ...patch, updatedAt: new Date().toISOString() };
    setReel(next);
    saveReel(next);
    setJob(null);
  };
  const scene = reel.scenes[Math.min(sel, reel.scenes.length - 1)];
  const setScene = (patch: Partial<ReelScene>) => update({ scenes: reel.scenes.map((s, i) => (i === sel ? { ...s, ...patch } : s)) });
  const select = (i: number) => {
    tap();
    setSel(i);
    player.current?.seek(sceneStart(reel, i) + 0.9);
    player.current?.pause();
  };
  const move = (dir: -1 | 1) => {
    const j = sel + dir;
    if (j < 0 || j >= reel.scenes.length) return;
    const s = [...reel.scenes];
    [s[sel], s[j]] = [s[j], s[sel]];
    update({ scenes: s });
    setSel(j);
  };
  const addScene = (kind: SceneKind) => {
    const base: ReelScene = { id: uid(), kind, dur: kind === 'list' || kind === 'stats' ? 4.5 : 2.6, transition: 'fade', photo: HAS_PHOTO.includes(kind) && kind !== 'cta' && kind !== 'agent' ? photos[reel.scenes.length % Math.max(1, photos.length)] : undefined };
    const fill: Partial<ReelScene> = {
      cover: { title: 'Your headline', kicker: 'Just listed' }, photo: { label: 'Room name' }, specs: { title: '$000,000', items: ['3 beds', '2 baths'] },
      text: { title: 'Your *headline*', sub: 'One more line' }, list: { title: 'Three things', items: ['First', 'Second', 'Third'] }, stamp: { title: 'Sold' },
      reveal: { title: 'Your guess?', sub: '$000,000' }, compare: { kicker: 'Before', sub: 'After' }, quote: { title: 'Paste a real client review', sub: 'Client name' },
      stats: { title: 'This month', items: ['Median price|$000,000', 'Days on market|00'] }, agent: { kicker: 'Meet your agent', title: data.brand.name, items: [data.brand.brokerage] }, cta: { title: 'Want a private tour?', sub: 'DM me “TOUR”.' },
    }[kind] ?? {};
    const s = [...reel.scenes];
    s.splice(sel + 1, 0, { ...base, ...fill });
    update({ scenes: s });
    setSel(sel + 1);
  };
  const removeScene = () => {
    if (reel.scenes.length <= 1) return;
    update({ scenes: reel.scenes.filter((_, i) => i !== sel) });
    setSel(Math.max(0, sel - 1));
  };

  const pickPhoto = async (key: 'photo' | 'photo2') => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    if (r.canceled || !r.assets[0]) return;
    const uri = await persistPhoto(r.assets[0].uri);
    setScene({ [key]: uri, edited: key === 'photo' ? undefined : scene.edited });
  };
  const pickMusic = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ['audio/*'], copyToCacheDirectory: true });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    if ((a.size ?? 0) > 15_000_000) return Alert.alert('Too big', 'Use a music file under 15 MB.');
    update({ music: { uri: a.uri, name: a.name } });
  };

  const make = async () => {
    if (!apiEnabled || !user) {
      Alert.alert('Sign in to make videos', 'Videos are rendered on Curbside’s servers. Create a free account to export MP4s.', [{ text: 'Not now' }, { text: 'Sign in', onPress: () => router.push('/account') }]);
      return;
    }
    const tpl = reelTemplateById(reel.templateId);
    const placeholder = reel.scenes.some((s) => /\$0{3}|0{3},0{3}|\|0+$|Paste a real|^Client (first )?name$/m.test([s.title, s.sub, ...(s.items ?? [])].filter(Boolean).join('\n')));
    if (placeholder && !(await confirmAsync('Placeholders left', tpl?.checkFacts ?? 'Some scenes still show placeholder text (like $000,000). Replace them with real facts before posting.', 'Render anyway'))) return;
    setBusy(true);
    try {
      setJob(await renderReel(reel, data.brand, setJob));
    } catch (e: any) {
      Alert.alert('Couldn’t make the video', e.message);
      setJob(null);
    } finally {
      setBusy(false);
    }
  };

  const flags = checkFairHousing([reel.caption, ...reel.scenes.flatMap((s) => [s.title, s.sub, s.kicker, ...(s.items ?? [])])].filter(Boolean).join('\n'));
  const playerH = wide ? Math.min(680, height - 140) : Math.min(height * 0.48, 520);
  const playerW = (playerH * 9) / 16;

  const preview = (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <View style={[st.phone, { width: playerW, height: playerH }]}>
        {html ? (
          <ReelPlayer ref={player} html={html} style={{ width: playerW, height: playerH }} onMessage={(m) => { if (m.type === 'time' || m.type === 'state') setTime((p) => ({ t: m.t ?? p.t, total: m.total ?? p.total, playing: m.playing ?? p.playing })); }} />
        ) : (
          <ActivityIndicator color="#fff" style={{ flex: 1 }} />
        )}
      </View>
      <View style={[st.transport, { width: playerW + 40 }]}>
        <Pressable onPress={() => (time.playing ? player.current?.pause() : player.current?.play())} hitSlop={10} accessibilityRole="button" accessibilityLabel={time.playing ? 'Pause' : 'Play'} style={st.playBtn}>
          <Icon name={time.playing ? 'pause.fill' : 'play.fill'} color="#fff" size={14} />
        </Pressable>
        <Scrubber t={time.t} total={time.total} reel={reel} onSeek={(t) => player.current?.seek(t)} />
        <Text style={st.time}>{time.t.toFixed(1)}s</Text>
      </View>
    </View>
  );

  const panel = (
    <View style={{ gap: 16 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        {reel.scenes.map((s, i) => {
          const src = imageSource(s.photo);
          return (
            <Pressable key={s.id} onPress={() => select(i)} style={[st.sceneChip, i === sel && st.sceneOn]} accessibilityRole="button" accessibilityLabel={`Scene ${i + 1}: ${kindLabel(s.kind)}`}>
              {src ? <Image source={src} style={st.sceneThumb} /> : <View style={[st.sceneThumb, { backgroundColor: C.fill }]} />}
              <Text style={st.sceneNum}>{i + 1} · {kindLabel(s.kind)}</Text>
              <Text style={st.sceneDur}>{s.dur.toFixed(1)}s</Text>
            </Pressable>
          );
        })}
        <AddScene onPick={addScene} />
      </ScrollView>

      <View style={st.card}>
        <View style={st.cardHead}>
          <Text style={st.cardTitle}>Scene {sel + 1} · {kindLabel(scene.kind)}</Text>
          <Pressable onPress={() => move(-1)} hitSlop={8} accessibilityLabel="Move scene earlier"><Icon name="chevron.left" color={C.ink2} size={15} /></Pressable>
          <Pressable onPress={() => move(1)} hitSlop={8} accessibilityLabel="Move scene later"><Icon name="chevron.right" color={C.ink2} size={15} /></Pressable>
          <Pressable onPress={removeScene} hitSlop={8} accessibilityLabel="Delete scene"><Icon name="trash" color={C.danger} size={15} /></Pressable>
        </View>

        {HAS_PHOTO.includes(scene.kind) ? (
          <PhotoRow label={scene.kind === 'compare' ? 'Before' : 'Photo'} value={scene.photo} photos={photos} onPick={(p) => setScene({ photo: p, edited: p && listing ? editedLabel(listing, p) : undefined })} onLibrary={() => pickPhoto('photo')} allowNone={scene.kind !== 'compare' && scene.kind !== 'photo' && scene.kind !== 'cover'} />
        ) : null}
        {scene.kind === 'compare' ? <PhotoRow label="After" value={scene.photo2} photos={photos} onPick={(p) => setScene({ photo2: p, sub: p && listing && editedLabel(listing, p) ? 'Virtually staged' : scene.sub })} onLibrary={() => pickPhoto('photo2')} /> : null}
        {scene.edited ? <Text style={st.hint}>“{scene.edited}” stays on this photo because it was changed with AI.</Text> : null}

        {scene.kind !== 'compare' ? <Line label={scene.kind === 'specs' ? 'Price' : scene.kind === 'quote' ? 'Review (real words only)' : 'Headline'} value={scene.title} onChange={(title) => setScene({ title })} hint={['cover', 'text', 'list', 'quote', 'cta', 'agent'].includes(scene.kind) ? 'Wrap a word in *stars* to make it italic.' : undefined} /> : null}
        {['cover', 'specs', 'text', 'list', 'stamp', 'reveal', 'compare', 'stats', 'agent'].includes(scene.kind) ? <Line label={scene.kind === 'compare' ? 'Before label' : 'Small line above'} value={scene.kicker} onChange={(kicker) => setScene({ kicker })} /> : null}
        {['cover', 'text', 'stamp', 'reveal', 'compare', 'quote', 'cta', 'photo'].includes(scene.kind) ? (
          <Line label={scene.kind === 'reveal' ? 'Revealed price' : scene.kind === 'compare' ? 'After label' : scene.kind === 'quote' ? 'Client name' : 'Line below'} value={scene.sub} onChange={(sub) => setScene({ sub })} />
        ) : null}
        {scene.kind === 'photo' ? <Line label="Label" value={scene.label} onChange={(label) => setScene({ label })} /> : null}
        {HAS_ITEMS.includes(scene.kind) ? (
          <Items items={scene.items ?? []} onChange={(items) => setScene({ items })} hint={scene.kind === 'stats' ? 'Write each as Label|Number, e.g. Days on market|21. Use your real MLS numbers.' : undefined} />
        ) : null}

        <View style={st.durRow}>
          <Text style={st.label}>Length</Text>
          <Pressable onPress={() => setScene({ dur: Math.max(0.8, Math.round((scene.dur - 0.4) * 10) / 10) })} style={st.step} accessibilityLabel="Shorter"><Text style={st.stepText}>−</Text></Pressable>
          <Text style={st.durVal}>{scene.dur.toFixed(1)}s</Text>
          <Pressable onPress={() => setScene({ dur: Math.min(10, Math.round((scene.dur + 0.4) * 10) / 10) })} style={st.step} accessibilityLabel="Longer"><Text style={st.stepText}>+</Text></Pressable>
        </View>
        {scene.photo && scene.kind !== 'compare' ? <ChipRow label="Camera" options={MOTIONS} value={scene.motion ?? 'in'} onChange={(motion) => setScene({ motion })} /> : null}
        {sel > 0 ? <ChipRow label="Transition in" options={TRANSITIONS} value={scene.transition ?? 'fade'} onChange={(transition) => setScene({ transition })} /> : null}
      </View>

      <View style={st.card}>
        <Text style={st.cardTitle}>Look</Text>
        <View style={st.chips}>{(Object.keys(LOOK_NAMES) as LookId[]).map((l) => <Chip key={l} label={LOOK_NAMES[l]} selected={reel.look === l} onPress={() => update({ look: l })} />)}</View>
        <View style={st.chips}>
          {[undefined, data.brand.color, '#8C6A4F', '#C8A96A', '#E4572E', '#2F5D8A', '#3E6B48'].filter((c, i, a) => a.indexOf(c) === i).map((c) => (
            <Pressable key={c ?? 'default'} onPress={() => update({ accent: c })} style={[st.swatch, { backgroundColor: c ?? C.fill }, reel.accent === c && st.swatchOn]} accessibilityLabel={c ? `Accent ${c}` : 'Look default accent'}>
              {!c ? <Text style={{ fontSize: 10, color: C.ink2 }}>Auto</Text> : null}
            </Pressable>
          ))}
        </View>
        <View style={st.musicRow}>
          <Icon name="music.note" color={C.ink} size={16} />
          <Text style={{ flex: 1, color: C.ink, fontSize: 15 }} numberOfLines={1}>{reel.music ? reel.music.name : 'No music'}</Text>
          {reel.music ? <Button small kind="ghost" title="Remove" onPress={() => update({ music: undefined })} /> : null}
          <Button small kind="secondary" title={reel.music ? 'Change' : 'Add music'} onPress={pickMusic} />
        </View>
        <Text style={st.hint}>Use a track you have the rights to. For trending sounds, post without music and add the sound in Instagram.</Text>
      </View>

      <View style={st.card}>
        <Text style={st.cardTitle}>Caption</Text>
        <TextInput value={reel.caption} onChangeText={(caption) => update({ caption })} multiline style={[st.input, { minHeight: 110 }]} accessibilityLabel="Caption" />
        {flags.length ? <Text style={st.warn}>Fair housing: “{flags[0].phrase}”. {flags[0].why} Try “{flags[0].tryInstead}”.</Text> : null}
        <Button small kind="ghost" icon="doc.on.doc" title="Copy caption" onPress={() => copyCaption(reel.caption)} />
      </View>

      <Button small kind="danger" icon="trash" title="Delete reel" onPress={() => confirmAsync('Delete this reel?', 'This can’t be undone.', 'Delete').then((ok) => { if (ok) { deleteReel(reel.id); router.back(); } })} />
    </View>
  );

  const exportBar = (
    <View style={st.exportBar}>
      {job?.status === 'done' && job.url ? (
        <>
          <Button small kind="secondary" icon="square.and.arrow.down" title="Save" style={{ flex: 1 }} onPress={() => saveReelToPhotos(job.url!, reel.name).then((ok) => ok && Platform.OS !== 'web' && Alert.alert('Saved to Photos', 'Caption copied too.')).then(() => copyCaption(reel.caption))} />
          <Button small kind="secondary" icon="square.and.arrow.up" title="Share" style={{ flex: 1 }} onPress={() => shareReel(job.url!, reel.name)} />
          <Button small icon="paperplane.fill" title="Post" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/publish', params: { reel: reel.id, video: job.url! } })} />
        </>
      ) : busy || job ? (
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={st.renderText}>{job?.status === 'queued' ? `In line${job.position ? ` (#${job.position})` : ''}…` : `Making your video… ${job?.pct ?? 0}%`}</Text>
          <View style={st.track}><View style={[st.fill, { width: `${Math.max(4, job?.pct ?? 0)}%` }]} /></View>
        </View>
      ) : (
        <Button icon="film" title={`Make video · ${reelLength(reel).toFixed(0)}s`} style={{ flex: 1 }} onPress={make} />
      )}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen options={{ title: reel.name }} />
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row' }}>
          <View style={st.stage}>{preview}</View>
          <View style={{ width: 440, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: C.line }}>
            <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">{panel}</ScrollView>
            {exportBar}
          </View>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
            <View style={st.stageSmall}>{preview}</View>
            {panel}
          </ScrollView>
          {exportBar}
        </>
      )}
    </KeyboardAvoidingView>
  );
}

const kindLabel = (k: SceneKind) => SCENE_KINDS.find((x) => x.kind === k)?.label ?? k;
const sceneStart = (r: Reel, i: number) => r.scenes.slice(0, i).reduce((a, s) => a + s.dur, 0);
const editedLabel = (l: { edits?: Record<string, { uri: string; mode: string }> }, uri: string) => {
  const e = Object.values(l.edits ?? {}).find((x) => x.uri === uri);
  return e ? (e.mode === 'stage' ? 'Virtually staged' : 'AI-edited') : undefined;
};
const confirmAsync = (title: string, msg: string, ok: string) =>
  new Promise<boolean>((resolve) => {
    if (Platform.OS === 'web') return resolve(window.confirm(`${title}\n\n${msg}`));
    Alert.alert(title, msg, [{ text: 'Cancel', style: 'cancel', onPress: () => resolve(false) }, { text: ok, onPress: () => resolve(true) }]);
  });

function Scrubber({ t, total, reel, onSeek }: { t: number; total: number; reel: Reel; onSeek: (t: number) => void }) {
  const [w, setW] = useState(1);
  const starts = reel.scenes.map((_, i) => sceneStart(reel, i));
  return (
    <Pressable style={st.scrub} onLayout={(e) => setW(e.nativeEvent.layout.width)} onPress={(e) => onSeek((e.nativeEvent.locationX / w) * total)} accessibilityRole="adjustable" accessibilityLabel="Timeline">
      {reel.scenes.map((s, i) => <View key={s.id} style={[st.tick, { left: `${(starts[i] / total) * 100}%` }]} />)}
      <View style={[st.scrubFill, { width: `${Math.min(100, (t / total) * 100)}%` }]} />
    </Pressable>
  );
}

function PhotoRow({ label, value, photos, onPick, onLibrary, allowNone }: { label: string; value?: string; photos: string[]; onPick: (p?: string) => void; onLibrary: () => void; allowNone?: boolean }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Pressable onPress={onLibrary} style={[st.ph, st.phAdd]} accessibilityLabel="Choose from library"><Icon name="photo.on.rectangle" color={C.ink2} size={18} /></Pressable>
        {allowNone ? <Pressable onPress={() => onPick(undefined)} style={[st.ph, st.phAdd, !value && st.phOn]} accessibilityLabel="No photo"><Text style={{ fontSize: 11, color: C.ink2 }}>None</Text></Pressable> : null}
        {[...new Set([...(value && !photos.includes(value) ? [value] : []), ...photos])].map((p) => {
          const src = imageSource(p);
          return (
            <Pressable key={p} onPress={() => onPick(p)} style={[st.ph, value === p && st.phOn]} accessibilityRole="button" accessibilityState={{ selected: value === p }}>
              {src ? <Image source={src} style={{ width: '100%', height: '100%', borderRadius: 8 }} /> : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function Line({ label, value, onChange, hint }: { label: string; value?: string; onChange: (v: string) => void; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.label}>{label}</Text>
      <TextInput value={value ?? ''} onChangeText={onChange} style={st.input} accessibilityLabel={label} />
      {hint ? <Text style={st.hint}>{hint}</Text> : null}
    </View>
  );
}

function Items({ items, onChange, hint }: { items: string[]; onChange: (v: string[]) => void; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.label}>Points</Text>
      {items.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput value={t} onChangeText={(v) => onChange(items.map((x, j) => (j === i ? v : x)))} style={[st.input, { flex: 1 }]} accessibilityLabel={`Point ${i + 1}`} />
          <Pressable onPress={() => onChange(items.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel="Remove point"><Icon name="xmark" color={C.ink3} size={14} /></Pressable>
        </View>
      ))}
      {items.length < 6 ? <Button small kind="ghost" icon="plus" title="Add point" onPress={() => onChange([...items, ''])} /> : null}
      {hint ? <Text style={st.hint}>{hint}</Text> : null}
    </View>
  );
}

function ChipRow<T extends string>({ label, options, value, onChange }: { label: string; options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.label}>{label}</Text>
      <View style={st.chips}>{options.map(([k, l]) => <Chip key={k} label={l} selected={value === k} onPress={() => onChange(k)} />)}</View>
    </View>
  );
}

function AddScene({ onPick }: { onPick: (k: SceneKind) => void }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} style={[st.sceneChip, st.addChip]} accessibilityRole="button" accessibilityLabel="Add scene">
        <Icon name="plus" color={C.ink} size={18} />
        <Text style={st.sceneNum}>Add scene</Text>
      </Pressable>
    );
  }
  return (
    <View style={st.addMenu}>
      {SCENE_KINDS.map((k) => (
        <Pressable key={k.kind} onPress={() => { setOpen(false); onPick(k.kind); }} style={st.addItem} accessibilityRole="button" accessibilityLabel={`Add ${k.label}`}>
          <Text style={st.addLabel}>{k.label}</Text>
          <Text style={st.addHint}>{k.hint}</Text>
        </Pressable>
      ))}
      <Pressable onPress={() => setOpen(false)} style={st.addItem}><Text style={[st.addLabel, { color: C.ink3 }]}>Cancel</Text></Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#1B1B1D' },
  stageSmall: { backgroundColor: '#1B1B1D', borderRadius: 20, paddingVertical: 16 },
  phone: { borderRadius: 22, overflow: 'hidden', backgroundColor: '#000' },
  transport: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  playBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,.16)', alignItems: 'center', justifyContent: 'center' },
  time: { color: '#C9CCD1', fontSize: 12, width: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  scrub: { flex: 1, height: 22, justifyContent: 'center' },
  scrubFill: { position: 'absolute', left: 0, height: 4, borderRadius: 2, backgroundColor: '#fff' },
  tick: { position: 'absolute', width: 2, height: 10, top: 6, backgroundColor: 'rgba(255,255,255,.35)' },
  sceneChip: { width: 92, borderRadius: 12, padding: 5, gap: 4, backgroundColor: C.card, borderWidth: 2, borderColor: 'transparent' },
  sceneOn: { borderColor: C.ink },
  sceneThumb: { width: '100%', height: 64, borderRadius: 8 },
  sceneNum: { fontSize: 11, fontWeight: '700', color: C.ink },
  sceneDur: { fontSize: 11, color: C.ink3 },
  addChip: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', borderColor: C.line, minHeight: 104 },
  addMenu: { width: 230, backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  addItem: { paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  addLabel: { fontSize: 14, fontWeight: '600', color: C.ink },
  addHint: { fontSize: 12, color: C.ink3 },
  card: { backgroundColor: C.card, borderRadius: 18, padding: 14, gap: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  cardTitle: { flex: 1, fontFamily: SERIF, fontSize: 20, color: C.ink },
  label: { fontSize: 13, fontWeight: '600', color: C.ink2 },
  hint: { fontSize: 12, color: C.ink3, lineHeight: 17 },
  warn: { fontSize: 13, color: C.warn, backgroundColor: C.warnBg, padding: 10, borderRadius: 10 },
  input: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: C.ink },
  durRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  step: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 20, color: C.ink, lineHeight: 22 },
  durVal: { fontSize: 15, fontWeight: '600', color: C.ink, minWidth: 44, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  swatch: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  swatchOn: { borderColor: C.ink },
  musicRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ph: { width: 58, height: 76, borderRadius: 10, borderWidth: 2, borderColor: 'transparent' },
  phAdd: { backgroundColor: C.fill, alignItems: 'center', justifyContent: 'center' },
  phOn: { borderColor: C.ink },
  exportBar: { flexDirection: 'row', gap: 8, padding: 14, paddingBottom: Platform.OS === 'ios' ? 28 : 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, backgroundColor: C.card },
  renderText: { fontSize: 14, fontWeight: '600', color: C.ink },
  track: { height: 6, borderRadius: 3, backgroundColor: C.fill, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: C.accent },
});
