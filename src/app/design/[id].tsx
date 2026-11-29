/* eslint-disable react-hooks/refs -- gesture state must live in refs read by PanResponder callbacks */
import { Canvas } from '@shopify/react-native-skia';
import * as ImagePicker from 'expo-image-picker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DesignFonts, DesignScene, layerHeight } from '@/components/DesignScene';
import { C, SERIF } from '@/components/theme';
import { Button, Chip, Icon, tap } from '@/components/ui';
import { color, Design, FONT_NAMES, FontKey, instantiate, Layer, ratio } from '@/lib/design';
import { imageSource, persistPhoto } from '@/lib/files';
import { uid } from '@/lib/format';
import { templateById } from '@/lib/templates';
import { apiEnabled } from '@/lib/api';
import { setPublishDraft, toDataUrl } from '@/lib/social';
import { copyCaption, designSrcs, renderDesignPages, saveToPhotos, shareImage, useDesignFonts, useDesignImages } from '@/lib/render';
import { useStore } from '@/lib/store';

const SWATCHES = ['brand', 'ink', 'white', 'paper', 'cream', 'sand', 'blush', 'sage', 'gold', 'muted'];
const FONTS: FontKey[] = ['display', 'italic', 'serif', 'sans', 'bold', 'script'];
const SNAP = 0.012;

function withPage(d: Design, i: number, fn: (layers: Layer[]) => Layer[], bg?: string): Design {
  return { ...d, pages: d.pages.map((p, j) => (j === i ? { bg: bg ?? p.bg, layers: fn(p.layers) } : p)) };
}

function hitTest(d: Design, pi: number, W: number, f: DesignFonts | null, x: number, y: number): Layer | undefined {
  const ls = d.pages[pi].layers;
  for (let i = ls.length - 1; i >= 0; i--) {
    const l = ls[i];
    const h = layerHeight(l, W, f) / W;
    if (x >= l.x && x <= l.x + l.w && y >= l.y && y <= l.y + h) return l;
  }
}

