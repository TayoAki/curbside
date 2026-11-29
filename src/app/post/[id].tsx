import { Canvas, ColorMatrix, Image as SkiaImage, SkImage, useImage } from '@shopify/react-native-skia';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAiConsent } from '@/components/AiConsent';
import { FORMAT_SIZE, PostScene } from '@/components/PostScene';
import { SlideScene } from '@/components/SlideScene';
import { C, SERIF } from '@/components/theme';
import { Button, Chip, Icon, tap } from '@/components/ui';
import { aiCarousel, aiEnabled } from '@/lib/ai';
import { writeCaption, writeCaptionAI } from '@/lib/captions';
import { checkFairHousing } from '@/lib/fairHousing';
import { imageSource, photoSource } from '@/lib/files';
import { dayLabel, ymd } from '@/lib/format';
import { adjustFor, PRESETS, toMatrix } from '@/lib/presets';
import {
  analyzePhoto,
  copyCaption,
  loadSkImage,
  photoDataUrl,
  renderSlideToFile,
  renderToFile,
  saveToPhotos,
  shareImage,
  useSkiaFonts,
} from '@/lib/render';
import { localSlides } from '@/lib/slides';
import { useStore } from '@/lib/store';
import { Adjust, EDIT_LABEL, FormatId, KIND_LABEL, Platform as Social, Post, Slide, TemplateId, Tone } from '@/lib/types';

const { width: SW, height: SH } = Dimensions.get('window');
type Tool = 'slides' | 'photo' | 'enhance' | 'design' | 'caption';

const TEMPLATES: { id: TemplateId; name: string }[] = [
  { id: 'editorial', name: 'Editorial' },
  { id: 'gallery', name: 'Gallery' },
  { id: 'bold', name: 'Bold' },
  { id: 'clean', name: 'Clean' },
];
const TONES: { id: Tone; name: string }[] = [
  { id: 'warm', name: 'Friendly' },
  { id: 'professional', name: 'Professional' },
  { id: 'luxury', name: 'Luxury' },
];
const SOCIALS: { id: Social; name: string }[] = [
  { id: 'instagram', name: 'Instagram' },
  { id: 'facebook', name: 'Facebook' },
  { id: 'linkedin', name: 'LinkedIn' },
  { id: 'tiktok', name: 'TikTok' },
];
const SLIDE_NAME: Record<Slide['kind'], string> = { cover: 'Cover', photo: 'Photo', compare: 'Compare', reveal: 'Reveal', cta: 'Contact' };

