// Общие части записи: корты и футбольное поле собираются из одних деталей.
//
// Раньше у поля был свой экран со своей логикой, и каждая правка записи
// кортов до него не доходила. Теперь выбор даты, длительности, плитки времени,
// нижняя панель с кнопкой WhatsApp и галерея — здесь, в одном месте.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Text, TextInput, View, useWindowDimensions, type ImageSourcePropType,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, usePathname, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { C, S, HIT, DISP, DISP_MED, EYEBROW, BODY, sheet, R } from '../theme';
import { api, rub, mediaUrl, getToken, ApiError, type ApiCourt, type ApiFreeCoach, type ApiGrid, type ApiHour } from '../api';
import { useApi } from '../useApi';
import { IMG, COURT_PHOTOS } from '../images';
import { panoramaId } from '../courtPanorama';
import { withCourtStyle } from '../courtStyle';
import { IconWhatsApp, IconCheck } from './icons';
import { Gallery } from './gallery';
import { today, addDays, weekdayShort, weekday, dayNumber, dayMonth, hh, plural } from '../dates';
import { BOOKING_NOTE, useClub } from '../club';
import Svg, { Circle, Path } from 'react-native-svg';
import {
  useProfile, fullName, normalizePhone, prettyPhone, saveToken, type Profile,
} from '../profile';

export const DAYS_AHEAD = 14;   // две недели: на прошлых пяти днях нельзя было занять следующие выходные
const COLS = 4;                 // плиток в ряду, как в образце
const GAP = 7;
export const CARD_PAD = 12;

export type Court = ApiGrid['courts'][number];
export type Sel = { courtId: string; hour: number } | null;

/** Ширина плитки: четыре в ряд ровно по полям страницы. Карточек с
 *  внутренними полями больше нет — плитки стоят прямо на фоне экрана. */
export function usePillWidth() {
  const { width } = useWindowDimensions();
  return Math.floor((Math.min(width, 520) - S.xl * 2 - GAP * (COLS - 1)) / COLS);
}

/** Можно ли начать в этот час на выбранную длительность. */
export const canStart = (h: ApiHour, hours: number) => h.status === 'free' && h.maxRun >= hours;

/** Фото площадки: загруженные клубом в админке, иначе временные. */
export function photosOf(c: ApiCourt | undefined, courtId: string): ImageSourcePropType[] {
  if (c?.photos?.length) return c.photos.map(u => ({ uri: mediaUrl(u) }));
  if (c?.isFootball || courtId === 'f1') return [IMG.f1];
  const color = withCourtStyle({ courtId, isFootball: false, color: c?.color }).color;
  return COURT_PHOTOS[panoramaId(courtId, color)];
}

export function useCourtPhotos() {
  const q = useApi(() => api.courts(), [], 'courts.photos');
  return (courtId: string) => photosOf(q.data?.find(x => x.id === courtId), courtId);
}

/* ── Дата ──────────────────────────────────────────────────────────────── */

