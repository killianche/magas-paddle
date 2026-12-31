import { CourtRain } from '../../src/components/CourtRain';
// Главная — витрина клуба на живых данных.
//
import { useCallback, useEffect, useState } from 'react';
import { useHomeCover } from '../../src/useHomeCover';
import {
  Animated, Text, View, Pressable, StyleSheet, Image,
  useWindowDimensions, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { C, R, S, HIT, DISP, DISP_MED, TITLE, BODY, BOLD, MEDIUM, EYEBROW, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { api, rub, mediaUrl, type ApiBooking, type ApiGrid } from '../../src/api';
import { useApi, useRefocus } from '../../src/useApi';
import { useProfile, initials, isSignedIn, loadProfile } from '../../src/profile';
import { loadGuest } from '../../src/guest';
import { CLUB, loadClub, useClub } from '../../src/club';
import { IMG } from '../../src/images';
import { IconChevron, IconBell, IconAccount, IconArrowRight } from '../../src/components/icons';
import { bookingState, isUpcoming, StateIcon } from '../../src/components/bookingstate';
import { ClubBlock } from '../../src/components/clubblock';
import { CourtList } from '../../src/components/courtList';
import { ResultsBanner, coverOf } from '../../src/components/results';
import { useTopScrim } from '../../src/components/topscrim';
import { HeroPhoto, useHeroMotion } from '../../src/components/herophoto';
import { addDays, today, hh, plural, dayMonth, dateOfIso, hourOfIso } from '../../src/dates';
import { upcomingGrid } from '../../src/upcoming';

/** Поверх фотографии текст всегда светлый — в любой теме оформления. */
const ON_PHOTO = '#F5F8F2';

export default function Home() {
  // Вход при запуске: приложение открывается экраном номера, как в крупных
  // сервисах. Отказавшемуся («Посмотреть без входа») больше не напоминаем —
  // смотреть цены и часы можно и без аккаунта.
  useEffect(() => {
    let alive = true;
    (async () => {
      await loadProfile();
      if (!alive || isSignedIn()) return;
      await loadClub();            // настройки клуба могли ещё не приехать
      if (!alive || !CLUB.phoneGate) return;
      if (await loadGuest()) return;
      if (alive) router.replace('/account?gate=1');
    })();
    return () => { alive = false };
  }, []);

  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { profile } = useProfile();
  const club = useClub();
  const phone = profile?.phone;
  const scrim = useTopScrim();
  // Экран входа не перекрывает главную: человек вошёл, выбрал «без входа»
  // или клуб вход при запуске не требует. Нужно живому фото, чтобы въезд
  // не проиграл невидимым за экраном входа. Проверяем на каждом возвращении:
  // гость, нажавший «Посмотреть без входа», приходит на уже открытую главную
  const [gateClear, setGateClear] = useState(false);
  useFocusEffect(useCallback(() => {
    let alive = true;
    (async () => {
      await loadProfile();
      if (isSignedIn()) { if (alive) setGateClear(true); return }
      await loadClub();
      if (!CLUB.phoneGate || await loadGuest()) { if (alive) setGateClear(true) }
    })();
    return () => { alive = false };
  }, []));
  useTheme();
  const cover = useHomeCover();
  const [focused, setFocused] = useState(true);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false) }, []));
  // Живое фото: въезд при открытии, «камера» и параллакс при прокрутке
  const motion = useHeroMotion(gateClear && focused);

  // Непрочитанные уведомления: отдельным лёгким запросом, чтобы главная не
  // ждала его и рисовалась сразу.
  const notes = useApi(
    () => phone ? api.notifications(phone) : Promise.resolve({ items: [], unread: 0 }),
    [phone], phone ? `notes.${phone}` : undefined);
  const unread = notes.data?.unread ?? 0;

  // Расписание не должно ждать личные записи, тарифы или турниры.
  const q = useApi(upcomingGrid, [], `schedule.${today()}`);
  const tariffs = useApi(api.prices, [], 'home.prices');
  const events = useApi(() => api.tournaments(phone), [phone], `home.events.${phone ?? 'guest'}`);
  const mineQuery = useApi(
    () => phone ? api.myBookings(phone) : Promise.resolve([] as ApiBooking[]),
    [phone], phone ? `home.mine.${phone}` : undefined);
  const refreshOther = () => {
    tariffs.refresh(); events.refresh(); mineQuery.refresh(); notes.refresh();
  };
  useRefocus(() => { q.refresh(); refreshOther() });

  const grid = q.data?.grid ?? null;
  const tournaments = events.data ?? [];
  const banner = club.showTournaments ? tournaments.find(t => t.bannerOn) : undefined;
  const bookings = phone ? mineQuery.data ?? [] : [];
  const waiting = !q.data && !q.error;
  // Вечером расписание переключается на ближайший день.
  const tomorrow = q.data?.tomorrow ?? false;
  const day = tomorrow ? 'завтра' : 'сегодня';
  // Первый экран — одна большая фотография, кнопки внизу неё
  const heroH = Math.max(440, Math.min(height * 0.72, 670));
  // Карточки поля и турнира крупные, почти квадратные: заказчик просил,
  // чтобы фотографию было видно
  const bigCardH = Math.round(Math.min(Math.min(width, 520) - S.xl * 2, 480) * 0.92);
  const courts = grid?.courts ?? [];
  // Названия и фото доступны и без сетки. В этом состоянии не показываем
  // цены, занятость и свободные часы до подтверждения сервером.
  const catalog: ApiGrid['courts'] = (tariffs.data?.courts ?? [])
    .filter(c => !c.isFootball)
    .map(c => ({ courtId: c.id, name: c.name, isFootball: false, closed: false, photo: null, hours: [] }));
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!waiting) { setSlow(false); return }
    const timer = setTimeout(() => setSlow(true), 3500);
    return () => clearTimeout(timer);
  }, [waiting]);
  const pitch = courts.find(c => c.isFootball) ?? null;
  const pitchFree = pitch?.hours.filter(h => h.status === 'free') ?? [];
  const pitchPrice = pitch?.hours.find(h => h.status === 'free')?.price
    ?? pitch?.hours.find(h => h.hour >= (grid?.morningUntil ?? 13))?.price ?? 0;

  // Клуб выключил турниры в админке — вкладки нет, и на главной о них молчим:
  // иначе ссылка «все турниры» вела на спрятанную вкладку
  const tourn = !club.showTournaments ? undefined
    : tournaments.find(t => t.state === 'open') ?? tournaments.find(t => t.state === 'soon');
  // Только то, что ещё впереди: просроченную заявку показывать «ждёт
  // подтверждения» нельзя — внутри она значится как несостоявшаяся
  const mine = bookings.filter(isUpcoming)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const mineDate = mine.length ? dateOfIso(mine[0].startsAt) : '';
  const mineDay = !mineDate ? '' : mineDate === today() ? 'Сегодня'
    : mineDate === addDays(today(), 1) ? 'Завтра' : dayMonth(mineDate);
  const mineState = mine.length > 0 ? bookingState(mine[0]) : null;
  const entered = tournaments.filter(t => t.entered);

  const go = (path: string, params?: Record<string, string>) => {
    Haptics.selectionAsync();
    router.push(params ? { pathname: path as never, params } : (path as never));
  };

  return (
    <View style={st.root}>
    <Animated.ScrollView testID="home-feed" style={st.root} contentContainerStyle={{ paddingBottom: TAB_SPACE }}
      showsVerticalScrollIndicator={false}
      onScroll={scrim.onScroll} scrollEventThrottle={scrim.scrollEventThrottle}
      refreshControl={<RefreshControl refreshing={q.pulling} onRefresh={() => { q.pull(); refreshOther() }} tintColor={C.dim} />}>

      {/* Большая фотография клуба: сверху марка и кнопки аккаунта, внизу —
          две кнопки записи. Больше на первом экране ничего нет. */}
      <View style={[st.hero, { height: heroH }]}>
        {cover && <HeroPhoto source={cover.source} height={heroH} scrollY={scrim.scrollY}
          intro={motion.intro} calm={motion.calm} onReady={motion.start} />}
        {cover?.rain && !motion.calm && <CourtRain/>}
        {/* Затемнение сверху и снизу: марка и кнопки белые, а фото бывает
            светлым — на нём белое иначе не читается */}
        {/* Затемнение мягче прежнего: по референсу фото должно читаться
            целиком, марке сверху хватает лёгкой тени, кнопкам снизу — плотнее */}
        <LinearGradient
          colors={['rgba(2,7,5,.62)', 'rgba(2,7,5,.18)', 'rgba(2,7,5,0)', 'rgba(2,7,5,.55)']}
          locations={[0, 0.2, 0.55, 1]} style={st.fill} />

        <Animated.View style={[st.heroActions, motion.actionsStyle]}>
          <Pressable accessibilityRole="button" onPress={() => go('/schedule')}
            style={({ pressed }) => [st.primary, pressed && { opacity: 0.8 }]}>
            <Text style={st.primaryText}>Забронировать корт</Text>
            <IconArrowRight size={20} color={C.onLime} />
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {club.showFootball && <Secondary title="Мини-футбол" onPress={() => go('/football')} />}
            {club.coachesOn &&
              <Secondary title="С тренером" onPress={() => go('/coaches')} />}
          </View>
        </Animated.View>
      </View>

      {(!!q.error || slow) && (
        <Pressable onPress={q.reload} accessibilityRole="button"
          style={({ pressed }) => [st.offline, pressed && { opacity: 0.8 }]}>
          <Text style={st.offlineT}>{slow && !q.error ? 'Расписание загружается дольше обычного' : 'Не удалось обновить расписание'}</Text>
          <Text style={st.offlineS}>
            {q.data ? 'Показано последнее, что успели загрузить. Нажмите, чтобы обновить.'
                    : 'Нажмите, чтобы попробовать снова.'}
          </Text>
        </Pressable>
      )}

      {/* Итоги турнира — только когда клуб включил баннер в админке */}
      {banner && (
        <View style={{ marginTop: 22 }}>
          <ResultsBanner t={banner} width={Math.min(width, 520) - S.xl * 2}
            onPress={() => go('/tournament', { id: String(banner.id) })} />
        </View>
      )}

      {(mine.length > 0 || entered.length > 0) && (
        <Pressable onPress={() => go('/bookings')} accessibilityRole="button"
          style={({ pressed }) => [st.mine,
            pressed && { opacity: 0.8 }]}>
          <View style={[st.mineIcon, mineState && { backgroundColor: mineState.bg }]}>
            {mineState && <StateIcon state={mineState} size={18} />}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={st.mineT}>
              {mine.length > 0
                ? `${mineDay} в ${hh(mine[0].hour)}`
                : 'Вы записаны на турнир'}
            </Text>
            <Text style={st.mineS}>
              {mineState
                ? `${mine[0].courtName} · ${mineState.short}`
                    + (mine.length + entered.length > 1 ? ` · и ещё ${mine.length + entered.length - 1}` : '')
                : 'смотреть в моих записях'}
            </Text>
          </View>
          <IconChevron size={18} color={C.dim2} />
        </Pressable>
      )}

      <CourtList schedule={q} catalog={catalog} onAll={d => go('/courts', { d })} />

      {/* Мини-футбольное поле — отдельным плакатом со своей записью.
          Клуб может выключить его в админке. */}
      {pitch && club.showFootball && (
        <>
          <View style={st.secHead}>
            <Text style={st.secT}>Мини-футбольное поле</Text>
          </View>
          <Pressable
            onPress={() => go('/football')}
            accessibilityRole="button"
            accessibilityLabel={'Мини-футбольное поле. ' + (pitchFree.length > 0
              ? `свободно ${pitchFree.length} ${plural(pitchFree.length, 'час', 'часа', 'часов')} ${day}`
              : `${day} занято`) + '. Забронировать'}
            style={({ pressed }) => [st.pitch, { height: bigCardH }, pressed && { opacity: 0.9 }]}>
            <Image source={pitch.photo ? { uri: mediaUrl(pitch.photo) } : (IMG[pitch.courtId] ?? IMG.f1)} style={st.fillImg} resizeMode="cover" />
            {/* Затемнение только снизу, под ценой: фото поля должно быть видно.
                «Поле целиком» и «свободно N часов» заказчик попросил убрать. */}
            <LinearGradient colors={['rgba(9,13,10,0)', 'rgba(9,13,10,.08)', 'rgba(9,13,10,.72)']}
              locations={[0, 0.55, 1]} style={st.fill} />
            <View style={st.pitchIn}>
              {pitch.closed && <Text style={st.pitchS}>Закрыто на ремонт</Text>}
              <View style={st.pitchRow}>
                <Text style={st.pitchPrice}>{pitchPrice > 0 ? rub(pitchPrice) : '—'}</Text>
                <Text style={st.pitchUnit}>за час</Text>
                <View style={st.pitchCta}>
                  <Text style={st.pitchCtaT}>Забронировать</Text>
                  <IconChevron size={15} color={C.onLime} />
                </View>
              </View>
            </View>
          </Pressable>
        </>
      )}

      {tourn && (
        <>
          <View style={st.secHead}>
            <Text style={st.secT}>Ближайший турнир</Text>
            <Pressable onPress={() => go('/tournaments')} accessibilityRole="button"
              style={({ pressed }) => [st.secLinkHit, pressed && { opacity: 0.7 }]}>
              <Text style={st.secLink}>все турниры</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => go('/tournament', { id: String(tourn.id) })}
            accessibilityRole="button" accessibilityLabel={`Турнир «${tourn.name}»`}
            style={({ pressed }) => [st.tourn, { height: bigCardH }, pressed && { opacity: 0.88 }]}>
            <Image source={coverOf(tourn.coverUrl)}
              style={st.fillImg} resizeMode="cover" />
            <LinearGradient colors={['rgba(9,13,10,0)', 'rgba(9,13,10,.8)']}
              locations={[0.45, 1]} style={st.fill} />
            <View style={st.tournIn}>
              <Text style={st.tournN}>{tourn.name}</Text>
              <Text style={st.tournS}>
                {dayMonth(dateOfIso(tourn.startsAt))}, {hh(hourOfIso(tourn.startsAt))} ·
                {' '}осталось {Math.max(0, tourn.seats - tourn.taken)} {plural(Math.max(0, tourn.seats - tourn.taken), 'место', 'места', 'мест')}
              </Text>
            </View>
          </Pressable>
        </>
      )}

      <View style={st.secHead}>
        <Text style={st.secT}>Клуб</Text>
        {/* Сведения о клубе переехали в аккаунт — там же настройки и документы */}
        <Pressable onPress={() => go('/account')} accessibilityRole="button"
          style={({ pressed }) => [st.secLinkHit, pressed && { opacity: 0.7 }]}>
          <Text style={st.secLink}>контакты и правила</Text>
        </Pressable>
      </View>
      <ClubBlock prices={tariffs.data} />
    </Animated.ScrollView>
    <LinearGradient pointerEvents="none" colors={['transparent', C.mode === 'dark' ? 'rgba(9,10,16,.95)' : C.ink]}
      style={{ position:'absolute', left:0, right:0, bottom:0, height:TAB_SPACE + 10 }} />
    <Animated.View style={[st.brandRow, { paddingTop: insets.top + 6 }, motion.brandStyle]}>
      <Animated.View pointerEvents="none" style={[st.fill, { backgroundColor: '#090A10',
        opacity: scrim.scrollY.interpolate({ inputRange: [0, 96], outputRange: [0, 1], extrapolate: 'clamp' }) }]} />
      <View style={st.wordmark}>
        <Text style={[st.brand, width < 360 && { fontSize: 16 }]} allowFontScaling={false}>
          PADEL <Text style={{ color: '#D3FF09' }}>MAGAS</Text>
        </Text>
      </View>
      <View style={{ flex: 1 }} />
      <Pressable onPress={() => go('/notifications')} accessibilityRole="button"
        accessibilityLabel={unread > 0
          ? `Уведомления, непрочитанных: ${unread}` : 'Уведомления'}
        style={({ pressed }) => [st.circle, { marginRight: 8 },
          pressed && { opacity: 0.7 }]}>
        <IconBell size={21} color={ON_PHOTO} />
        {unread > 0 && <View style={st.badge} />}
      </Pressable>
      <Pressable onPress={() => go('/account')} accessibilityRole="button"
        accessibilityLabel={profile ? `Аккаунт: ${profile.name}` : 'Создать аккаунт'}
        style={({ pressed }) => [st.circle, pressed && { opacity: 0.7 }]}>
        {profile
          ? <Text style={st.circleT} allowFontScaling={false}>{initials(profile)}</Text>
          : <IconAccount size={22} color={ON_PHOTO} />}
      </Pressable>
    </Animated.View>
    </View>
  );
}

