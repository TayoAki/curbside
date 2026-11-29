import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import type { SFSymbol } from 'sf-symbols-typescript';

import { C, R, SERIF } from './theme';

export const tap = () => {
  if (Platform.OS === 'ios') Haptics.selectionAsync().catch(() => {});
};

const FALLBACK: Record<string, string> = {
  plus: '+',
  'chevron.right': '›',
  'chevron.left': '‹',
  xmark: '×',
  checkmark: '✓',
  'checkmark.circle.fill': '✓',
  circle: '○',
  sparkles: '✦',
  'square.and.arrow.up': '↑',
  'square.and.arrow.down': '↓',
  'doc.on.doc': '⧉',
  'arrow.clockwise': '↻',
  'exclamationmark.triangle.fill': '!',
  'photo.on.rectangle': '▣',
  trash: '⌫',
  'house.fill': '⌂',
  calendar: '▦',
  'gearshape.fill': '⚙',
  'wand.and.stars': '✦',
  'textformat': 'Aa',
  'square.grid.2x2': '▦',
  pencil: '✎',
  'person.crop.circle': '◉',
  envelope: '✉',
  'hand.raised': '✋',
  'doc.text': '☰',
  'play.fill': '▶',
  'pause.fill': '❚❚',
  'music.note': '♪',
  film: '▶',
  'paperplane.fill': '➤',
  'play.rectangle.fill': '▶',
  'person.2.fill': '◎',
  phone: '☏',
  message: '✉',
  link: '⛓',
  safari: '◍',
  'chart.bar': '▥',
  'lightbulb': '✦',
  'lock.fill': '■',
  'arrow.right': '→',
};

export function Icon({ name, size = 18, color = C.ink, weight = 'semibold' }: { name: SFSymbol; size?: number; color?: string; weight?: 'regular' | 'medium' | 'semibold' | 'bold' }) {
  return (
    <SymbolView
      name={name}
      size={size}
      tintColor={color}
      weight={weight}
      fallback={<Text style={{ fontSize: size, lineHeight: size * 1.15, color, fontWeight: '700', textAlign: 'center', minWidth: size }}>{FALLBACK[name] ?? '•'}</Text>}
    />
  );
}

type BtnProps = {
  title: string;
  onPress?: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'light' | 'dark';
  icon?: SFSymbol;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
};

export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, style, small }: BtnProps) {
  const bg = { primary: C.ink, secondary: C.card, ghost: 'transparent', danger: C.card, light: '#FFFFFF', dark: C.editor2 }[kind];
  const fg = { primary: '#fff', secondary: C.ink, ghost: C.accent, danger: C.danger, light: C.ink, dark: '#FFFFFF' }[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled || loading}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.8 : 1 },
        kind === 'secondary' || kind === 'danger' ? s.btnBorder : null,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Icon name={icon} color={fg} size={small ? 14 : 16} /> : null}
          <Text style={[s.btnText, small && { fontSize: 14 }, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Chip({ label, selected, onPress, dark }: { label: string; selected?: boolean; onPress?: () => void; dark?: boolean }) {
  const on = dark ? { bg: '#fff', fg: C.ink } : { bg: C.ink, fg: '#fff' };
  const off = dark ? { bg: C.editor2, fg: '#C9CDD3' } : { bg: C.card, fg: C.ink };
  const c = selected ? on : off;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        tap();
        onPress?.();
      }}
      style={[s.chip, { backgroundColor: c.bg, borderColor: selected ? c.bg : dark ? C.editor2 : C.line }]}>
      <Text style={[s.chipText, { color: c.fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, hint, style, ...props }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput placeholderTextColor={C.ink3} style={[s.input, props.multiline && { minHeight: 96, paddingTop: 14, textAlignVertical: 'top' }, style]} {...props} />
      {hint ? <Text style={s.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function H1({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h1, style]}>{children}</Text>;
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={s.sectionHead}>
        <Text style={s.sectionTitle}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

export function Row({ title, value, onPress, icon, danger, last }: { title: string; value?: string; onPress?: () => void; icon?: SFSymbol; danger?: boolean; last?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.row, !last && s.rowLine, pressed && { backgroundColor: C.fill }]}>
      {icon ? <Icon name={icon} color={danger ? C.danger : C.ink2} size={17} /> : null}
      <Text style={[s.rowTitle, danger && { color: C.danger }]}>{title}</Text>
      {value ? <Text style={s.rowValue} numberOfLines={1}>{value}</Text> : null}
      {onPress && !danger ? <Icon name="chevron.right" color={C.ink3} size={13} /> : null}
    </Pressable>
  );
}

export function Pill({ label, color = C.accent, bg = C.accentSoft }: { label: string; color?: string; bg?: string }) {
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.pillText, { color }]}>{label}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  btn: { height: 54, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  btnSmall: { height: 40, borderRadius: 12, paddingHorizontal: 14 },
  btnBorder: { borderWidth: StyleSheet.hairlineWidth * 2, borderColor: C.line },
  btnText: { fontSize: 16, fontWeight: '600', letterSpacing: -0.2 },
  chip: { paddingHorizontal: 14, height: 36, borderRadius: 18, justifyContent: 'center', borderWidth: 1 },
  chipText: { fontSize: 14, fontWeight: '600' },
  label: { fontSize: 13, fontWeight: '600', color: C.ink2 },
  hint: { fontSize: 12, color: C.ink3 },
  input: { backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, minHeight: 50, fontSize: 16, color: C.ink },
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  h1: { fontFamily: SERIF, fontSize: 32, lineHeight: 38, color: C.ink, letterSpacing: -0.5 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: 13, fontWeight: '700', color: C.ink2, textTransform: 'uppercase', letterSpacing: 0.8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 15, paddingHorizontal: 16 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.line },
  rowTitle: { fontSize: 16, color: C.ink, flex: 1 },
  rowValue: { fontSize: 15, color: C.ink3, maxWidth: '50%' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '700' },
});
