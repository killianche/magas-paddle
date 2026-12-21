import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, BOLD, DISP_MED, sheet, useTheme } from '../src/theme';
import { api, rub } from '../src/api';
import { useApi, useRefocus } from '../src/useApi';
import { Loading, Failed } from '../src/components/status';
import { IconCalendar, IconCheck, IconArrowRight } from '../src/components/icons';
import { addDays, today, dayMonth, hh, nowHour } from '../src/dates';
import { DateStrip } from '../src/components/booking';
import { CourtPlan, isSingle, isWide } from '../src/components/courtlook';
import { quickSlots, type Choice } from '../src/quickSlots';

export default function Schedule() {
  useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
  const [cardWidth, setCardWidth] = useState(145);
  const [date, setDate] = useState(today);
  const [calendar, setCalendar] = useState(false);
  const [duration, setDuration] = useState(1);
  const [hour, setHour] = useState<number | null>(null);
  const [court, setCourt] = useState('');
  const q = useApi(() => api.grid(date), [date]);
  useRefocus(q.refresh);
  const day = today();
  const grid = q.data?.date === date ? q.data : null;
  const hours = Math.min(duration, grid?.maxHours ?? duration);
  const slots = grid ? quickSlots(grid, hours, day === date ? nowHour() + 1 : 0) : new Map<number, never[]>();
  const times = [...slots.keys()].sort((a,b) => a-b);
  const choices = hour == null ? [] : slots.get(hour) ?? [];
  const selectedIndex = choices.findIndex(c => c.id === court);
  const selected = choices[selectedIndex];
  const reset = () => { setHour(null); setCourt('') };
  const pickDate = (d: string) => { setDate(d); reset(); setCalendar(false) };
  useFocusEffect(useCallback(() => {
    const timer = setInterval(() => {
      if (date < today()) pickDate(today());
      else q.refresh();
    }, 60000);
    return () => clearInterval(timer);
  }, [date, q.refresh]));
  const blocked = !!q.error || q.loading;
  return (
    <View style={s.root}>
      <ScrollView ref={scroll} contentContainerStyle={s.content} refreshControl={
        <RefreshControl refreshing={q.pulling} onRefresh={q.pull} tintColor={C.dim} />}>
        <View style={s.line}>
          {[day, addDays(day, 1)].map((d, i) =>
            <Pick key={d} label={i ? 'Завтра' : 'Сегодня'} on={date === d} press={() => pickDate(d)} />)}
          <Pressable accessibilityRole="button" accessibilityLabel="Календарь"
            accessibilityState={{ expanded: calendar }} onPress={() => setCalendar(!calendar)}
            style={[s.date, (calendar || date > addDays(day, 1)) && s.active]}>
            <IconCalendar color={calendar || date > addDays(day, 1) ? C.onLime : C.text} />
          </Pressable>
        </View>
        {calendar && <View style={s.calendar}><DateStrip date={date} onPick={pickDate} /></View>}
        {q.error ? <Failed message={q.error} onRetry={q.reload} /> :
          !grid || q.loading ? <Loading note="Смотрю расписание" /> :
          <>
            <View style={s.duration}>
              {Array.from({ length: grid.maxHours }, (_, i) => i + 1).map(n =>
                <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: n === hours }}
                  style={[s.length, n === hours && { backgroundColor: C.surface3 }]}
                  onPress={() => { setDuration(n); reset() }}>
                  <Text style={[s.minor, n === hours && { color: C.text }]}>{n} {grid.maxHours > 3 ? 'ч' : n === 1 ? 'час' : 'часа'}</Text>
                </Pressable>)}
            </View>
            <Text style={s.day}>{dayMonth(date)}</Text>
            {!times.length && <Text style={s.note}>{grid.dayOff ? 'Клуб закрыт в этот день.' : 'На эту длительность свободного времени нет.'} Выберите другую дату.</Text>}
            <View style={s.grid}>
              {times.map(h => <Pick key={h} label={hh(h)} on={hour === h} tile press={() => {
                setHour(h);
                const options = slots.get(h)!;
                setCourt(options.length === 1 ? options[0].id : '');
              }} />)}
            </View>
            {hour !== null && !selected && !!court && <Text style={s.note}>Этот корт уже недоступен. Измените выбор.</Text>}
            {hour !== null && choices.length > 0 && <>
              <View key={hour} style={s.heading}
                onLayout={e => scroll.current?.scrollTo({ y: Math.max(0, e.nativeEvent.layout.y - 110), animated: true })}>
                <Text style={s.title}>Корт</Text>
                <Text style={s.minor}>{hh(hour)} – {hh(hour + hours)}</Text>
              </View>
              <View style={s.grid} onLayout={e => setCardWidth(Math.floor((e.nativeEvent.layout.width - 10) / 2))}>
                {choices.map(c => <CourtCard key={c.id} choice={c} width={cardWidth}
                  selected={c.id === court} onPress={() => setCourt(c.id)} />)}
              </View>
            </>}
          </>}
      </ScrollView>
      {!blocked && selected && <View style={{ paddingHorizontal: 21, paddingBottom: insets.bottom + 12 }}
        onLayout={() => {
          // При появлении кнопки нижний ряд иначе частично уходит за край.
          if (Math.floor(selectedIndex / 2) === Math.floor((choices.length - 1) / 2)) {
            scroll.current?.scrollToEnd({ animated: true });
          }
        }}>
        <Pressable accessibilityRole="button" style={s.action}
          onPress={() => router.push({ pathname: '/court', params: {
            id: selected.id, d: date, h: String(hour), hrs: String(hours), review: '1',
          } })}>
          <Text style={s.actionText}>К заявке</Text>
          <View style={s.line}><Text style={s.actionText}>{rub(selected.price)}</Text><IconArrowRight color={C.onLime} /></View>
        </Pressable>
      </View>}
    </View>
  );
}

