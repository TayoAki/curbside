import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useStore } from '@/lib/store';
import { C, SERIF } from './theme';
import { Button, Icon } from './ui';

/**
 * Apple guideline 5.1.2(i): ask before sending personal data to a third-party AI.
 * `ask()` resolves true right away once the user has agreed.
 */
export function useAiConsent() {
  const { data, setAiConsent } = useStore();
  const [open, setOpen] = useState(false);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const insets = useSafeAreaInsets();

  const ask = useCallback(() => {
    if (data.aiConsent) return Promise.resolve(true);
    setOpen(true);
    return new Promise<boolean>((res) => (resolver.current = res));
  }, [data.aiConsent]);

  const finish = (v: boolean) => {
    if (v) setAiConsent(true);
    setOpen(false);
    resolver.current?.(v);
    resolver.current = null;
  };

  const modal = (
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => finish(false)}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' }} onPress={() => finish(false)} />
      <View style={[st.sheet, { paddingBottom: insets.bottom + 18 }]}>
        <View style={st.grabber} />
        <View style={st.icon}>
          <Icon name="sparkles" color="#fff" size={22} />
        </View>
        <Text style={st.title}>Use AI with OpenAI?</Text>
        <Text style={st.body}>To edit photos and write copy, Curbside sends what you choose to OpenAI through our server:</Text>
        <View style={{ gap: 8 }}>
          {['The photo you’re editing, or small previews of the listing photos', 'This listing’s details (address, price, beds, baths, highlights)', 'Your name and brokerage, for the sign-off'].map((t) => (
            <View key={t} style={st.row}>
              <Icon name="checkmark" color={C.accent} size={14} />
              <Text style={st.rowText}>{t}</Text>
            </View>
          ))}
        </View>
        <Text style={st.fine}>Nothing is sent until you tap an AI action. Our server doesn’t keep it, and OpenAI doesn’t train on API data by default. You can turn this off in Settings.</Text>
        <Button title="Agree and continue" onPress={() => finish(true)} />
        <Pressable onPress={() => { finish(false); router.push('/legal/privacy'); }} style={{ alignSelf: 'center', padding: 6 }}>
          <Text style={{ color: C.ink2, fontWeight: '600' }}>Read the Privacy Policy</Text>
        </Pressable>
      </View>
    </Modal>
  );

  return { ask, modal };
}

const st = StyleSheet.create({
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, gap: 12 },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: C.line, alignSelf: 'center' },
  icon: { width: 48, height: 48, borderRadius: 14, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: SERIF, fontSize: 26, color: C.ink },
  body: { fontSize: 15, color: C.ink2, lineHeight: 22 },
  row: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  rowText: { flex: 1, fontSize: 15, color: C.ink, lineHeight: 21 },
  fine: { fontSize: 13, color: C.ink3, lineHeight: 18, marginBottom: 4 },
});
