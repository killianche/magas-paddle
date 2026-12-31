import { useState } from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { api, mediaUrl, rub, type ApiGrid } from '../api';
import { addDays, dayMonth, today } from '../dates';
import { withCourtStyle } from '../courtStyle';
import { halls } from '../images';
import { cardRate, panoramaId } from '../courtPanorama';
import { useApi, useRefocus, type Query } from '../useApi';
import { BOLD, C, DISP, MEDIUM, sheet, useTheme } from '../theme';
import { IconArrowRight, IconCalendar, IconChevron } from './icons';
import { DateStrip, DAYS_AHEAD } from './booking';

type Row = ApiGrid['courts'][number];
type Props = {
  schedule: Query<{ grid: ApiGrid; tomorrow: boolean }>;
  catalog: Row[];
  onAll?: (date: string) => void;
  initialDate?: string;
};

function CourtCard({ court, date, pending, dayOff, first }: {
  court: Row; date: string; pending: boolean; dayOff: boolean; first: boolean;
}) {
  const { width, fontScale } = useWindowDimensions();
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const { courtId, name, color, tags, photo } = court;
  const view = panoramaId(courtId, color);
  const custom = photo && photo !== failedPhoto;
  const rate = pending ? null : cardRate(court, dayOff);
  const unavailable = !pending && !rate;
  const status = pending ? 'Расписание' : court.closed ? 'Закрыт' : dayOff ? 'Выходной' : 'Нет мест';
  const label = rate ? (rate.variable ? 'от ' : '') + rub(rate.price) : status;
  const action = unavailable ? 'Другой день' : 'Выбрать';
  const surface = [color?.name, ...(tags ?? [])].filter(Boolean).join('  ·  ');
  const compact = width <= 360;
  const stacked = width < 305 || fontScale > 1.18 || name.length > 12 || surface.length > 26;
  const central = !custom && (view === 'c4' || view === 'c5');
  const open = () => {
    Haptics.selectionAsync();
    router.push({ pathname: '/court', params: { id: courtId, d: date } });
  };

  return (
    <Pressable testID={'panorama-' + courtId} onPress={open} accessibilityRole="button"
      accessibilityLabel={Platform.OS === 'web' ? undefined : [action, name, surface, dayMonth(date), label + (rate ? ' за час' : '')].filter(Boolean).join(', ')}
      style={({pressed}) => [s.card, stacked ? s.stacked : { aspectRatio: first ? 2.17 : 2.25 },
         pressed && { opacity: 0.86 }]}>
      <Image accessible={false} source={custom ? { uri: mediaUrl(photo) } : halls[view]}
        onError={custom ? () => setFailedPhoto(photo) : undefined}
        resizeMode="cover" style={stacked ? s.largePhoto : s.photo} />
      {!stacked && <LinearGradient colors={['rgba(5,7,13,.95)', 'rgba(4,7,11,.77)', 'rgba(6,8,13,.43)', 'rgba(6,8,13,0)']}
        locations={[0, 0.21, 0.35, central ? 0.45 : 0.57]} start={{x:0,y:0.5}} end={{x:1,y:0.5}}
        style={StyleSheet.absoluteFill} />}
      {!stacked && <LinearGradient colors={['rgba(5,9,22,.58)','rgba(5,9,22,0)','rgba(5,9,22,0)']} locations={[0,0.46,1]} end={{x:0,y:0}}
        start={{x:0,y:1}} style={StyleSheet.absoluteFill} />}
      <View style={[s.details, stacked && s.largeDetails]}>
        <Text style={[s.name, compact && s.smallName]}>{name}</Text>
        {!!surface && <View style={s.surface}>
          {color && <View style={[s.dot, { backgroundColor:color.hex }]} />}
          <Text style={[s.meta, compact && { fontSize:11.5 }]}>{surface}</Text>
        </View>}
        <Text style={[s.price, !rate && s.status]}>
          {label}{rate && <Text style={s.unit}> / ч</Text>}
        </Text>
      </View>
      <View style={[s.choose, unavailable && s.alternative, stacked && { marginHorizontal:12 }]}>
        <Text style={s.action}>{action}</Text>
        <View style={s.arrow}><IconArrowRight size={15} color="#080C02" /></View>
      </View>
    </Pressable>
  );
}