const st = sheet(() => ({
  root: { flex: 1, backgroundColor: C.mode === 'dark' ? '#090A10' : C.ink },


  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  // Для картинок мало одних краёв: без ширины и высоты React Native Web
  // растягивает их до собственного размера, и виден лишь угол снимка.
  fillImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    width: '100%', height: '100%' },
  // Низ обложки скруглён — как карточка, выезжающая из-под экрана
  hero: { overflow: 'hidden', backgroundColor: '#0A1D14', justifyContent: 'flex-end',
    borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  brandRow: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row',
    alignItems: 'center', paddingLeft: 20, paddingRight: 10, paddingBottom: 5 },
  wordmark: { transformOrigin: 'left center', transform: [{skewX:'-16deg'}, {scaleX:1.4}, {scaleY:0.94}] },
  brand: { color: '#FFF', fontFamily: DISP, fontSize: 20, letterSpacing: -0.74,
    textShadowColor: '#0009', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 6 },
  badge: { position: 'absolute', top: 7, right: 8, width: 9, height: 9, borderRadius: 5,
    backgroundColor: '#C9F23D', borderWidth: 1.5, borderColor: '#020705' },
  // Круглые кнопки — сплошные тёмные, без обводки, как в референсе
  circle: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(9,10,16,.36)',
    alignItems: 'center', justifyContent: 'center' },
  circleT: { fontFamily: DISP, color: ON_PHOTO, fontSize: 14, letterSpacing: -0.2 },

  heroActions: { paddingHorizontal: S.xl, paddingBottom: 20, gap: 14 },
  primary: { flexDirection: 'row', gap: 12, alignItems: 'center', justifyContent: 'center',
    minHeight: 56, borderRadius: 16, backgroundColor: C.lime },
  primaryText: { fontFamily: BOLD, fontSize: 17, color: C.onLime, letterSpacing: -0.4 },
  secondary: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    minHeight: 50, gap: 6, borderRadius: 15, backgroundColor: 'rgba(9,23,16,.85)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,.3)' },
  secondaryText: { fontFamily: BOLD, fontSize: 15, color: ON_PHOTO, letterSpacing: -0.4, flexShrink: 1 },
  mine: { flexDirection: 'row', alignItems: 'center', gap: 16, marginHorizontal: S.xl, marginTop: 24 },
  mineIcon: { width: 52, height: 54, borderRadius: 16, backgroundColor: C.surface2,
    alignItems: 'center', justifyContent: 'center' },
  mineT: { color: C.text, fontFamily: DISP, fontSize: 17, letterSpacing: -0.4, marginTop: 4 },
  mineS: { fontFamily: BODY, color: C.dim2, fontSize: 12.5, marginTop: 3 },

  pitch: { marginHorizontal: S.xl, height: 252, overflow: 'hidden', borderRadius: R.xl,
    backgroundColor: '#0A1D14', justifyContent: 'flex-end' },
  pitchIn: { padding: 18 },
  pitchS: { fontFamily: BODY, color: '#F5F8F2', fontSize: 14, fontWeight: '600' },
  pitchRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  pitchPrice: { color: ON_PHOTO, fontFamily: DISP, fontSize: 24, letterSpacing: -0.6,
    fontVariant: ['tabular-nums'] },
  pitchUnit: { fontFamily: BODY, color: '#A5B0A8', fontSize: 11 },
  pitchCta: { flexDirection: 'row', alignItems: 'center', gap: 7, marginLeft: 'auto',
    backgroundColor: C.lime, paddingVertical: 13, paddingHorizontal: 15, borderRadius: R.md },
  pitchCtaT: { color: C.onLime, fontFamily: DISP, fontSize: 12, letterSpacing: 0.6,
    textTransform: 'uppercase' },

  offline: { marginHorizontal: S.xl, marginTop: 14, padding: 14, borderRadius: R.lg,
    borderWidth: 1, borderColor: C.warnBorder, backgroundColor: C.warnSoft },
  offlineT: { fontFamily: BODY, color: C.amber, fontSize: 13, fontWeight: '700', letterSpacing: 1.2,
    textTransform: 'uppercase' },
  offlineS: { fontFamily: BODY, color: C.dim, fontSize: 13, lineHeight: 19, marginTop: 5 },

  secHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: S.xl, marginTop: 36, marginBottom: 14 },
  secT: { fontFamily: BODY, color: C.text, fontSize: 13, fontWeight: '700', letterSpacing: 2.6,
    textTransform: 'uppercase' },
  secLink: { fontFamily: BODY, color: C.limeDim, fontSize: 13, fontWeight: '600', letterSpacing: 0.8,
    textTransform: 'uppercase' },
  secLinkHit: { paddingVertical: 12, paddingHorizontal: 10, marginVertical: -12, marginRight: -10,
    minHeight: HIT, justifyContent: 'center' },

  tourn: { marginHorizontal: S.xl, height: 188, overflow: 'hidden', borderRadius: R.xl,
    justifyContent: 'flex-end', backgroundColor: '#0A1D14' },
  tournIn: { padding: 15 },
  tournN: { ...TITLE.card, color: ON_PHOTO, textTransform: 'uppercase' },
  tournS: { fontFamily: BODY, color: '#CBD5C2', fontSize: 13, marginTop: 3, fontWeight: '600' },
}));

function Secondary({ title, onPress }: { title: string; onPress: () => void }) {
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [st.secondary, pressed && { opacity: 0.8 }]}>
    <Text style={st.secondaryText} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
    <View style={{ transform: [{ rotate: '-45deg' }] }}><IconArrowRight size={17} color={ON_PHOTO} /></View>
  </Pressable>;
}
