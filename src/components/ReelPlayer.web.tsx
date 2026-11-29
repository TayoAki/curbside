import { createElement, forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import { View } from 'react-native';

import type { ReelPlayerHandle, ReelPlayerProps } from './ReelPlayer';

export type { ReelPlayerHandle } from './ReelPlayer';

/** Web: the composition in a sandboxed iframe, driven by postMessage. */
export const ReelPlayer = forwardRef<ReelPlayerHandle, ReelPlayerProps>(function ReelPlayer({ html, style, onMessage }, ref) {
  const frame = useRef<HTMLIFrameElement | null>(null);
  const cb = useRef(onMessage);
  useEffect(() => {
    cb.current = onMessage;
  });
  useEffect(() => {
    const h = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      try {
        cb.current?.(typeof e.data === 'string' ? JSON.parse(e.data) : e.data);
      } catch {}
    };
    window.addEventListener('message', h);
    return () => window.removeEventListener('message', h);
  }, []);
  const send = (m: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(m), '*');
  useImperativeHandle(ref, () => ({
    play: () => send({ cmd: 'play' }),
    pause: () => send({ cmd: 'pause' }),
    seek: (t) => send({ cmd: 'seek', t }),
    load: (spec, t) => send({ cmd: 'load', spec, t }),
  }));
  return (
    <View style={[{ backgroundColor: '#000', overflow: 'hidden' }, style]}>
      {createElement('iframe', {
        ref: frame,
        srcDoc: html,
        sandbox: 'allow-scripts',
        title: 'Reel preview',
        style: { position: 'absolute', inset: 0, width: '100%', height: '100%', border: 0 },
      })}
    </View>
  );
});
