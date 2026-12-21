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
import { quickSlots } from '../src/quickSlots';

export default function Schedule() {
  useTheme();
  const insets = useSafeAreaInsets();
  const scroll = useRef<ScrollView>(null);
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
  const selected = choices.find(c => c.id === court);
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
            <View style={s.heading}><Text style={s.title}>Время</Text><Text style={s.minor}>{dayMonth(date)}</Text></View>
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
              <View onLayout={() => scroll.current?.scrollToEnd({ animated: true })} style={s.heading}><Text style={s.title}>Корт</Text></View>
              <View style={s.grid}>
                {choices.map(c => <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={c.name}
                  accessibilityState={{ selected: c.id === court }} onPress={() => setCourt(c.id)}
                  style={[s.court, c.id === court && { borderColor: C.accent }]}>
                  {c.id === court && <IconCheck color={C.accent} />}
                  <Text style={[s.text, { flexShrink: 1 }, c.id === court && { color: C.accent }]}>
                    {c.name.replace(/^Корт\s+(\d+)$/i, '№ $1')}
                  </Text>
                </Pressable>)}
              </View>
            </>}
          </>}
      </ScrollView>
      {!blocked && selected && <View style={{ paddingHorizontal: 21, paddingBottom: insets.bottom + 12 }}>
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
  court: { flexGrow: 1, flexBasis: '46%', flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center',
    minHeight: 55, padding: 8, borderRadius: 17, backgroundColor: C.surface2, borderWidth: 1.5, borderColor: 'transparent' },
  text: { fontFamily: BOLD, fontSize: 16, color: C.text, letterSpacing: -0.45 },
  active: { backgroundColor: C.lime },
  action: { minHeight: 59, borderRadius: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, backgroundColor: C.lime },
  actionText: { fontFamily: BOLD, fontSize: 17, color: C.onLime },
}));
