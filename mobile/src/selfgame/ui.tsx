import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import Head from 'expo-router/head';
import { Platform, Pressable, Text, TextInput, View, type TextInputProps } from 'react-native';
import { BODY, C, DISP, DISP_MED, HIT, R, S, TITLE, sheet } from '../theme';
import { IconCheck, IconChevron, IconGrid, IconTrophy, IconUsers } from '../components/icons';
import { individual, type Format } from './model';


// Разрешаем увеличение счёта в браузере на время просмотра экрана игры.
export function GamePage({title}: {title:string}) {
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const original = meta.content;
    meta.content = original.replace(/,\s*user-scalable=no/, '');
    return () => { meta.content = original; };
  }, []));
  return Platform.OS==='web' ? <Head><title>{title+' · Padel Magas'}</title></Head> : null;
}

export function FormatIcon({ format, color = C.accent }: { format: Format; color?: string }) {
  const Icon = individual(format) ? IconUsers : format === 'playoff' ? IconTrophy : IconGrid;
  return <Icon size={22} color={color} />;
}

export function SelectRow({ title, subtitle, icon, selected, expanded, onPress }: {
  title: string; subtitle?: string; icon?: React.ReactNode; selected?: boolean; expanded?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, expanded }}
    onPress={onPress} style={({ pressed }) => [s.row, selected && s.selected, pressed && s.pressed]}>
    {icon ? <View style={s.icon}>{icon}</View> : null}
    <View style={s.rowBody}>
      <Text style={s.name}>{title}</Text>
      {subtitle ? <Text style={s.meta}>{subtitle}</Text> : null}
    </View>
    {selected ? <IconCheck size={18} color={C.accent} /> : <View style={expanded === undefined ? undefined : { transform: [{ rotate: expanded ? '-90deg' : '90deg' }] }}><IconChevron size={16} /></View>}
  </Pressable>;
}

export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor={C.dim} {...props} style={[s.field, props.style]} />;
}

export function TextAction({ title, onPress, danger, label, disabled }: { title: string; onPress: () => void; danger?: boolean; label?: string; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} accessibilityState={{ disabled }}
    onPress={onPress} style={[s.action, label ? s.compactAction : undefined, disabled ? s.pressed : undefined]}>
    <Text style={[s.actionText, danger && { color: C.dangerText }]}>{title}</Text>
  </Pressable>;
}

export function Segmented<T extends string>({ items, value, onChange }: {
  items: ReadonlyArray<{ id: T; label: string }>; value: T; onChange: (value: T) => void;
}) {
  const wrap = items.length > 4;
  return <View style={[s.segment, wrap && s.wrap]} accessibilityRole="tablist">
    {items.map(({ id, label }) => (
      <Pressable key={id} accessibilityRole="tab" accessibilityState={{ selected: id === value }}
        onPress={() => onChange(id)} style={[s.tab, wrap && s.wrappedTab, id === value && s.tabOn]}>
        <Text style={[s.tabText, id === value && { color: C.onLime }]}>{label}</Text>
      </Pressable>
    ))}
  </View>;
}

export const gameStyles = sheet(() => ({
  surface: { backgroundColor: C.surface, borderColor: C.line, borderWidth: 1, borderRadius: R.xl },
  title: { ...TITLE.page, color: C.text, fontSize: 36, lineHeight: 40 },
  heading: { ...TITLE.section, color: C.text },
  meta: { fontFamily: BODY, fontSize: 14, lineHeight: 20, color: C.dim },
  error: { fontFamily: BODY, fontSize: 14, lineHeight: 20, color: C.dangerText },
  content: { paddingHorizontal: S.xl, gap: S.lg, width: '100%', maxWidth: 620, alignSelf: 'center' },
}));

const s = sheet(() => ({
  row: { ...gameStyles.surface, minHeight: 66, flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.md },
  rowBody: { flex: 1, minWidth: 0, gap: 3 },
  selected: { borderColor: C.accent, backgroundColor: C.accentSoft },
  pressed: { opacity: .72 },
  icon: { width: 42, height: 42, borderRadius: R.md, backgroundColor: C.accentSoft, justifyContent: 'center', alignItems: 'center' },
  name: { color: C.text, fontFamily: DISP, fontSize: 16 },
  meta: { ...gameStyles.meta, fontSize: 13, lineHeight: 18 },
  field: { minHeight: HIT, borderRadius: R.md, paddingHorizontal: S.md, borderWidth: 1, borderColor: C.line,
    backgroundColor: C.surface, fontFamily: BODY, fontSize: 16, color: C.text },
  action: { minHeight: HIT, justifyContent: 'center' },
  compactAction: { minWidth: HIT, alignItems: 'center' },
  actionText: { color: C.accent, fontFamily: DISP_MED, fontSize: 14 },
  segment: { flexDirection: 'row', borderRadius: R.lg, backgroundColor: C.surface2, padding: 3, gap: 3 },
  tab: { flex: 1, paddingHorizontal: 3, minHeight: HIT, borderRadius: R.md, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexWrap: 'wrap' },
  wrappedTab: { flexBasis: '22%' },
  tabOn: { backgroundColor: C.lime },
  tabText: { color: C.dim, textAlign: 'center', fontFamily: DISP_MED, fontSize: 12 },
}));