function CourtCard({ choice, width, selected, onPress }: {
  choice: Choice; width: number; selected: boolean; onPress: () => void;
}) {
  const { name, color, tags } = choice;
  const single = isSingle(tags);
  const wide = isWide(tags);
  const format = single ? 'Одиночный · 1×1' : wide ? 'Ультраширокий' : 'Стандартный';
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected }}
      accessibilityLabel={[name, color?.name, single ? 'Одиночный, один на один' : format].filter(Boolean).join(', ')}
      onPress={onPress} style={({ pressed }) => [s.court, { width },
        selected && { borderColor: C.accent }, pressed && { opacity: 0.82 }]}>
      <View style={s.caption}>
        <Text style={s.name}>{name}</Text>
        {selected && <View style={s.tick}><IconCheck size={13} color={C.onLime} /></View>}
      </View>
      <CourtPlan width={width - 14} color={color} single={single} wide={wide} />
      <Text style={[s.format, width < 151 && { fontSize: 12 }]}>{format}</Text>
    </Pressable>
  );
}

function Pick({ label, on, press, tile }: { label: string; on: boolean; press: () => void; tile?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={press}
    style={({ pressed }) => [s.pick, tile && s.tile, on && s.active, pressed && { opacity: 0.8 }]}>
    <Text style={[s.text, tile && { fontSize: 19 }, on && { color: C.onLime }]}>{label}</Text>
  </Pressable>;
}

const s = sheet(() => ({
  root: { flex: 1, backgroundColor: C.ink },
  content: { padding: 21, paddingBottom: 36 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  date: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.surface2, justifyContent: 'center', alignItems: 'center' },
  calendar: { marginHorizontal: -20, marginTop: 12 },
  duration: { marginTop: 26, borderRadius: 17, backgroundColor: C.surface, flexDirection: 'row', padding: 4 },
  length: { flex: 1, minHeight: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  minor: { fontFamily: DISP_MED, fontSize: 14, color: C.dim },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 30, marginBottom: 17 },
  title: { fontFamily: BOLD, color: C.text, fontSize: 21, letterSpacing: -0.8 },
  note: { color: C.dim, fontFamily: DISP_MED, marginVertical: 12, lineHeight: 21 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  pick: { flex: 1, borderRadius: 16, minHeight: 52, backgroundColor: C.surface2, justifyContent: 'center', alignItems: 'center' },
  tile: { flexBasis: '30.6%', flexGrow: 0, minHeight: 59 },
  day: { color: C.dim, fontFamily: DISP_MED, fontSize: 14, marginTop: 20, marginBottom: 12 },
  court: { alignItems: 'center', paddingVertical: 12, borderRadius: 19, backgroundColor: C.surface,
    borderWidth: 2, borderColor: C.line },
  caption: { alignSelf: 'stretch', paddingHorizontal: 11, flexDirection: 'row',
    justifyContent: 'space-between', gap: 4, minHeight: 24, alignItems: 'center' },
  name: { fontFamily: BOLD, color: C.text, fontSize: 17, flexShrink: 1, letterSpacing: -0.4 },
  tick: { backgroundColor: C.lime, width: 22, height: 22, borderRadius: 11,
    justifyContent: 'center', alignItems: 'center' },
  format: { alignSelf: 'flex-start', paddingHorizontal: 10, color: C.dim,
    fontFamily: DISP_MED, fontSize: 13, letterSpacing: -0.25 },
  text: { fontFamily: BOLD, fontSize: 16, color: C.text, letterSpacing: -0.45 },
  active: { backgroundColor: C.lime },
  action: { minHeight: 59, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, backgroundColor: C.lime },
  actionText: { fontFamily: BOLD, fontSize: 17, color: C.onLime },
}));
