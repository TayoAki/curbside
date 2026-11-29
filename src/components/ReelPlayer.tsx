import { forwardRef, useImperativeHandle, useRef } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { WebView } from 'react-native-webview';

// react-native-webview's class typings don't line up with React 19's JSX types yet.
const WV = WebView as unknown as React.ComponentType<any>;

export type ReelPlayerHandle = { play(): void; pause(): void; seek(t: number): void; load(spec: unknown, t?: number): void };
export type ReelPlayerProps = { html: string; style?: StyleProp<ViewStyle>; onMessage?: (m: { type: string; t?: number; total?: number; playing?: boolean }) => void };

/** Plays a reel composition live (phone: WebView). The web build uses ReelPlayer.web.tsx. */
export const ReelPlayer = forwardRef<ReelPlayerHandle, ReelPlayerProps>(function ReelPlayer({ html, style, onMessage }, ref) {
  const web = useRef<{ injectJavaScript(js: string): void } | null>(null);
  const send = (m: object) => web.current?.injectJavaScript(`window.postMessage(${JSON.stringify(JSON.stringify(m))}, '*'); true;`);
  useImperativeHandle(ref, () => ({
    play: () => send({ cmd: 'play' }),
    pause: () => send({ cmd: 'pause' }),
    seek: (t) => send({ cmd: 'seek', t }),
    load: (spec, t) => send({ cmd: 'load', spec, t }),
  }));
  return (
    <WV
      ref={web}
      source={{ html }}
      originWhitelist={['*']}
      style={[{ backgroundColor: '#000' }, style]}
      scrollEnabled={false}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      onMessage={(e: { nativeEvent: { data: string } }) => {
        try {
          onMessage?.(JSON.parse(e.nativeEvent.data));
        } catch {}
      }}
    />
  );
});