export function DateStrip({ date, onPick }: { date: string; onPick: (d: string) => void }) {
  const days = useMemo(
    () => Array.from({ length: DAYS_AHEAD }, (_, i) => addDays(today(), i)), []);
  return (
    // flexGrow: 0 — иначе вложенная горизонтальная прокрутка растягивается по высоте
    <ScrollView horizontal showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }} contentContainerStyle={b.days}>
      {days.map(d => {
        const on = date === d;
        return (
          <Pressable key={d} onPress={() => onPick(d)}
            accessibilityRole="button" accessibilityState={{ selected: on }}
            accessibilityLabel={d === today() ? `Сегодня, ${dayMonth(d)}` : `${weekday(d)}, ${dayMonth(d)}`}
            style={[b.day, on && b.dayOn]}>
            <Text style={[b.dayW, on && { color: C.dayOnW }]}>{weekdayShort(d)}</Text>
            <Text style={[b.dayD, on && { color: C.ink }]}>{dayNumber(d)}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ── Шаги ──────────────────────────────────────────────────────────────── */

/** Номер шага и подпись — как в образце: «1 Сколько играем». */
export function Step({ n, title, note }: { n: number; title: string; note?: string }) {
  return (
    <View style={b.step}>
      <View style={b.stepN}><Text style={b.stepNT}>{n}</Text></View>
      <Text style={b.stepT}>{title}</Text>
      {!!note && <Text style={b.stepNote}>— {note}</Text>}
    </View>
  );
}

export function Card({ children }: { children: React.ReactNode }) {
  return <View style={b.card}>{children}</View>;
}

export function Durations({ max, hours, onPick }: {
  max: number; hours: number; onPick: (n: number) => void;
}) {
  return (
    <>
      <View style={b.durRow}>
        {Array.from({ length: max }, (_, i) => i + 1).map(n => {
          const on = hours === n;
          return (
            <Pressable key={n} onPress={() => onPick(n)}
              accessibilityRole="button"
              accessibilityLabel={`${n} ${plural(n, 'час', 'часа', 'часов')}`}
              accessibilityState={{ selected: on }}
              style={({ pressed }) => [b.dur, on && b.durOn, pressed && !on && { opacity: 0.8 }]}>
              <Text style={[b.durT, on && { color: C.onLime }]}>{n} ч</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

/* ── Плитки времени ────────────────────────────────────────────────────── */

/** Подряд идущие часы с одной ценой — одна группа под заголовком «2 000 ₽».
 *  Особая цена (скажем, дороже в выходные) сама встанет отдельной группой. */
function bands(hs: ApiHour[]) {
  const out: { price: number; hours: ApiHour[] }[] = [];
  for (const h of hs) {
    const last = out[out.length - 1];
    if (last && last.price === h.price
        && last.hours[last.hours.length - 1].hour === h.hour - 1) last.hours.push(h);
    else out.push({ price: h.price, hours: [h] });
  }
  return out;
}

export function Slots({ court, hours, sel, pillW, onPick, dayOff }: {
  court: Court; hours: number; sel: Sel; pillW: number;
  onPick: (courtId: string, h: ApiHour) => void;
  /** Клуб в этот день не работает. */
  dayOff?: boolean;
}) {
  // Прошедшие часы не показываем: занять их нельзя
  const live = court.hours.filter(h => h.status !== 'past');
  if (dayOff) return <Text style={b.note}>В этот день клуб не работает</Text>;
  if (court.closed) return <Text style={b.note}>Закрыто — записаться нельзя</Text>;
  if (live.length === 0) return <Text style={b.note}>На этот день время закончилось</Text>;

  return (
    <>
      {bands(live).map(band => (
        <View key={band.hours[0].hour} style={b.part}>
          <Text style={b.partT}>{rub(band.price)}</Text>
          <View style={b.pills}>
            {band.hours.map(h => {
              const ok = canStart(h, hours);
              const on = !!sel && sel.courtId === court.courtId && sel.hour === h.hour;
              const covered = !!sel && sel.courtId === court.courtId
                && h.hour > sel.hour && h.hour < sel.hour + hours;
              const busy = h.status !== 'free';
              // Все часы брони подсвечены одинаково — одним блоком, а не
              // «первый залит, остальные обведены»: так видно, что взято
              // именно три часа подряд.
              const picked = on || covered;
              return (
                <Pressable key={h.hour} disabled={!ok} onPress={() => onPick(court.courtId, h)}
                  accessibilityRole="button"
                  accessibilityLabel={`${court.name}, ${hh(h.hour)}, ${
                    picked ? 'входит в бронь' : ok ? 'свободно' : busy ? 'занято' : 'не хватает времени'}`}
                  accessibilityState={{ selected: picked, disabled: !ok }}
                  style={({ pressed }) => [b.pill, { width: pillW },
                    busy ? b.pillBusy : ok ? b.pillFree : b.pillShort,
                    picked && b.pillOn,
                    pressed && ok && !picked && { opacity: 0.8 }]}>
                  <Text style={[b.pillT, busy ? b.pillTBusy : ok ? null : b.pillTShort,
                    picked && { color: C.onLime }]}>
                    {hh(h.hour)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </>
  );
}

/* ── Бронь: текст, WhatsApp, заявка ────────────────────────────────────── */

export type Booking = ReturnType<typeof useBooking>;

/** Всё про отправку брони: сумма, предоплата, сообщение в WhatsApp, заявка.
 *
 *  Заявка всегда заводится в приложении на конкретного человека: иначе её не
 *  к кому привязать — ни истории, ни «Моих записей», ни уведомления, когда
 *  менеджер подтвердит. Записывается только вошедший: заявка привязана
 *  к аккаунту, и чужой номер занять нельзя (решение заказчика 17.09.2026).
 *  Без аккаунта отправляем на вход и возвращаем обратно на этот же экран. */
export function useBooking({ date, hours, sel, court, onTaken, picked0 }: {
  date: string; hours: number; sel: Sel; court: Court | null; onTaken: () => void;
  /** Прокат, отмеченный до ухода на вход, — возвращаем его в корзину. */
  picked0?: Map<number, number>;
}) {
  const club = useClub();
  const { profile, save } = useProfile();
  const [sending, setSending] = useState(false);
  // Состояние «отправляем» доходит до кнопки только со следующей отрисовкой:
  // два быстрых нажатия успевали отправить две заявки. Замок — сразу
  const sendingNow = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Тренер, выбранный галочкой «Играть с тренером» под выбранным временем
  const [coach, setCoach] = useState<ApiFreeCoach | null>(null);
  const [family, setFamily] = useState(false);
  // Прокат и мячи, отмеченные при записи: id товара → сколько
  const [picked, setPicked] = useState<Map<number, number>>(() => picked0 ?? new Map());
  // Сумма проката — из самой корзины и цен. Раньше она жила отдельно и
  // обновлялась только по нажатию: после входа корзина возвращалась, а сумма
  // была 0 — итог и предоплата без проката, в WhatsApp уходила меньшая цена
  // (аудит 15.10.2026). Тот же запрос, что в GoodsPick: общий кэш
  const goodsList = useApi(() => api.goods(), [], 'goods').data ?? [];
  const goodsSum = useMemo(() => goodsList.reduce(
    (acc, g) => acc + g.price * (picked.get(g.id) ?? 0), 0), [goodsList, picked]);
  const path = usePathname();
  const params = useLocalSearchParams<{ id?: string; review?: string }>();
  // Что человек уже выбрал — чтобы вернуть это после входа
  const restore = { date, hours, sel, picked };

  // Цена складывается по часам: утро и вечер стоят по-разному
  const courtPrice = useMemo(() => {
    if (!court || !sel) return 0;
    let sum = 0;
    for (let h = sel.hour; h < sel.hour + hours; h++) {
      sum += court.hours.find(x => x.hour === h)?.price ?? 0;
    }
    return sum;
  }, [court, sel, hours]);
  // С тренером, у которого корт входит в цену, за корт отдельно не берут —
  // так же это считает сервер
  const courtDue = coach && !coach.courtExtra ? 0 : courtPrice;
  // Прокат и мячи — часть счёта брони («оплатите вместе с кортом»), поэтому
  // входят и в крупную сумму, и в предоплату: иначе число наверху не сходилось
  // со строками под ним
  const total = courtDue + (coach?.total ?? 0) + goodsSum;
  // Округляем до рубля вверх — так менеджеру называть сумму проще
  const prepay = Math.ceil(total * club.prepayPercent / 100 / 100) * 100;

  /** Сразу к делу, без приветствия — так попросил заказчик. Клуб может
   *  поменять формулировку в админке; подстановки: {корт} {дата} {время}
   *  {часы} {цена}. Имя и номер заявки добавляются сами. */
  const message = (who: Profile | null, bookingId?: number, clientId?: number) => {
    if (!sel || !court) return '';
    const tpl = club.waTemplate?.trim()
      || 'Хочу забронировать {корт} на {дата}, {время} ({часы}), {цена}.';
    const lines = [tpl
      .replace(/\{корт\}/g, court.name)
      .replace(/\{дата\}/g, dayMonth(date))
      .replace(/\{время\}/g, `${hh(sel.hour)} → ${hh(sel.hour + hours)}`)
      .replace(/\{часы\}/g, `${hours} ${plural(hours, 'час', 'часа', 'часов')}`)
      .replace(/\{цена\}/g, rub(total))];
    if (coach) lines.push(`Хочу играть с тренером: ${[coach.name, coach.surname].filter(Boolean).join(' ')}.`);
    // Кто: имя и ID аккаунта, без телефона — заказчик попросил. Номер
    // менеджер и так видит в WhatsApp, а по ID находит человека в админке.
    if (who) {
      lines.push(`Меня зовут ${fullName(who)}.`);
      const id = clientId ?? who.id;
      if (id) lines.push(`ID ${id}.`);
    }
    if (bookingId) lines.push(`Заявка №${bookingId} в приложении.`);
    return lines.join('\n');
  };

  const openWhatsApp = async (text: string) => {
    const digits = (club.whatsapp ?? '').replace(/\D/g, '');
    try { await Linking.openURL(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`) }
    catch {
      const msg = 'Не получилось открыть WhatsApp. Напишите менеджеру вручную.';
      Platform.OS === 'web' ? alert(msg) : Alert.alert('WhatsApp', msg);
    }
  };

  const toForm = () => {
    if (!sel || !court) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Прокат и мячи из корзины идут с заявкой: раньше на этом пути они
    // молча терялись, и в заявку уходил один корт
    const it = [...picked].map(([id, n]) => `${id}:${n}`).join(',');
    router.push({ pathname: '/book', params: {
      courtId: sel.courtId, name: court.name, date,
      hour: String(sel.hour), hours: String(hours), price: String(courtPrice),
      family: family ? '1' : '', it } });
  };

  // На случай, если номер WhatsApp в админке сотрут: кнопка не мёртвая, а
  // предлагает отправить заявку через приложение.
  const stub = () => {
    const title = 'WhatsApp клуба скоро подключим';
    const text = 'Пока можно отправить заявку через приложение — менеджер увидит её и свяжется с вами.';
    if (Platform.OS === 'web') { if (confirm(`${title}\n\n${text}`)) toForm(); return }
    Alert.alert(title, text, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Отправить заявку', onPress: toForm },
    ]);
  };

  /** Куда вернуться после входа: этот же экран и тот же выбор.
   *
   *  Раньше сюда уходил только номер корта. Человек выбирал день, час,
   *  длительность, добавлял ракетку — и возвращался после регистрации на
   *  пустой экран: дата сброшена на сегодня, час и корзина пусты. Всё заново,
   *  и ровно в этом месте бросали. */
  const backHere = () => {
    const q = new URLSearchParams();
    if (params.review === '1') q.set('review', '1');
    if (params.id) q.set('id', String(params.id));
    q.set('d', restore.date);
    q.set('hrs', String(restore.hours));
    if (restore.sel) q.set('h', String(restore.sel.hour));
    const items = [...restore.picked].map(([id, n]) => `${id}:${n}`).join(',');
    if (items) q.set('it', items);
    return `${path}?${q.toString()}`;
  };

  const bookInWhatsApp = async (who: Profile | null = profile) => {
    if (!sel || !court || sending || sendingNow.current) return;
    if (!who || !getToken()) {
      router.push({ pathname: '/account', params: { next: backHere() } });
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setProblem(null);
    sendingNow.current = true;
    setSending(true);
    try {
      const res = await api.book({
        courtId: sel.courtId, date, hour: sel.hour, hours,
        name: who.name, surname: who.surname, phone: who.phone, whatsapp: who.whatsapp,
        coachId: coach?.id, family,
        items: [...picked].map(([productId, qty]) => ({ productId, qty })),
      });
      // ID аккаунта становится известен с первой заявкой — запоминаем
      if (res.clientId && who.id !== res.clientId) await save({ ...who, id: res.clientId });
      await openWhatsApp(message(who, res.id, res.clientId));
      // Вернётся из WhatsApp — увидит, что заявка принята и что дальше
      router.replace({ pathname: '/sent', params: {
        id: String(res.id), name: res.courtName, date,
        hour: String(sel.hour), hours: String(hours), price: String(res.price),
        holdUntil: res.holdUntil ?? '' } });
    } catch (e) {
      if (e instanceof ApiError && e.code === 'coach_busy') {
        setCoach(null);
        setProblem(`${e.message}. Выберите другого тренера или запишитесь без него.`);
      } else if (e instanceof ApiError && e.code === 'slot_taken') {
        setProblem('Это время только что заняли. Выберите другое.');
        onTaken();
      } else {
        setProblem(e instanceof ApiError ? e.message : 'Не получилось отправить заявку.');
      }
    } finally {
      sendingNow.current = false;
      setSending(false);
    }
  };

  return {
    total, courtDue, courtPrice, coach, setCoach, family, setFamily, picked, setPicked, goodsSum,
    sending, prepay, problem, setProblem,
    submit: () => { club.whatsapp ? bookInWhatsApp() : stub() },
    prepayPercent: club.prepayPercent,
  };
}

/** Панель выбранного времени: где, когда, сколько, сколько внести сейчас. */
export function BookingSheet({ court, date, sel, hours, booking }: {
  court: Court; date: string; sel: NonNullable<Sel>; hours: number;
  booking: Booking;
}) {
  const insets = useSafeAreaInsets();
  const club = useClub();
  return (
    <View style={[b.sheet, { paddingBottom: insets.bottom + 12 }]}>
      <View style={b.sumRow}>
        <Text style={b.sumL}>{court.name} · {dayMonth(date)}</Text>
        <Text style={b.sumR}>
          {hh(sel.hour)} → {hh(sel.hour + hours)} · <Text style={{ color: C.accent }}>{rub(booking.total)}</Text>
        </Text>
      </View>
      {!!booking.coach && (
        <>
          <View style={[b.sumRow, b.sumRow2]}>
            <Text style={b.prepayL}>
              {booking.courtDue ? `Корт, ${hours} ${plural(hours, 'час', 'часа', 'часов')}` : 'Корт входит в тренировку'}
            </Text>
            <Text style={b.prepayR}>{booking.courtDue ? rub(booking.courtDue) : '0 ₽'}</Text>
          </View>
          <View style={[b.sumRow, b.sumRow2]}>
            <Text style={b.prepayL}>Тренер {booking.coach.name}</Text>
            <Text style={b.prepayR}>{rub(booking.coach.total)}</Text>
          </View>
        </>
      )}
      {booking.goodsSum > 0 && (
        <View style={[b.sumRow, b.sumRow2]}>
          <Text style={b.prepayL}>Ракетки и мячи</Text>
          <Text style={b.prepayR}>{rub(booking.goodsSum)}</Text>
        </View>
      )}
      <View style={[b.sumRow, b.sumRow2]}>
        <Text style={b.prepayL}>Предоплата {booking.prepayPercent} %</Text>
        <Text style={b.prepayR}>{rub(booking.prepay)}</Text>
      </View>

      {/* Что входит в бронь — тихой строкой со значком, не подсказкой поверх.
          Для поля про ракетки говорить нечего, там строки нет. Ссылку «Цены на
          прокат и мячи» заказчик попросил убрать: цены есть внизу главной. */}
      {!court.isFootball && (
        <View style={b.incl}>
          <PadelMark />
          <Text style={[b.inclT, { flex: 1 }]}>{club.bookingNote?.trim() || BOOKING_NOTE}</Text>
        </View>
      )}

      {!!booking.problem && <Text style={b.problem}>{booking.problem}</Text>}

      <Pressable onPress={booking.submit} disabled={booking.sending}
        accessibilityRole="button" accessibilityLabel="Забронировать в WhatsApp"
        style={({ pressed }) => [b.wa, (pressed || booking.sending) && { opacity: 0.85 }]}>
        <IconWhatsApp size={20} color={C.onWa} />
        <Text style={b.waT}>{booking.sending ? 'Минуту…' : 'Забронировать в WhatsApp'}</Text>
      </Pressable>

    </View>
  );
}

/** Галочка «Семейный»: корт готовят закрытым. Стоит рядом с выбором тренера,
 *  под выбранным временем, а не в нижней панели (заказчик, 04.10.2026). */
export function FamilyPick({ on, onToggle }: { on: boolean; onToggle: (v: boolean) => void }) {
  return (
    <Pressable onPress={() => { Haptics.selectionAsync(); onToggle(!on) }}
      accessibilityRole="checkbox" accessibilityState={{ checked: on }}
      style={({ pressed }) => [b.fam, pressed && { opacity: 0.85 }]}>
      <View style={[b.famBox, on && b.famBoxOn]}>
        {on && <IconCheck size={13} color={C.onLime} />}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={b.famT}>Семейный</Text>
        <Text style={b.famS}>Корт закроют от посторонних глаз. Без доплаты.</Text>
      </View>
    </Pressable>
  );
}

/** Ракетка и мяч — значок к строке «что входит в бронь». */
function PadelMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={C.dim}
      strokeWidth={1.6} strokeLinecap="round">
      {/* Голова ракетки с отверстиями, ручка по диагонали, рядом мяч */}
      <Circle cx={9} cy={9} r={6} />
      <Path d="M13.3 13.3 19.5 19.5" strokeWidth={2.6} />
      <Circle cx={7} cy={7.6} r={0.7} fill={C.dim} stroke="none" />
      <Circle cx={10.4} cy={6.8} r={0.7} fill={C.dim} stroke="none" />
      <Circle cx={8} cy={10.8} r={0.7} fill={C.dim} stroke="none" />
      <Circle cx={11.2} cy={10.1} r={0.7} fill={C.dim} stroke="none" />
      <Circle cx={19.2} cy={5.4} r={2.4} />
    </Svg>
  );
}

/* ── Галерея на весь экран ─────────────────────────────────────────────── */

/** Фото площадки поверх экрана: листаются пальцем, одна кнопка — «Закрыть». */
export function GalleryModal({ title, photos, onClose }: {
  title: string | null; photos: ImageSourcePropType[]; onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  return (
    <Modal visible={!!title} transparent animationType="fade" onRequestClose={onClose}
      statusBarTranslucent>
      <View style={[b.galBack, { paddingTop: insets.top + 14, paddingBottom: insets.bottom + 16 }]}>
        <Text style={b.galT}>{title}</Text>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          {!!title && <Gallery photos={photos} height={Math.round(width * 0.8)} />}
        </View>
        <Pressable onPress={onClose} accessibilityRole="button"
          style={({ pressed }) => [b.galClose, pressed && { opacity: 0.8 }]}>
          <Text style={b.galCloseT}>Закрыть</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const b = sheet(() => ({
  days: { flexDirection: 'row', alignItems: 'flex-start', gap: 6,
    paddingHorizontal: S.xl, paddingTop: 12 },
  // 58, а не 52: «СЕГОДНЯ» не влезало и обрезалось — заметно было на белой
  // плашке выбранного дня
  day: { width: 58, height: 52, borderWidth: 1, borderColor: C.line,
    backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center', borderRadius: R.md },
  dayOn: { backgroundColor: C.text, borderColor: C.text },
  dayW: { ...EYEBROW, fontSize: 11, letterSpacing: 0.2, color: C.dim2 },
  dayD: { color: C.text, fontFamily: DISP, fontSize: 18, letterSpacing: -0.8, marginTop: 2 },

  step: { flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap',
    paddingHorizontal: S.xl, marginTop: 22, marginBottom: 10 },
  stepN: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.lime,
    alignItems: 'center', justifyContent: 'center' },
  stepNT: { color: C.onLime, fontFamily: DISP, fontSize: 12 },
  stepT: { ...EYEBROW, color: C.text, fontSize: 12, letterSpacing: 1.4 },
  stepNote: { fontFamily: BODY, color: C.dim2, fontSize: 12 },

  // Без фона и рамки: заказчик просил убрать лишние заливки
  card: { marginHorizontal: S.xl, marginBottom: 10 },

  durRow: { flexDirection: 'row', gap: GAP },
  dur: { flex: 1, minHeight: HIT, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.lineStrong, backgroundColor: C.ink2, borderRadius: R.md },
  durOn: { backgroundColor: C.lime, borderColor: C.lime },
  durT: { color: C.text, fontFamily: DISP, fontSize: 15, letterSpacing: -0.3 },
  durHint: { fontFamily: BODY, color: C.dim, fontSize: 12.5, lineHeight: 18,
    marginTop: 10, textAlign: 'center' },

  note: { fontFamily: BODY, color: C.dim, fontSize: 13.5, paddingVertical: 12 },
  part: { marginTop: 8 },
  partT: { color: C.text, fontFamily: DISP, fontSize: 16, letterSpacing: -0.4,
    fontVariant: ['tabular-nums'], marginBottom: 8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  pill: { height: HIT, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
    borderRadius: R.md },
  // Плитки без заливки: свободную выделяет рамка, занятую — цвет цифр
  pillFree: { backgroundColor: 'transparent', borderColor: C.accentLine },
  pillBusy: { backgroundColor: 'transparent', borderColor: C.busyLine },
  pillShort: { backgroundColor: 'transparent', borderColor: C.line, borderStyle: 'dashed' },
  pillOn: { backgroundColor: C.lime, borderColor: C.lime, borderStyle: 'solid' },
  pillT: { color: C.text, fontFamily: DISP, fontSize: 14, letterSpacing: -0.3,
    fontVariant: ['tabular-nums'] },
  pillTBusy: { color: C.busyText },
  pillTShort: { color: C.dim2 },

  // Панель снизу — со скруглёнными верхними углами, как лист в iOS
  sheet: { paddingHorizontal: S.xl, paddingTop: 16, backgroundColor: C.sheet,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineStrong,
    borderTopLeftRadius: R.xl + 4, borderTopRightRadius: R.xl + 4 },
  sumRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 10, marginBottom: 8 },
  sumRow2: { marginBottom: 14, paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
  // Время и цена — одной строкой всегда; длинное название площадки
  // («Футбольное поле · 12 сентября») переносится слева, не ломая их
  sumL: { ...EYEBROW, color: C.dim, fontSize: 11, letterSpacing: 1, flex: 1 },
  sumR: { color: C.text, fontFamily: DISP, fontSize: 15, letterSpacing: -0.3,
    fontVariant: ['tabular-nums'], flexShrink: 0 },
  prepayL: { fontFamily: DISP_MED, color: C.text, fontSize: 14 },
  prepayR: { fontFamily: DISP, color: C.accent, fontSize: 16, letterSpacing: -0.4,
    fontVariant: ['tabular-nums'] },
  problem: { fontFamily: BODY, color: C.dangerText, fontSize: 13, lineHeight: 18, marginBottom: 10 },
  fam: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: HIT + 6,
    marginHorizontal: S.xl, marginTop: 6, marginBottom: 4, borderRadius: R.xl,
    borderWidth: 1, borderColor: C.line, backgroundColor: C.surface },
  famBox: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, borderColor: C.lineStrong,
    alignItems: 'center', justifyContent: 'center' },
  famBoxOn: { backgroundColor: C.lime, borderColor: C.lime },
  famT: { fontFamily: DISP_MED, color: C.text, fontSize: 15.5 },
  famS: { fontFamily: BODY, color: C.dim2, fontSize: 12.5, marginTop: 2 },
  incl: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: -4, marginBottom: 12 },
  inclT: { fontFamily: BODY, color: C.dim, fontSize: 12, lineHeight: 16 },
  wa: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: C.wa, minHeight: 52, borderRadius: R.lg },
  waT: { color: C.onWa, fontFamily: DISP, fontSize: 14, letterSpacing: 0.4,
    textTransform: 'uppercase' },
  clear: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 14, marginTop: 2,
    minHeight: HIT, justifyContent: 'center' },
  clearT: { fontFamily: BODY, color: C.dim, fontSize: 13.5, textDecorationLine: 'underline' },

  // Сплошной фон: сквозь полупрозрачный просвечивали плитки записи
  galBack: { flex: 1, backgroundColor: C.ink },

  whoBack: { flex: 1, backgroundColor: C.scrim },
  who: { backgroundColor: C.ink2, paddingHorizontal: S.xl, paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineStrong,
    borderTopLeftRadius: R.xl + 4, borderTopRightRadius: R.xl + 4 },
  whoT: { color: C.text, fontFamily: DISP, fontSize: 22, letterSpacing: -0.6,
    textTransform: 'uppercase' },
  whoP: { fontFamily: BODY, color: C.dim, fontSize: 14, lineHeight: 20, marginTop: 6 },
  whoL: { ...EYEBROW, color: C.dim2, marginTop: 16, marginBottom: 8 },
  whoIn: { borderWidth: 1, borderColor: C.lineStrong, backgroundColor: C.ink,
    paddingVertical: 14, paddingHorizontal: 14, minHeight: 52, borderRadius: R.md,
    color: C.text, fontFamily: BODY, fontSize: 16 },
  waOff: { backgroundColor: C.off },
  galT: { color: C.text, fontFamily: DISP, fontSize: 20, letterSpacing: -0.5,
    textTransform: 'uppercase', paddingHorizontal: S.xl },
  galClose: { marginHorizontal: S.xl, minHeight: 50, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.lineStrong, backgroundColor: C.surface, borderRadius: R.lg },
  galCloseT: { color: C.text, fontFamily: DISP_MED, fontSize: 12, letterSpacing: 1.4,
    textTransform: 'uppercase' },
}));
