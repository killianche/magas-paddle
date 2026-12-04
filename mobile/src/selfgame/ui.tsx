// Общие элементы «Своей игры» в духе Apple HIG: одинаковые поля, кнопки,
// сегменты и плитки. Один стиль на все экраны, тач-зона не меньше 44 pt.
import { forwardRef } from 'react';
import {
  Pressable, StyleSheet, Text, TextInput, View, type TextInputProps, type ViewStyle,
} from 'react-native';
import { C, R, DISP, DISP_MED, BODY, sheet } from '../theme';

export const FIELD_H = 44;
export const TOUCH = 44;

export const Field = forwardRef<TextInput, TextInputProps>(function Field(props, ref) {
  return (
    <TextInput
      ref={ref}
      placeholderTextColor={C.dim2}
      {...props}
      style={[u.field, props.style]}
    />
  );
});

export function PrimaryButton({
  title, onPress, disabled, style,
}: { title: string; onPress?: () => void; disabled?: boolean; style?: ViewStyle }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        u.primary,
        disabled && { opacity: 0.4 },
        pressed && !disabled && { opacity: 0.85 },
        style,
      ]}>
      <Text style={u.primaryTxt}>{title}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  title, onPress, style,
}: { title: string; onPress?: () => void; style?: ViewStyle }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => [u.secondary, pressed && { opacity: 0.6 }, style]}>
      <Text style={u.secondaryTxt}>{title}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  items, value, onChange,
}: { items: ReadonlyArray<{ id: T; label: string }>; value: T; onChange: (v: T) => void }) {
  return (
    <View style={u.segment}>
      {items.map(it => {
        const on = it.id === value;
        return (
          <Pressable key={it.id} accessibilityRole="tab" accessibilityState={{ selected: on }}
            onPress={() => onChange(it.id)}
            style={({ pressed }) => [u.segBtn, on && u.segOn, pressed && !on && { opacity: 0.6 }]}>
            <Text style={[u.segTxt, on && u.segTxtOn]} numberOfLines={1}>{it.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: ViewStyle }) {
  return <View style={[u.card, style]}>{children}</View>;
}

export function Row({
  title, subtitle, right, onPress, style,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onPress?: () => void;
  style?: ViewStyle;
}) {
  const body = (
    <View style={[u.row, style]}>
      <View style={{ flex: 1 }}>
        <Text style={u.rowTitle} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={u.rowSub} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button"
      style={({ pressed }) => [pressed && { opacity: 0.65 }]}>
      {body}
    </Pressable>
  );
}

const u = sheet(() => ({
  field: {
    height: FIELD_H,
    borderRadius: 10,
    paddingHorizontal: 12,
    backgroundColor: C.ink2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
    fontFamily: BODY,
    fontSize: 16,
    color: C.text,
  },
  primary: {
    height: 50,
    borderRadius: 12,
    backgroundColor: C.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryTxt: { fontFamily: DISP_MED, fontSize: 16, color: C.onLime },
  secondary: { height: TOUCH, alignItems: 'center', justifyContent: 'center' },
  secondaryTxt: { fontFamily: BODY, fontSize: 15, color: C.lime },
  segment: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderRadius: 9,
    padding: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.lineSoft,
  },
  segBtn: { flex: 1, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
  segOn: { backgroundColor: C.lime },
  segTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.dim },
  segTxtOn: { color: C.onLime },
  card: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.lineSoft,
    overflow: 'hidden',
  },
  row: {
    minHeight: TOUCH,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rowTitle: { fontFamily: DISP_MED, fontSize: 16, color: C.text },
  rowSub: { fontFamily: BODY, fontSize: 13, color: C.dim, marginTop: 2 },
}));