export default function PostEditor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, updatePost, deletePost, setBrand, rememberCaption } = useStore();
  const insets = useSafeAreaInsets();
  const post = data.posts.find((p) => p.id === id);
  const listing = data.listings.find((l) => l.id === post?.listingId);
  const brand = data.brand;
  const fonts = useSkiaFonts();
  const isCarousel = !!post?.slides;
  const [tool, setTool] = useState<Tool>(isCarousel ? 'slides' : 'enhance');
  const [slideIdx, setSlideIdx] = useState(0);
  const [autoMap, setAutoMap] = useState<Record<number, Adjust>>({});
  const [busy, setBusy] = useState<false | 'share' | 'save'>(false);
  const [done, setDone] = useState<null | { uris: string[]; saved: boolean }>(null);
  const [aiBusy, setAiBusy] = useState<false | 'caption' | 'slides'>(false);
  const { ask, modal: consentModal } = useAiConsent();

  const slides = post?.slides ?? [];
  const slide: Slide | undefined = slides[Math.min(slideIdx, Math.max(0, slides.length - 1))];
  const shownIndex = (isCarousel ? slide?.photo : post?.photoIndex) ?? 0;
  const shownUri = listing?.photos[shownIndex];
  const edit = shownUri ? listing?.edits?.[shownUri] : undefined;

  const photo = useImage(photoSource(shownUri));
  const editedImg = useImage(edit ? photoSource(edit.uri) : null);
  const headshot = useImage(photoSource(brand.headshot));

  useEffect(() => {
    if (!photo || autoMap[shownIndex]) return;
    analyzePhoto(photo).then((a) => a && setAutoMap((m) => ({ ...m, [shownIndex]: a })));
  }, [photo, shownIndex, autoMap]);


  if (!post || !listing) return <View style={{ flex: 1, backgroundColor: C.editor }} />;

  const enhanced = post.preset !== 'original';
  const usingEdit = !isCarousel && !!post.useEdit && !!edit;
  const lightLabel = enhanced && brand.enhanceLabel;
  const matrix = toMatrix(adjustFor(post.preset, autoMap[shownIndex], post.strength));
  const size = FORMAT_SIZE[post.format];
  const aspect = size.h / size.w;
  const maxH = SH * (tool === 'caption' || tool === 'slides' ? 0.36 : 0.48);
  const dispW = Math.min(SW - 32, maxH / aspect);
  const dispH = dispW * aspect;

  const patch = (p: Partial<Post>, regenerate = false) => {
    const next = { ...post, ...p };
    if (regenerate || (!post.captionEdited && 'preset' in p)) {
      next.caption = writeCaption({ listing, brand, kind: next.kind, tone: next.tone, platform: next.platform, seed: next.seed, enhanced: next.preset !== 'original' });
      next.captionEdited = false;
    }
    updatePost(post.id, next);
  };

  const setSlide = (i: number, p: Partial<Slide>) => {
    const next = slides.map((s, j) => (j === i ? { ...s, ...p } : s));
    updatePost(post.id, { slides: next });
  };

  const toggleLabel = (v: boolean) => {
    setBrand({ enhanceLabel: v });
    if (!post.captionEdited) {
      updatePost(post.id, { caption: writeCaption({ listing, brand: { ...brand, enhanceLabel: v }, kind: post.kind, tone: post.tone, platform: post.platform, seed: post.seed, enhanced }) });
    }
  };

  const flags = checkFairHousing(post.caption + '\n' + slides.map((s) => `${s.title ?? ''} ${s.text ?? ''}`).join('\n'));

  const aiCaptionWrite = async () => {
    if (!(await ask())) return;
    setAiBusy('caption');
    try {
      const caption = await writeCaptionAI({ listing, brand, kind: post.kind, tone: post.tone, platform: post.platform, seed: post.seed, enhanced });
      updatePost(post.id, { caption, captionEdited: true });
    } catch (e: any) {
      Alert.alert('AI writer is unavailable', e?.message ?? 'Try again in a moment.');
    } finally {
      setAiBusy(false);
    }
  };

  const aiSlides = async () => {
    if (!(await ask())) return;
    setAiBusy('slides');
    try {
      const previews: string[] = [];
      for (const u of listing.photos.slice(0, 10)) previews.push((await photoDataUrl(photoSource(u), 640, 70)) ?? '');
      const r = await aiCarousel({ kind: post.kind, tone: post.tone, platform: post.platform, listing, brand, photos: previews });
      updatePost(post.id, { slides: r.slides, slidesBy: 'ai', caption: r.caption, captionEdited: true });
      setSlideIdx(0);
    } catch (e: any) {
      Alert.alert('AI couldn’t write this carousel', e?.message ?? 'Try again in a moment.');
    } finally {
      setAiBusy(false);
    }
  };

  const fixFlag = (phrase: string, replacement: string) => {
    const r = replacement.startsWith('remove') ? '' : replacement;
    const swap = (t?: string) => (t ? t.split(phrase).join(r).replace(/ {2,}/g, ' ') : t);
    updatePost(post.id, {
      caption: swap(post.caption)!,
      captionEdited: true,
      slides: post.slides?.map((s) => ({ ...s, title: swap(s.title), text: swap(s.text) })),
    });
  };

  const exportAll = async (): Promise<string[]> => {
    if (!fonts) throw new Error('Fonts are still loading');
    const hs = brand.headshot ? await loadSkImage(photoSource(brand.headshot)) : null;
    const cache = new Map<string, SkImage | null>();
    const load = async (u?: string) => {
      if (!u) return null;
      if (!cache.has(u)) cache.set(u, await loadSkImage(photoSource(u)));
      return cache.get(u)!;
    };
    const autoFor = async (idx: number, img: SkImage | null) => {
      if (post.preset !== 'auto') return undefined;
      return autoMap[idx] ?? (img ? await analyzePhoto(img) : undefined);
    };
    const uris: string[] = [];
    if (isCarousel) {
      for (let i = 0; i < slides.length; i++) {
        const s = slides[i];
        const idx = s.photo ?? 0;
        const u = listing.photos[idx];
        const e = u ? listing.edits?.[u] : undefined;
        const original = await load(u);
        const edited = e ? await load(e.uri) : null;
        uris.push(
          await renderSlideToFile(
            {
              slide: s,
              index: i,
              count: slides.length,
              original,
              edited,
              headshot: hs,
              fonts,
              matrix: toMatrix(adjustFor(post.preset, await autoFor(idx, original), post.strength)),
              listing,
              brand,
              enhanceLabel: lightLabel,
              editLabel: e ? EDIT_LABEL[e.mode] : undefined,
            },
            post.format,
            `${post.kind}-${post.id}-${i + 1}`,
          ),
        );
      }
      return uris;
    }
    for (const idx of [post.photoIndex]) {
      const u = listing.photos[idx];
      const e = u ? listing.edits?.[u] : undefined;
      const img = usingEdit && e ? await load(e.uri) : await load(u);
      uris.push(
        await renderToFile(
          {
            photo: img,
            headshot: hs,
            fonts,
            matrix: toMatrix(adjustFor(post.preset, await autoFor(idx, img), post.strength)),
            template: post.template,
            kind: post.kind,
            listing,
            brand,
            enhancedLabel: usingEdit || lightLabel,
            labelText: usingEdit && e ? EDIT_LABEL[e.mode] : undefined,
          },
          post.format,
          `${post.kind}-${post.id}`,
        ),
      );
    }
    return uris;
  };

  const share = async (mode: 'share' | 'save') => {
    if (isCarousel && slides.length === 0) {
      Alert.alert('No slides yet', 'Stage at least one photo in AI Photo Studio first.');
      return;
    }
    tap();
    setBusy(mode);
    try {
      const uris = await exportAll();
      await copyCaption(post.caption);
      if (post.captionEdited) rememberCaption(post.caption);
      let saved = false;
      if (mode === 'save' || uris.length > 1) {
        saved = await saveToPhotos(uris);
        if (!saved) {
          Alert.alert('Photos access needed', 'Allow Curbside to add photos in Settings, or use Share instead.');
          return;
        }
      } else {
        await shareImage(uris[0]);
      }
      setDone({ uris, saved });
    } catch (e: any) {
      Alert.alert('Couldn’t export', e?.message ?? 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const markPosted = () => {
    updatePost(post.id, { status: 'posted', postedAt: ymd(new Date()) });
    setDone(null);
    router.back();
  };

  const remove = () =>
    Alert.alert('Delete this post?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { deletePost(post.id); router.back(); } },
    ]);

  const tabs: [Tool, string][] = isCarousel
    ? [['slides', 'Slides'], ['enhance', 'Enhance'], ['design', 'Size'], ['caption', 'Caption']]
    : [['photo', 'Photo'], ['enhance', 'Enhance'], ['design', 'Design'], ['caption', 'Caption']];

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.editor }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[st.top, { paddingTop: insets.top + 6 }]}>
        <Pressable onPress={() => router.back()} style={st.round} accessibilityRole="button" accessibilityLabel="Close" hitSlop={8}>
          <Icon name="xmark" color="#fff" size={15} />
        </Pressable>
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={st.topTitle}>{KIND_LABEL[post.kind]}</Text>
          <Text style={st.topSub}>
            {post.status === 'posted' ? 'Posted' : `Planned ${dayLabel(post.scheduledFor).toLowerCase()}`}
            {isCarousel ? ` · ${slides.length} slides${post.slidesBy === 'ai' ? ' · AI' : ''}` : ''}
          </Text>
        </View>
        <Pressable onPress={remove} style={st.round} accessibilityRole="button" accessibilityLabel="Delete post" hitSlop={8}>
          <Icon name="trash" color="#fff" size={15} />
        </Pressable>
      </View>

      <View style={{ alignItems: 'center', paddingVertical: 8 }}>
        {!fonts ? (
          <View style={{ width: dispW, height: dispH, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color="#fff" />
          </View>
        ) : isCarousel && !slide ? (
          <View style={[st.emptyCanvas, { width: dispW, height: dispH }]}>
            <Icon name="sparkles" color="#fff" size={28} />
            <Text style={st.emptyCanvasTitle}>Stage a room to start</Text>
            <Text style={st.emptyCanvasText}>“Empty vs Staged” pairs each original photo with its AI-staged version, both labelled.</Text>
            <Button kind="light" small title="Open AI Photo Studio" onPress={() => router.push(`/studio/${listing.id}`)} />
          </View>
        ) : (
          <Pressable
            disabled={!isCarousel}
            onPress={(e) => {
              const x = e.nativeEvent.locationX;
              setSlideIdx((s) => Math.max(0, Math.min(slides.length - 1, s + (x > dispW / 2 ? 1 : -1))));
            }}>
            <Canvas style={{ width: dispW, height: dispH }}>
              {isCarousel && slide ? (
                <SlideScene
                  width={dispW}
                  height={dispH}
                  slide={slide}
                  index={slideIdx}
                  count={slides.length}
                  original={photo}
                  edited={editedImg}
                  headshot={headshot}
                  fonts={fonts}
                  matrix={matrix}
                  listing={listing}
                  brand={brand}
                  enhanceLabel={lightLabel}
                  editLabel={edit ? EDIT_LABEL[edit.mode] : undefined}
                />
              ) : (
                <PostScene
                  width={dispW}
                  height={dispH}
                  photo={usingEdit ? editedImg : photo}
                  headshot={headshot}
                  fonts={fonts}
                  matrix={matrix}
                  template={post.template}
                  kind={post.kind}
                  listing={listing}
                  brand={brand}
                  enhancedLabel={usingEdit || lightLabel}
                  labelText={usingEdit && edit ? EDIT_LABEL[edit.mode] : undefined}
                />
              )}
            </Canvas>
          </Pressable>
        )}
        {isCarousel && slides.length > 1 ? (
          <View style={st.dots}>
            {slides.map((_, i) => (
              <View key={i} style={[st.dot, i === slideIdx && st.dotOn]} />
            ))}
            <Text style={st.dotsText}>Tap sides to flip</Text>
          </View>
        ) : null}
      </View>

      <View style={st.tabs}>
        {tabs.map(([k, n]) => (
          <Pressable key={k} onPress={() => { tap(); setTool(k); }} style={st.tab} accessibilityRole="tab" accessibilityState={{ selected: tool === k }}>
            <Text style={[st.tabText, tool === k && st.tabOn]}>{n}</Text>
            {k === 'caption' && flags.length ? <View style={st.flagDot} /> : null}
          </Pressable>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={st.panel} keyboardShouldPersistTaps="handled">
        {tool === 'slides' && (
          <View style={{ gap: 12 }}>
            <View style={st.row}>
              {aiEnabled ? (
                <Button small kind="light" icon="sparkles" title={post.slidesBy === 'ai' ? 'Rewrite with AI' : 'Write slides with AI'} loading={aiBusy === 'slides'} onPress={aiSlides} />
              ) : null}
              <Button small kind="dark" icon="arrow.clockwise" title="Reset" onPress={() => { updatePost(post.id, { slides: localSlides(post.kind, listing), slidesBy: 'local' }); setSlideIdx(0); }} />
              <Button small kind="dark" icon="sparkles" title="Photo Studio" onPress={() => router.push(`/studio/${listing.id}`)} />
            </View>
            {aiEnabled ? <Text style={st.hintDark}>AI looks at your photos and listing facts and writes one line per slide, like the carousels that are winning right now.</Text> : null}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {slides.map((s, i) => (
                <Chip key={i} dark label={`${i + 1}. ${SLIDE_NAME[s.kind]}`} selected={i === slideIdx} onPress={() => setSlideIdx(i)} />
              ))}
            </ScrollView>
            {slide ? (
              <View style={{ gap: 10 }}>
                {slide.kind === 'cover' || slide.kind === 'reveal' || slide.kind === 'cta' ? (
                  <TextInput value={slide.title ?? ''} onChangeText={(title) => setSlide(slideIdx, { title })} placeholder="Headline" placeholderTextColor="#6B7078" style={st.inputDark} accessibilityLabel="Slide headline" />
                ) : null}
                <TextInput value={slide.text ?? ''} onChangeText={(text) => setSlide(slideIdx, { text })} placeholder="One short line for this slide" placeholderTextColor="#6B7078" style={[st.inputDark, { minHeight: 64 }]} multiline accessibilityLabel="Slide text" />
                {slide.kind === 'photo' || slide.kind === 'cover' || slide.kind === 'compare' ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {listing.photos.map((p, i) => {
                      const e = listing.edits?.[p];
                      if (slide.kind === 'compare' && e?.mode !== 'stage') return null;
                      return (
                        <Pressable key={p + i} onPress={() => { tap(); setSlide(slideIdx, { photo: i }); }} style={[st.pthumb, slide.photo === i && st.pthumbOn]}>
                          <Image source={imageSource(p)!} style={{ width: '100%', height: '100%' }} />
                          {e ? <View style={st.editDot}><Icon name="sparkles" color="#fff" size={9} /></View> : null}
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}
                {(slide.kind === 'photo' || slide.kind === 'cover') && edit ? (
                  <View style={st.switchRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={st.switchTitle}>Use AI version</Text>
                      <Text style={st.switchSub}>Shows “{EDIT_LABEL[edit.mode]}” on the slide.</Text>
                    </View>
                    <Switch value={!!slide.edited} onValueChange={(v) => setSlide(slideIdx, { edited: v })} trackColor={{ true: C.accent }} />
                  </View>
                ) : null}
                {slides.length > 2 ? (
                  <Pressable onPress={() => { updatePost(post.id, { slides: slides.filter((_, j) => j !== slideIdx) }); setSlideIdx(Math.max(0, slideIdx - 1)); }}>
                    <Text style={{ color: '#E07A70', fontWeight: '600' }}>Remove this slide</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>
        )}

        {tool === 'photo' && (
          <View style={{ gap: 12 }}>
            <Text style={st.panelLabel}>Choose the photo</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {listing.photos.map((p, i) => (
                <Pressable key={p + i} onPress={() => { tap(); patch({ photoIndex: i }); }} style={[st.pthumb, post.photoIndex === i && st.pthumbOn]}>
                  <Image source={imageSource(p)!} style={{ width: '100%', height: '100%' }} />
                  {listing.edits?.[p] ? <View style={st.editDot}><Icon name="sparkles" color="#fff" size={9} /></View> : null}
                </Pressable>
              ))}
            </ScrollView>
            {edit ? (
              <View style={st.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={st.switchTitle}>Use AI version</Text>
                  <Text style={st.switchSub}>Labelled “{EDIT_LABEL[edit.mode]}” on the post.</Text>
                </View>
                <Switch value={!!post.useEdit} onValueChange={(v) => updatePost(post.id, { useEdit: v })} trackColor={{ true: C.accent }} />
              </View>
            ) : null}
            <Button small kind="dark" icon="sparkles" title="AI Photo Studio: stage, declutter, twilight" onPress={() => router.push(`/studio/${listing.id}`)} />
          </View>
        )}

        {tool === 'enhance' && (
          <View style={{ gap: 14 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {PRESETS.map((pr) => {
                const on = post.preset === pr.id;
                const m = toMatrix(adjustFor(pr.id, autoMap[shownIndex], 1));
                return (
                  <Pressable key={pr.id} onPress={() => { tap(); patch({ preset: pr.id }); }} style={{ alignItems: 'center', gap: 6 }} accessibilityRole="button" accessibilityState={{ selected: on }}>
                    <View style={[st.preset, on && st.presetOn]}>
                      {photo ? (
                        <Canvas style={{ width: 66, height: 82 }}>
                          <SkiaImage image={photo} x={0} y={0} width={66} height={82} fit="cover">
                            <ColorMatrix matrix={m} />
                          </SkiaImage>
                        </Canvas>
                      ) : null}
                    </View>
                    <Text style={[st.presetName, on && { color: '#fff' }]}>{pr.name}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            {post.preset !== 'original' && (
              <View style={st.row}>
                {[0.4, 0.6, 0.8, 1].map((v) => (
                  <Chip key={v} dark label={`${Math.round(v * 100)}%`} selected={Math.abs(post.strength - v) < 0.01} onPress={() => patch({ strength: v })} />
                ))}
              </View>
            )}
            <View style={st.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={st.switchTitle}>Show “Enhanced” label</Text>
                <Text style={st.switchSub}>For light & color changes. AI edits are always labelled.</Text>
              </View>
              <Switch value={brand.enhanceLabel} onValueChange={toggleLabel} trackColor={{ true: C.accent }} />
            </View>
          </View>
        )}

        {tool === 'design' && (
          <View style={{ gap: 16 }}>
            {!isCarousel ? (
              <View style={{ gap: 8 }}>
                <Text style={st.panelLabel}>Layout</Text>
                <View style={st.row}>
                  {TEMPLATES.map((t) => (
                    <Chip key={t.id} dark label={t.name} selected={post.template === t.id} onPress={() => patch({ template: t.id })} />
                  ))}
                </View>
              </View>
            ) : null}
            <View style={{ gap: 8 }}>
              <Text style={st.panelLabel}>Size</Text>
              <View style={st.row}>
                {(Object.keys(FORMAT_SIZE) as FormatId[]).map((f) => (
                  <Chip key={f} dark label={FORMAT_SIZE[f].label} selected={post.format === f} onPress={() => patch({ format: f })} />
                ))}
              </View>
              <Text style={st.hintDark}>Instagram carousels: Feed 4:5. TikTok photo mode: Story 9:16.</Text>
            </View>
          </View>
        )}

        {tool === 'caption' && (
          <View style={{ gap: 12 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {SOCIALS.map((x) => (
                <Chip key={x.id} dark label={x.name} selected={post.platform === x.id} onPress={() => patch({ platform: x.id, format: x.id === 'tiktok' ? 'story' : post.format }, true)} />
              ))}
            </ScrollView>
            <View style={st.row}>
              {TONES.map((x) => (
                <Chip key={x.id} dark label={x.name} selected={post.tone === x.id} onPress={() => patch({ tone: x.id }, true)} />
              ))}
            </View>
            <TextInput value={post.caption} onChangeText={(caption) => updatePost(post.id, { caption, captionEdited: true })} multiline style={st.caption} placeholder="Write a caption…" placeholderTextColor="#6B7078" accessibilityLabel="Caption" />
            <View style={st.row}>
              <Button small kind="light" icon="arrow.clockwise" title="New version" onPress={() => patch({ seed: post.seed + 1 }, true)} />
              {aiEnabled ? <Button small kind="light" icon="sparkles" title="Write with AI" loading={aiBusy === 'caption'} onPress={aiCaptionWrite} /> : null}
              <Text style={st.count}>{post.caption.length} chars</Text>
            </View>
            {flags.length > 0 ? (
              <View style={st.flagBox}>
                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <Icon name="exclamationmark.triangle.fill" color={C.warn} size={15} />
                  <Text style={st.flagTitle}>Fair housing check: {flags.length} phrase{flags.length > 1 ? 's' : ''} to review</Text>
                </View>
                {flags.map((f) => (
                  <View key={f.phrase} style={st.flagItem}>
                    <Text style={st.flagPhrase}>“{f.phrase}”</Text>
                    <Text style={st.flagWhy}>{f.why}</Text>
                    <Pressable onPress={() => fixFlag(f.phrase, f.tryInstead)} accessibilityRole="button">
                      <Text style={st.flagFix}>{f.tryInstead.startsWith('remove') ? 'Remove phrase' : `Replace with “${f.tryInstead}”`}</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : (
              <View style={st.note}>
                <Icon name="checkmark.circle.fill" color="#8FD3B0" size={16} />
                <Text style={st.noteText}>Fair housing check passed{isCarousel ? ' (caption and slides)' : ''}. Always review before posting.</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[st.bottom, { paddingBottom: insets.bottom + 10 }]}>
        <Button kind="dark" title="Save" icon="square.and.arrow.down" onPress={() => share('save')} loading={busy === 'save'} disabled={!!busy || !fonts} style={{ flex: 1 }} />
        <Button kind="light" title={isCarousel ? `Save ${slides.length} slides` : 'Share'} icon="square.and.arrow.up" onPress={() => share('share')} loading={busy === 'share'} disabled={!!busy || !fonts} style={{ flex: 1.6 }} />
      </View>

      <Modal visible={!!done} transparent animationType="slide" onRequestClose={() => setDone(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={() => setDone(null)} />
        <View style={[st.sheet, { paddingBottom: insets.bottom + 18 }]}>
          <View style={st.grabber} />
          <View style={st.doneIcon}>
            <Icon name="checkmark" color="#fff" size={24} weight="bold" />
          </View>
          <Text style={st.doneTitle}>{done?.saved ? (done.uris.length > 1 ? `${done.uris.length} slides saved to Photos` : 'Saved to Photos') : 'Ready to post'}</Text>
          <Text style={st.doneText}>
            Your caption is copied. Open {SOCIALS.find((s) => s.id === post.platform)?.name}, {done && done.uris.length > 1 ? 'select the slides in order' : 'pick the image'}, and paste the caption.
            {listing.edits && Object.keys(listing.edits).length ? ' If you used AI-edited photos, also turn on the platform’s AI label.' : ''}
          </Text>
          <Button title="Mark as posted" icon="checkmark" onPress={markPosted} />
          <Button title="Not yet" kind="ghost" onPress={() => setDone(null)} />
        </View>
      </Modal>
      {consentModal}
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 6 },
  round: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.editor2, alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: '#fff', fontWeight: '700', fontSize: 16 },
  topSub: { color: '#8C9199', fontSize: 12, marginTop: 1 },
  emptyCanvas: { backgroundColor: C.editor2, borderRadius: 8, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  emptyCanvasTitle: { color: '#fff', fontFamily: SERIF, fontSize: 22 },
  emptyCanvasText: { color: '#A3A8B0', textAlign: 'center', fontSize: 13, lineHeight: 19 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 10, flexWrap: 'wrap', justifyContent: 'center', paddingHorizontal: 20 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#3A3D43' },
  dotOn: { backgroundColor: '#fff' },
  dotsText: { color: '#8C9199', fontSize: 12, marginLeft: 8 },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#2A2D32', paddingHorizontal: 12 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  tabText: { color: '#80858D', fontWeight: '700', fontSize: 14 },
  tabOn: { color: '#fff' },
  flagDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: C.gold },
  panel: { padding: 16, paddingBottom: 24 },
  panelLabel: { color: '#A3A8B0', fontSize: 13, fontWeight: '600' },
  hintDark: { color: '#80858D', fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  pthumb: { width: 62, height: 78, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent' },
  pthumbOn: { borderColor: '#fff' },
  editDot: { position: 'absolute', right: 4, top: 4, width: 18, height: 18, borderRadius: 9, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  preset: { width: 70, height: 86, borderRadius: 10, overflow: 'hidden', borderWidth: 2, borderColor: 'transparent', backgroundColor: C.editor2 },
  presetOn: { borderColor: '#fff' },
  presetName: { color: '#8C9199', fontSize: 12, fontWeight: '600' },
  note: { flexDirection: 'row', gap: 10, backgroundColor: C.editor2, borderRadius: 12, padding: 12, alignItems: 'flex-start' },
  noteText: { color: '#C9CDD3', fontSize: 13, lineHeight: 18, flex: 1 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchTitle: { color: '#fff', fontWeight: '600', fontSize: 15 },
  switchSub: { color: '#8C9199', fontSize: 12, marginTop: 2 },
  inputDark: { backgroundColor: C.editor2, color: '#fff', borderRadius: 12, padding: 12, fontSize: 15, textAlignVertical: 'top' },
  caption: { backgroundColor: C.editor2, color: '#fff', borderRadius: 14, padding: 14, paddingTop: 14, minHeight: 170, fontSize: 15, lineHeight: 21, textAlignVertical: 'top' },
  count: { color: '#6B7078', fontSize: 12, marginLeft: 'auto' },
  flagBox: { backgroundColor: C.warnBg, borderRadius: 14, padding: 14, gap: 10 },
  flagTitle: { color: C.warn, fontWeight: '700', fontSize: 14, flex: 1 },
  flagItem: { gap: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E8D6B0', paddingTop: 8 },
  flagPhrase: { color: C.ink, fontWeight: '700' },
  flagWhy: { color: '#6B5530', fontSize: 13 },
  flagFix: { color: C.accent, fontWeight: '700', fontSize: 13, marginTop: 4 },
  bottom: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#2A2D32' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, gap: 12, alignItems: 'stretch' },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center' },
  doneIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginTop: 6 },
  doneTitle: { fontFamily: SERIF, fontSize: 24, color: C.ink, textAlign: 'center' },
  doneText: { color: C.ink2, fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 6 },
});