export function CourtList({ schedule, catalog, onAll, initialDate }: Props) {
  useTheme();
  const { width } = useWindowDimensions();
  const [calendar, setCalendar] = useState(false);
  const day = today();
  const [picked, setPicked] = useState(() => initialDate && Array.from({length:DAYS_AHEAD},
    (_, i) => addDays(day, i)).find(d => d === initialDate));
  const initial = schedule.data?.grid;
  const date = picked && picked >= day ? picked : initial && initial.date >= day ? initial.date : day;
  // Date changes affect padel only. Keep the home football offer on its original day.
  const other = date !== (initial?.date ?? day) ? date : null;
  const selected = useApi(() => other ? api.grid(other) : Promise.resolve(null), [other],
    other ? 'grid.' + other : undefined);
  useRefocus(() => { if (other) selected.refresh() });
  const active = other ? selected : schedule;
  const data = other ? selected.data : initial;
  const grid = data?.date === date ? data : null;
  const pending = !grid || active.stale || !!active.error;
  const courts = (grid?.courts ?? initial?.courts ?? catalog).filter(c => !c.isFootball);
  const label = date === day ? 'Сегодня' : date === addDays(day, 1) ? 'Завтра' : dayMonth(date);
  const heading = <Text accessibilityRole="header" style={[s.title, width <= 360 && {fontSize:22}]}>Падел-корты</Text>;

  return (
    <View style={s.section}>
      <View style={s.head}>
        {onAll ? <Pressable onPress={() => onAll(date)} accessibilityRole="button" accessibilityLabel="Падел-корты, все корты"
          style={s.all}>{heading}<IconChevron size={16} color={C.dim} /></Pressable> : heading}
        <Pressable testID="court-date" accessibilityRole="button" accessibilityLabel={'Дата игры, ' + label}
          accessibilityState={{ expanded:calendar }} style={s.date} onPress={() => setCalendar(v => !v)}>
          <IconCalendar size={21} color={C.text} />
          <Text style={s.dateText}>{label}</Text>
          <View style={{ transform:[{ rotate:calendar ? '-90deg' : '90deg' }] }}>
            <IconChevron size={16} color={C.text} />
          </View>
        </Pressable>
      </View>
      {calendar && <View style={s.calendar}>
        <DateStrip key={day} date={date} onPick={d => { setPicked(d); setCalendar(false) }} />
      </View>}
      {active.error && (other || !onAll) && <Pressable accessibilityRole="button" style={s.retry} onPress={active.reload}>
        <Text style={s.note}>Не удалось обновить расписание. Повторить</Text>
      </Pressable>}
      {!courts.length && !active.error && <Text style={s.note} accessibilityLiveRegion="polite">
        {pending ? 'Загружаем расписание…' : 'Пока нет доступных кортов'}
      </Text>}
      <View style={s.list}>
        {courts.map((c, i) => <CourtCard key={c.courtId} first={!i} court={withCourtStyle(c)}
          date={date} pending={pending} dayOff={!!grid?.dayOff} />)}
      </View>
    </View>
  );
}

const shadow = { textShadowColor:'#000', textShadowOffset:{width:0,height:1}, textShadowRadius:5 };
const s = sheet(() => ({
  section: { width:'100%', alignSelf:'center', maxWidth:500, marginTop:18 },
  head: { flexDirection:'row', marginHorizontal:16, minHeight:44, marginBottom:5,
    alignItems:'center', flexWrap:'wrap', justifyContent:'space-between' },
  title: { color:C.text, fontFamily:DISP, fontSize:26, letterSpacing:-0.6 },
  all: { minHeight:44, flexDirection:'row', alignItems:'center', gap:4 },
  date: { flexDirection:'row', gap:5, minHeight:44, alignItems:'center' },
  dateText: { color:C.text, fontFamily:MEDIUM, fontSize:14, letterSpacing:-0.25 },
  calendar: { marginBottom:14 },
  note: { marginHorizontal:16, color:C.dim, fontFamily:MEDIUM, fontSize:14 },
  retry: { minHeight:44, justifyContent:'center', marginBottom:8 },
  list: { paddingHorizontal:6, gap:7.5 },
  card: { width:'100%', flexDirection:'row', alignItems:'flex-end', justifyContent:'space-between',
    backgroundColor:'#101117', overflow:'hidden', borderRadius:15, borderWidth:1,
    borderColor:'rgba(255,255,255,.16)', paddingLeft:14, paddingRight:9, paddingVertical:13, gap:6 },
  // Let the four edges size the photo. Yoga subtracts card padding from percentage sizes.
  photo: { ...StyleSheet.absoluteFill, width:'auto', height:'auto' },
  stacked: { flexDirection:'column', paddingTop:0, paddingLeft:0, paddingRight:0, gap:10 },
  largePhoto: { width:'100%', aspectRatio:2.25 },
  largeDetails: { alignSelf:'stretch', flexShrink:0, paddingHorizontal:14 },
  details: { flexShrink:1, alignItems:'flex-start' },
  name: { fontFamily:DISP, color:'#fff', fontSize:26.5, lineHeight:29, letterSpacing:-0.7, ...shadow },
  smallName: { fontSize:23, lineHeight:26 },
  surface: { flexDirection:'row', alignItems:'center', gap:6, marginTop:7, borderRadius:8,
    backgroundColor:'rgba(3,7,18,.46)', boxShadow:'0 0 8px 4px rgba(3,7,18,.46)' },
  dot: { height:11, width:11, borderRadius:6, borderColor:'#FFFFFF33', borderWidth:1 },
  meta: { flexShrink:1, color:'#fff', fontFamily:MEDIUM, fontSize:12, lineHeight:16, letterSpacing:-0.2, ...shadow },
  price: { color:'#fff', fontFamily:BOLD, fontSize:19.5, letterSpacing:-0.5, marginTop:6, ...shadow },
  unit: { fontFamily:MEDIUM, fontSize:16 },
  status: { fontSize:16 },
  choose: { minHeight:30, borderRadius:22, alignItems:'center', flexDirection:'row', paddingLeft:13, paddingRight:9,
    gap:4, backgroundColor:'#D3FF09' },
  alternative: { backgroundColor:'#F4F6F2' },
  action: { color:'#080C02', fontFamily:BOLD, fontSize:13.5, letterSpacing:-0.4 },
  arrow: { transform:[{rotate:'-45deg'}] },
}));
