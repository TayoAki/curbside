import { Directory, File, Paths } from 'expo-file-system';
import { ImageSourcePropType, Platform } from 'react-native';

import { uid } from './format';

const SAMPLES: Record<string, any> = {
  'sample:1': require('@/assets/sample/home-1.jpg'),
  'sample:2': require('@/assets/sample/home-2.jpg'),
  'sample:3': require('@/assets/sample/home-3.jpg'),
  'sample:4': require('@/assets/sample/home-4.jpg'),
  'sample:5': require('@/assets/sample/home-5.jpg'),
};

/** Image source usable by both React Native <Image> and Skia useImage. */
export function photoSource(uri?: string): any {
  if (!uri) return null;
  if (uri.startsWith('sample:')) return SAMPLES[uri] ?? null;
  return uri;
}

/** Source for React Native <Image>. */
export function imageSource(uri?: string): ImageSourcePropType | null {
  const src = photoSource(uri);
  if (src == null) return null;
  return typeof src === 'string' ? { uri: src } : src;
}

const photoDir = () => new Directory(Paths.document, 'photos');

/** Copy a picked image out of the picker cache so it survives app restarts. */
export function persistPhoto(uri: string): string {
  if (Platform.OS === 'web') return uri;
  try {
    const dir = photoDir();
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    const ext = (uri.split('?')[0].split('.').pop() || 'jpg').toLowerCase().slice(0, 4);
    const dest = new File(dir, `${uid()}.${ext}`);
    new File(uri).copySync(dest);
    return dest.uri;
  } catch {
    return uri;
  }
}

/** Save base64 image data (e.g. an AI edit) into the app's photo storage. */
export function persistBase64(b64: string, ext = 'png'): string {
  const dir = photoDir();
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const f = new File(dir, `${uid()}.${ext}`);
  f.write(b64, { encoding: 'base64' });
  return f.uri;
}

export function removePhoto(uri: string) {
  if (Platform.OS === 'web' || uri.startsWith('sample:')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}

export function wipeFiles() {
  if (Platform.OS === 'web') return;
  for (const d of [photoDir(), new Directory(Paths.cache, 'exports')]) {
    try {
      if (d.exists) d.delete();
    } catch {}
  }
}

export function exportFile(name: string): File {
  const dir = new Directory(Paths.cache, 'exports');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const f = new File(dir, name);
  if (f.exists) f.delete();
  return f;
}