export default function DesignEditor() {
  'use no memo';
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, saveDesign, deleteDesign, rememberCaption } = useStore();
  const brand = data.brand;
  const stored = data.designs?.find((d) => d.id === id);
  const insets = useSafeAreaInsets();
  const { width: SW, height: SH } = useWindowDimensions();
  const wide = SW >= 900;

  const [doc, setDoc] = useState<Design | undefined>(stored);
  const [past, setPast] = useState<Design[]>([]);
  const [future, setFuture] = useState<Design[]>([]);
  const [pageIdx, setPageIdx] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [panel, setPanel] = useState<null | 'bg' | 'photo' | 'caption'>(null);
  const [guides, setGuides] = useState<{ v: boolean; h: boolean }>({ v: false, h: false });
  const [busy, setBusy] = useState<false | 'save' | 'share' | 'post'>(false);
  const textRef = useRef<any>(null);

  const fonts = useDesignFonts();
  const images = useDesignImages(doc ? designSrcs(doc) : []);

  // Gesture state lives in a ref so PanResponder callbacks see fresh values.
  const g = useRef({ mode: 'none' as 'none' | 'move' | 'resize', id: '', start: null as Layer | null, moved: false, before: null as Design | null });
  const live = useRef({ doc, pageIdx, sel, dispW: 1, fonts });
  const commitRef = useRef<(next: Design, before: Design) => void>(() => {});
  useEffect(() => {
    live.current = { ...live.current, doc, pageIdx, sel, fonts };
  });
  const [responder] = useState(() =>
    PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (e) => {
      const { doc: d, pageIdx: pi, sel: s, dispW: W, fonts: f } = live.current;
      if (!d) return;
      const x = e.nativeEvent.locationX / W;
      const y = e.nativeEvent.locationY / W;
      const cur = d.pages[pi].layers.find((l) => l.id === s);
      if (cur) {
        const h = layerHeight(cur, W, f) / W;
        const hx = cur.x + cur.w, hy = cur.y + h;
        if (Math.abs(x - hx) < 0.06 && Math.abs(y - hy) < 0.06) {
          g.current = { mode: 'resize', id: cur.id, start: { ...cur }, moved: false, before: d };
          return;
        }
      }
      const target = hitTest(d, pi, W, f, x, y);
      if (target) {
        setSel(target.id);
        g.current = { mode: 'move', id: target.id, start: { ...target }, moved: false, before: d };
      } else {
        setSel(null);
        setPanel(null);
        g.current = { mode: 'none', id: '', start: null, moved: false, before: null };
      }
    },
    onPanResponderMove: (_, gs) => {
      const st = g.current;
      const { doc: d, pageIdx: pi, dispW: W, fonts: f } = live.current;
      if (!d || !st.start || st.mode === 'none') return;
      const dx = gs.dx / W, dy = gs.dy / W;
      if (Math.abs(gs.dx) + Math.abs(gs.dy) > 3) st.moved = true;
      if (!st.moved) return;
      const s0 = st.start;
      let patch: Partial<Layer>;
      if (st.mode === 'move') {
        let nx = s0.x + dx, ny = s0.y + dy;
        const h = layerHeight(s0, W, f) / W;
        const ar = ratio(d.format);
        const v = Math.abs(nx + s0.w / 2 - 0.5) < SNAP;
        const hz = Math.abs(ny + h / 2 - ar / 2) < SNAP;
        if (v) nx = 0.5 - s0.w / 2;
        if (hz) ny = ar / 2 - h / 2;
        setGuides({ v, h: hz });
        patch = { x: nx, y: ny };
      } else {
        const k = Math.max(0.15, (s0.w + dx) / s0.w);
        patch = s0.type === 'text' ? { w: Math.max(0.1, s0.w * k), size: (s0.size ?? 0.05) * k } : { w: Math.max(0.04, s0.w + dx), h: Math.max(0.04, s0.h + dy) };
      }
      setDoc(withPage(d, pi, (ls) => ls.map((l) => (l.id === st.id ? { ...l, ...patch } : l))));
    },
    onPanResponderRelease: () => {
      const st = g.current;
      setGuides({ v: false, h: false });
      const d = live.current.doc;
      if (st.moved && st.before && d) commitRef.current(d, st.before);
      g.current = { mode: 'none', id: '', start: null, moved: false, before: null };
    },
  }),
  );

  useEffect(() => {
    commitRef.current = (next, before) => {
      setPast((p) => [...p.slice(-49), before]);
      setFuture([]);
      setDoc(next);
      saveDesign(next);
    };
  });
  if (!doc) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  const page = doc.pages[Math.min(pageIdx, doc.pages.length - 1)];
  const aspect = ratio(doc.format);
  const maxW = wide ? Math.min(560, SW - 460) : SW - 32;
  const maxH = wide ? SH - 140 : SH * 0.5;
  const dispW = Math.min(maxW, maxH / aspect);
  const dispH = dispW * aspect;
  const selected = page.layers.find((l) => l.id === sel);

  // ---------- history ----------
  const commit = (next: Design, before: Design = doc) => {
    setPast((p) => [...p.slice(-49), before]);
    setFuture([]);
    setDoc(next);
    saveDesign(next);
  };
  const undo = () => {
    const prev = past[past.length - 1];
    if (!prev) return;
    setFuture((f) => [doc, ...f]);
    setPast((p) => p.slice(0, -1));
    setDoc(prev);
    saveDesign(prev);
  };
  const redo = () => {
    const nx = future[0];
    if (!nx) return;
    setPast((p) => [...p, doc]);
    setFuture((f) => f.slice(1));
    setDoc(nx);
    saveDesign(nx);
  };

  const updateLayer = (patch: Partial<Layer>, record = true) => {
    if (!selected) return;
    const next = withPage(doc, pageIdx, (ls) => ls.map((l) => (l.id === selected.id ? { ...l, ...patch } : l)));
    if (record) commit(next);
    else setDoc(next);
  };



  // ---------- actions ----------
  const addText = () => {
    const l: Layer = { id: uid(), type: 'text', text: 'Tap to edit', x: 0.15, y: aspect / 2 - 0.05, w: 0.7, h: 0, size: 0.07, font: 'display', color: page.bg === 'ink' || page.bg === 'brand' ? 'white' : 'ink', align: 'center' };
    commit(withPage(doc, pageIdx, (ls) => [...ls, l]));
    setSel(l.id);
    setTimeout(() => textRef.current?.focus(), 200);
  };
  const addShape = () => {
    const l: Layer = { id: uid(), type: 'shape', shape: 'rect', x: 0.2, y: aspect / 2 - 0.1, w: 0.6, h: 0.2, fill: 'brand', radius: 0.02 };
    commit(withPage(doc, pageIdx, (ls) => [...ls, l]));
    setSel(l.id);
  };
  const pickFromLibrary = async (): Promise<string | null> => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    return !r.canceled && r.assets[0] ? persistPhoto(r.assets[0].uri) : null;
  };
  const setPhoto = (src: string) => {
    setPanel(null);
    if (selected?.type === 'image') updateLayer({ src, placeholder: false });
    else {
      const l: Layer = { id: uid(), type: 'image', src, x: 0.15, y: aspect / 2 - 0.35, w: 0.7, h: 0.7, radius: 0.02 };
      commit(withPage(doc, pageIdx, (ls) => [...ls, l]));
      setSel(l.id);
    }
  };
  const reorder = (dir: 1 | -1) => {
    if (!selected) return;
    commit(withPage(doc, pageIdx, (ls) => {
      const i = ls.findIndex((l) => l.id === selected.id);
      const j = Math.max(0, Math.min(ls.length - 1, i + dir));
      const c = [...ls];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
    }));
  };
  const duplicate = () => {
    if (!selected) return;
    const l = { ...selected, id: uid(), x: selected.x + 0.03, y: selected.y + 0.03 };
    commit(withPage(doc, pageIdx, (ls) => [...ls, l]));
    setSel(l.id);
  };
  const remove = () => {
    if (!selected) return;
    commit(withPage(doc, pageIdx, (ls) => ls.filter((l) => l.id !== selected.id)));
    setSel(null);
  };
  const addPage = () => {
    const copy = { bg: page.bg, layers: page.layers.map((l) => ({ ...l, id: uid() })) };
    commit({ ...doc, pages: [...doc.pages.slice(0, pageIdx + 1), copy, ...doc.pages.slice(pageIdx + 1)] });
    setPageIdx(pageIdx + 1);
    setSel(null);
  };
  const deletePage = () => {
    if (doc.pages.length < 2) return;
    commit({ ...doc, pages: doc.pages.filter((_, j) => j !== pageIdx) });
    setPageIdx(Math.max(0, pageIdx - 1));
    setSel(null);
  };

  const exportAll = async (mode: 'save' | 'share' | 'post') => {
    if (!fonts) return;
    tap();
    setBusy(mode);
    try {
      const uris = await renderDesignPages(doc, brand, fonts, images);
      if (mode === 'post') {
        const edited = new Set(data.listings.flatMap((l) => Object.values(l.edits ?? {}).map((e) => e.uri)));
        const usesAi = doc.pages.some((p) => p.layers.some((l) => l.type === 'image' && l.src && edited.has(l.src)));
        setPublishDraft({ images: await Promise.all(uris.map(toDataUrl)), caption: doc.caption, aiGenerated: usesAi, source: `design:${doc.id}` });
        router.push('/publish');
        return;
      }
      await copyCaption(doc.caption);
      const tpl = templateById(doc.templateId);
      const listing = data.listings.find((l) => l.id === doc.listingId);
      if (!tpl || instantiate(tpl, brand, listing).caption.trim() !== doc.caption.trim()) rememberCaption(doc.caption);
      if (mode === 'share' && uris.length === 1) await shareImage(uris[0]);
      else if (!(await saveToPhotos(uris))) {
        Alert.alert('Photos access needed', 'Allow Curbside to add photos in Settings.');
        return;
      }
      Alert.alert(uris.length > 1 ? `${uris.length} slides saved` : 'Ready to post', 'Your caption is copied. Open Instagram, pick the image' + (uris.length > 1 ? 's in order' : '') + ', and paste.');
    } catch (e: any) {
      Alert.alert('Couldn’t export', e?.message ?? 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const allPhotos = [...new Set([...(data.listings.flatMap((l) => [...l.photos, ...Object.values(l.edits ?? {}).map((e) => e.uri)])), 'sample:1', 'sample:2', 'sample:3', 'sample:4', 'sample:5'])];

  // ---------- selection overlay ----------
  const selBox = selected && fonts ? { x: selected.x * dispW, y: selected.y * dispW, w: selected.w * dispW, h: layerHeight(selected, dispW, fonts) } : null;

  const canvas = (
    <View style={{ width: dispW, height: dispH }}>
      {fonts ? (
        <Canvas style={{ width: dispW, height: dispH }}>
          <DesignScene page={page} width={dispW} height={dispH} brand={brand} fonts={fonts} images={images} />
        </Canvas>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator />
        </View>
      )}
      <View style={StyleSheet.absoluteFill} onLayout={(e) => (live.current.dispW = e.nativeEvent.layout.width)} {...responder.panHandlers}>
        {guides.v ? <View pointerEvents="none" style={[st.guide, { left: dispW / 2, top: 0, bottom: 0, width: 1 }]} /> : null}
        {guides.h ? <View pointerEvents="none" style={[st.guide, { top: dispH / 2, left: 0, right: 0, height: 1 }]} /> : null}
        {selBox ? (
          <View pointerEvents="none" style={[st.sel, { left: selBox.x - 3, top: selBox.y - 3, width: selBox.w + 6, height: selBox.h + 6 }]}>
            <View style={st.handle} />
          </View>
        ) : null}
        {page.layers
          .filter((l) => l.type === 'image' && l.placeholder && l.id !== sel)
          .map((l) => (
            <View key={l.id} pointerEvents="none" style={[st.ph, { left: l.x * dispW + 8, top: l.y * dispW + 8 }]}>
              <Text style={st.phText}>Tap to replace</Text>
            </View>
          ))}
      </View>
    </View>
  );

  const swatch = (value: string | undefined, onPick: (c: string) => void) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 2 }}>
      {SWATCHES.map((c) => (
        <Pressable key={c} onPress={() => { tap(); onPick(c); }} style={[st.swatch, { backgroundColor: color(c, brand) }, value === c && st.swatchOn]} accessibilityLabel={`Color ${c}`} />
      ))}
    </ScrollView>
  );

  const layerActions = (
    <View style={st.row}>
      <Chip label="Forward" onPress={() => reorder(1)} />
      <Chip label="Back" onPress={() => reorder(-1)} />
      <Chip label="Duplicate" onPress={duplicate} />
      <Chip label="Delete" onPress={remove} />
    </View>
  );

  const tools = (
    <View style={{ gap: 12 }}>
      {!selected && !panel ? (
        <View style={st.toolGrid}>
          {[
            ['textformat', 'Text', addText],
            ['photo.on.rectangle', 'Photo', () => setPanel('photo')],
            ['square.grid.2x2', 'Shape', addShape],
            ['circle', 'Background', () => setPanel('bg')],
            ['doc.on.doc', 'Caption', () => setPanel('caption')],
          ].map(([icon, label, fn]) => (
            <Pressable key={label as string} onPress={() => { tap(); (fn as () => void)(); }} style={st.tool} accessibilityRole="button">
              <Icon name={icon as any} color={C.ink} size={20} />
              <Text style={st.toolText}>{label as string}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {panel === 'bg' && !selected ? (
        <View style={{ gap: 8 }}>
          <Text style={st.label}>Background</Text>
          {swatch(page.bg, (c) => commit(withPage(doc, pageIdx, (ls) => ls, c)))}
          <Button small kind="secondary" title="Done" onPress={() => setPanel(null)} />
        </View>
      ) : null}

      {panel === 'caption' && !selected ? (
        <View style={{ gap: 8 }}>
          <Text style={st.label}>Caption (copied when you export)</Text>
          <TextInput value={doc.caption} onChangeText={(caption) => setDoc({ ...doc, caption })} onEndEditing={() => saveDesign(doc)} onBlur={() => saveDesign(doc)} multiline style={[st.input, { minHeight: 120 }]} />
          <Button small kind="secondary" title="Done" onPress={() => { saveDesign(doc); setPanel(null); }} />
        </View>
      ) : null}

      {panel === 'photo' ? (
        <View style={{ gap: 8 }}>
          <Text style={st.label}>{selected?.type === 'image' ? 'Replace photo' : 'Add a photo'}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Pressable onPress={async () => { const u = await pickFromLibrary(); if (u) setPhoto(u); }} style={[st.pthumb, st.pnew]}>
              <Icon name="plus" color={C.ink2} size={20} />
              <Text style={{ fontSize: 11, color: C.ink2, fontWeight: '600' }}>Library</Text>
            </Pressable>
            {brand.headshot ? (
              <Pressable onPress={() => setPhoto(brand.headshot!)} style={st.pthumb}>
                <Image source={imageSource(brand.headshot)!} style={{ width: '100%', height: '100%' }} />
              </Pressable>
            ) : null}
            {allPhotos.map((p) => (
              <Pressable key={p} onPress={() => setPhoto(p)} style={st.pthumb}>
                <Image source={imageSource(p)!} style={{ width: '100%', height: '100%' }} />
              </Pressable>
            ))}
          </ScrollView>
          <Button small kind="secondary" title="Cancel" onPress={() => setPanel(null)} />
        </View>
      ) : null}

      {selected?.type === 'text' ? (
        <View style={{ gap: 10 }}>
          <TextInput ref={textRef} value={selected.text} onChangeText={(text) => updateLayer({ text }, false)} onEndEditing={() => saveDesign(doc)} onBlur={() => saveDesign(doc)} multiline style={st.input} accessibilityLabel="Text" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {FONTS.map((f) => (
              <Chip key={f} label={FONT_NAMES[f]} selected={selected.font === f} onPress={() => updateLayer({ font: f })} />
            ))}
          </ScrollView>
          <View style={st.row}>
            <Chip label="A−" onPress={() => updateLayer({ size: Math.max(0.012, (selected.size ?? 0.05) / 1.12) })} />
            <Chip label="A+" onPress={() => updateLayer({ size: (selected.size ?? 0.05) * 1.12 })} />
            {(['left', 'center', 'right'] as const).map((a) => (
              <Chip key={a} label={a === 'left' ? 'Left' : a === 'center' ? 'Center' : 'Right'} selected={(selected.align ?? 'left') === a} onPress={() => updateLayer({ align: a })} />
            ))}
            <Chip label="AA" selected={!!selected.upper} onPress={() => updateLayer({ upper: !selected.upper })} />
          </View>
          {swatch(selected.color, (c) => updateLayer({ color: c }))}
          {layerActions}
        </View>
      ) : null}

      {selected?.type === 'image' && panel !== 'photo' ? (
        <View style={{ gap: 10 }}>
          <View style={st.row}>
            <Button small kind="primary" icon="photo.on.rectangle" title="Replace photo" onPress={() => setPanel('photo')} />
          </View>
          <View style={st.row}>
            <Chip label="Square" selected={!selected.radius} onPress={() => updateLayer({ radius: 0 })} />
            <Chip label="Rounded" selected={(selected.radius ?? 0) > 0} onPress={() => updateLayer({ radius: 0.025 })} />
            <Chip label="Circle" selected={selected.radius === -1} onPress={() => updateLayer({ radius: -1, h: selected.w })} />
          </View>
          {layerActions}
        </View>
      ) : null}

      {selected?.type === 'shape' ? (
        <View style={{ gap: 10 }}>
          {swatch(selected.fill, (c) => updateLayer({ fill: c }))}
          <View style={st.row}>
            {[1, 0.7, 0.4].map((o) => (
              <Chip key={o} label={`${Math.round(o * 100)}%`} selected={(selected.opacity ?? 1) === o} onPress={() => updateLayer({ opacity: o })} />
            ))}
            <Chip label="Rounded" selected={(selected.radius ?? 0) > 0} onPress={() => updateLayer({ radius: (selected.radius ?? 0) > 0 ? 0 : 0.03 })} />
          </View>
          {layerActions}
        </View>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[st.top, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} style={st.round} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
          <Icon name="chevron.left" size={16} />
        </Pressable>
        <Text style={st.title} numberOfLines={1}>{doc.name}</Text>
        <Pressable onPress={undo} disabled={!past.length} style={[st.round, !past.length && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel="Undo">
          <Text style={st.ur}>↶</Text>
        </Pressable>
        <Pressable onPress={redo} disabled={!future.length} style={[st.round, !future.length && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel="Redo">
          <Text style={st.ur}>↷</Text>
        </Pressable>
        <Pressable
          onPress={() =>
            Alert.alert('Delete this design?', undefined, [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => { deleteDesign(doc.id); router.back(); } },
            ])
          }
          style={st.round}
          accessibilityRole="button"
          accessibilityLabel="Delete design">
          <Icon name="trash" size={15} />
        </Pressable>
      </View>

      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column' }}>
        <View style={{ alignItems: 'center', paddingVertical: 10, flex: wide ? 1 : undefined, justifyContent: wide ? 'center' : undefined }}>
          {canvas}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={st.pages}>
            {doc.pages.map((_, i) => (
              <Chip key={i} label={`${i + 1}`} selected={i === pageIdx} onPress={() => { setPageIdx(i); setSel(null); }} />
            ))}
            <Chip label="+ Page" onPress={addPage} />
            {doc.pages.length > 1 ? <Chip label="Delete page" onPress={deletePage} /> : null}
          </ScrollView>
        </View>
        <ScrollView style={[{ flex: 1 }, wide && st.side]} contentContainerStyle={{ padding: 16, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {selected ? (
            <Pressable onPress={() => setSel(null)} style={{ marginBottom: 10 }}>
              <Text style={{ color: C.accent, fontWeight: '700' }}>‹ Done editing {selected.type}</Text>
            </Pressable>
          ) : (
            <Text style={st.hint}>Tap anything on the design to edit it. Drag to move, drag the corner dot to resize.</Text>
          )}
          {tools}
        </ScrollView>
      </View>

      <View style={[st.bottom, { paddingBottom: insets.bottom + 10 }]}>
        <Button kind="secondary" title="Save" icon="square.and.arrow.down" onPress={() => exportAll('save')} loading={busy === 'save'} disabled={!!busy || !fonts} style={{ flex: 1 }} />
        <Button kind="secondary" title={doc.pages.length > 1 ? 'Export' : 'Share'} icon="square.and.arrow.up" onPress={() => exportAll('share')} loading={busy === 'share'} disabled={!!busy || !fonts} style={{ flex: 1 }} />
        {apiEnabled ? <Button title="Post" icon="paperplane.fill" onPress={() => exportAll('post')} loading={busy === 'post'} disabled={!!busy || !fonts} style={{ flex: 1 }} /> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingBottom: 6 },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  title: { flex: 1, fontFamily: SERIF, fontSize: 19, color: C.ink, marginHorizontal: 4 },
  ur: { fontSize: 18, color: C.ink, fontWeight: '700' },
  sel: { position: 'absolute', borderWidth: 2, borderColor: '#2F7BF6', borderRadius: 4 },
  handle: { position: 'absolute', right: -9, bottom: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff', borderWidth: 2, borderColor: '#2F7BF6' },
  guide: { position: 'absolute', backgroundColor: '#F0479A' },
  ph: { position: 'absolute', backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  phText: { color: '#fff', fontSize: 10, fontWeight: '700' },
  pages: { gap: 8, paddingHorizontal: 16, paddingTop: 10 },
  side: { borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: C.line, maxWidth: 420, backgroundColor: C.card },
  hint: { color: C.ink2, fontSize: 13, lineHeight: 18, marginBottom: 12 },
  toolGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tool: { width: 72, height: 72, borderRadius: 16, backgroundColor: C.card, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, alignItems: 'center', justifyContent: 'center', gap: 6 },
  toolText: { fontSize: 12, fontWeight: '600', color: C.ink },
  label: { fontSize: 13, fontWeight: '700', color: C.ink2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, padding: 12, fontSize: 16, color: C.ink, minHeight: 60, textAlignVertical: 'top' },
  swatch: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: C.line },
  swatchOn: { borderWidth: 3, borderColor: '#2F7BF6' },
  pthumb: { width: 64, height: 80, borderRadius: 10, overflow: 'hidden', backgroundColor: C.fill },
  pnew: { alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line },
  bottom: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line, backgroundColor: C.bg },
});
