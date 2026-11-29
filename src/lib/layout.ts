import { usePathname } from 'expo-router';
import { Platform, useWindowDimensions } from 'react-native';

/** Desktop web gets the workspace shell (rail, sidebar, tabs, right panel, bottom bar). Phones and narrow windows keep the tab app. */
export const RAIL = 68;
export const SIDE = 264;
export const RIGHT = 304;

export type ShellMode = 'none' | 'compact' | 'full';

/** Screens that need the whole window (editors, onboarding) skip the shell. */
const FULL_SCREEN = [/^\/onboarding/, /^\/welcome/, /^\/post\//, /^\/design\//, /^\/reel\//];

export const shellFor = (width: number, path: string): ShellMode => {
  if (Platform.OS !== 'web' || FULL_SCREEN.some((r) => r.test(path))) return 'none';
  return width >= 1280 ? 'full' : width >= 1000 ? 'compact' : 'none';
};

export function useShell(): ShellMode {
  const { width } = useWindowDimensions();
  const path = usePathname();
  return shellFor(width, path);
}

/** Width available to a screen's content: the window on phones, the main column inside the web shell. */
export function useContentWidth() {
  const { width } = useWindowDimensions();
  const mode = useShell();
  return mode === 'none' ? width : width - RAIL - SIDE - (mode === 'full' ? RIGHT : 0);
}
