import { CourtRain } from '../../src/components/CourtRain';
// Главная — витрина клуба на живых данных.
//
import { useCallback, useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  Animated, Text, View, Pressable, StyleSheet, Image,
  useWindowDimensions, RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { C, R, S, HIT, DISP, DISP_MED, TITLE, BODY, BOLD, MEDIUM, EYEBROW, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { api, rub, mediaUrl, type ApiBooking, type ApiTournament } from '../../src/api';
import { useApi, useRefocus } from '../../src/useApi';
import { useProfile, initials, isSignedIn, loadProfile } from '../../src/profile';
import { loadGuest } from '../../src/guest';
import { CLUB, loadClub, useClub } from '../../src/club';
import { IMG, HERO_LIGHT } from '../../src/images';
import { Mark, IconChevron, IconBell, IconAccount, IconArrowRight } from '../../src/components/icons';
import { bookingState, isUpcoming, StateIcon } from '../../src/components/bookingstate';
import { ClubBlock } from '../../src/components/clubblock';
import { LookLine } from '../../src/components/courtlook';
import { ResultsBanner, coverOf } from '../../src/components/results';
import { TopScrim, useTopScrim } from '../../src/components/topscrim';
import { HeroPhoto, useHeroMotion } from '../../src/components/herophoto';
import { addDays, today, hh, plural, dayMonth, dateOfIso, hourOfIso } from '../../src/dates';
import { upcomingGrid } from '../../src/upcoming';

/** Поверх фотографии текст всегда светлый — в любой теме оформления. */
const ON_PHOTO = '#F5F8F2';
const TILE_GAP = 10;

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
  const mode = useTheme();
  // Часы и заряд над фотографией всегда светлые; в светлой теме, когда
  // фото уехало вверх, — тёмные, иначе их не видно на светлом фоне.
  const [onHero, setOnHero] = useState(true);
  useEffect(() => {
    const id = scrim.scrollY.addListener(({ value }) => setOnHero(value < 60));
    return () => scrim.scrollY.removeListener(id);
  }, []);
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

  const q = useApi(async () => {
    // Свои записи и турниры грузим «мягко»: если сервер ответит на них ошибкой
    // (например, вход устарел), главная всё равно покажет корты и цены,
    // а не станет целиком экраном «нет связи»
    const soft = <T,>(p: Promise<T>, fallback: T) => p.catch(() => fallback);
    const [next, tournaments, bookings, prices] = await Promise.all([
      upcomingGrid(),
      soft(api.tournaments(phone), [] as ApiTournament[]),
      phone ? soft(api.myBookings(phone), [] as ApiBooking[]) : Promise.resolve([] as ApiBooking[]),
      api.prices(),
    ]);
    return { grid: next.grid, tomorrow: next.tomorrow, tournaments, bookings, prices };
  }, [phone], `home.${today()}.${phone ?? 'гость'}`);

  useRefocus(() => { q.refresh(); notes.refresh() });

  // Экран рисуется сразу, не дожидаясь сети: фотография и кнопки никаких
  // данных не требуют.
  const grid = q.data?.grid ?? null;
  const tournaments = q.data?.tournaments ?? [];
  const banner = club.showTournaments ? tournaments.find(t => t.bannerOn) : undefined;
  const bookings = q.data?.bookings ?? [];
  const waiting = !q.data && !q.error;
  // Поздно вечером сегодняшние часы уже прошли — плитки говорят про завтра
  const tomorrow = q.data?.tomorrow ?? false;
  const Day = tomorrow ? 'Завтра' : 'Сегодня';
  const day = tomorrow ? 'завтра' : 'сегодня';
  // Первый экран — одна большая фотография, кнопки внизу неё
  const heroH = Math.max(440, Math.min(height * 0.72, 670));
  const tileW = Math.floor((width - S.xl * 2 - TILE_GAP) / 2);
  // Карточки поля и турнира крупные, почти квадратные: заказчик просил,
  // чтобы фотографию было видно
  const bigCardH = Math.round(Math.min(Math.min(width, 520) - S.xl * 2, 480) * 0.92);
  const hero = mode === 'light'
    ? (club.heroLightUrl ? { uri: mediaUrl(club.heroLightUrl) } : HERO_LIGHT)
    : (club.heroUrl ? { uri: mediaUrl(club.heroUrl) } : require('../../assets/img/arena.webp'));

  const courts = grid?.courts ?? [];
  const soonest = courts
    .map(c => c.hours.find(h => h.status === 'free')?.hour)
    .filter((h): h is number => h != null)
    .sort((a, b) => a - b)[0] ?? null;
  const freeHours = courts.reduce(
    (n, c) => n + c.hours.filter(h => h.status === 'free').length, 0);
  const freeText = waiting ? 'смотрю, что свободно'
    : q.error ? 'нет связи с клубом'
    : grid?.dayOff ? `${Day} клуб не работает — посмотрите другие дни`
    : soonest == null ? `${Day} всё занято — посмотрите другие дни`
    : `${freeHours} ${plural(freeHours, 'свободный час', 'свободных часа', 'свободных часов')}`
      + ` ${day} · ближайшее в ${hh(soonest)}`;


  const padel = courts.filter(c => !c.isFootball);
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
    <Animated.ScrollView style={st.root} contentContainerStyle={{ paddingBottom: TAB_SPACE }}
      showsVerticalScrollIndicator={false}
      onScroll={scrim.onScroll} scrollEventThrottle={scrim.scrollEventThrottle}
      refreshControl={<RefreshControl refreshing={q.pulling} onRefresh={q.pull} tintColor={C.dim} />}>

      {/* Большая фотография клуба: сверху марка и кнопки аккаунта, внизу —
          две кнопки записи. Больше на первом экране ничего нет. */}
      <View style={[st.hero, { height: heroH }]}>
        <HeroPhoto source={hero} height={heroH} scrollY={scrim.scrollY}
          intro={motion.intro} calm={motion.calm} onReady={motion.start} />
        {mode === 'dark' && !club.heroUrl && !motion.calm && <CourtRain/>}
        {/* Затемнение сверху и снизу: марка и кнопки белые, а фото бывает
            светлым — на нём белое иначе не читается */}
        {/* Затемнение мягче прежнего: по референсу фото должно читаться
            целиком, марке сверху хватает лёгкой тени, кнопкам снизу — плотнее */}
        <LinearGradient
          colors={['rgba(2,7,5,.62)', 'rgba(2,7,5,.18)', 'rgba(2,7,5,0)', 'rgba(2,7,5,.55)']}
          locations={[0, 0.2, 0.55, 1]} style={st.fill} />

        <Animated.View style={[st.brandRow, { paddingTop: insets.top + 12 }, motion.brandStyle]}>
          <Mark size={46} />
          {/* Сначала PADEL, под ним MAGAS — так попросил заказчик */}
          <Text style={st.brand} allowFontScaling={false}>PADEL{'\n'}MAGAS</Text>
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

      {!!q.error && (
        <Pressable onPress={q.reload} accessibilityRole="button"
          style={({ pressed }) => [st.offline, pressed && { opacity: 0.8 }]}>
          <Text style={st.offlineT}>Нет связи с клубом</Text>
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

      {/* Корты плитками по два в ряд: все шесть видны сразу, без прокрутки
          вбок. Нажатие — страница корта с его временем. */}
      <View style={st.secHead}>
        <Text style={st.secT}>Падел-корты</Text>
        <Pressable onPress={() => go('/courts')} accessibilityRole="button"
          style={({ pressed }) => [st.secLinkHit, pressed && { opacity: 0.7 }]}>
          <Text style={st.secLink}>все корты</Text>
        </Pressable>
      </View>
      <View style={st.tiles}>
        {waiting && [0, 1, 2, 3].map(i => (
          <View key={i} style={[st.tile, st.tileWait, { width: tileW, height: Math.round(tileW * 0.8) + 74 }]} />
        ))}
        {padel.map(c => {
          const live = c.hours.filter(h => h.status !== 'past');
          const free = live.find(h => h.status === 'free');
          const ps = live.map(h => h.price).filter(p => p > 0);
          const from = ps.length ? Math.min(...ps) : 0;
          return (
            <Pressable key={c.courtId}
              onPress={() => go('/court', { id: c.courtId })}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}, ${c.closed ? 'закрыт' : grid?.dayOff ? `${day} не работаем`
                : free ? `${day} свободно с ${hh(free.hour)}` : `${day} занят`}`}
              style={({ pressed }) => [st.tile, { width: tileW }, pressed && { opacity: 0.85 }]}>
              <View style={{ height: Math.round(tileW * 0.8) }}>
                <Image source={c.photo ? { uri: mediaUrl(c.photo) } : (IMG[c.courtId] ?? IMG.c1)}
                  style={st.fillImg} resizeMode="cover" />
                <LinearGradient colors={['rgba(2,7,5,0)', 'rgba(2,7,5,.8)']}
                  locations={[0.45, 1]} style={st.fill} />
                <Text style={st.tileN}>{c.name}</Text>
                {c.color && <View style={[st.tileBar, { backgroundColor: c.color.hex }]} />}
              </View>
              <View style={st.tileBody}>
                <Text style={[st.tileS, (!free || c.closed) && { color: C.dim2 }]} numberOfLines={1}>
                  {c.closed ? 'Закрыт'
                    : grid?.dayOff ? `${Day} не работаем`
                    : free ? `${tomorrow ? 'Завтра' : 'Свободно'} с ${hh(free.hour)}`
                    : `${Day} занят`}
                </Text>
                {from > 0 && !c.closed && <Text style={st.tileP}>{rub(from)}</Text>}
                <LookLine color={c.color} tags={c.tags} />
              </View>
            </Pressable>
          );
        })}
      </View>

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
      <ClubBlock prices={q.data?.prices ?? null} />
    </Animated.ScrollView>
    <TopScrim scrollY={scrim.scrollY} />
    {focused && <StatusBar style={onHero || mode === 'dark' ? 'light' : 'dark'} />}
    </View>
  );
}

const st = sheet(() => ({
  root: { flex: 1, backgroundColor: C.ink },


  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  // Для картинок мало одних краёв: без ширины и высоты React Native Web
  // растягивает их до собственного размера, и виден лишь угол снимка.
  fillImg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    width: '100%', height: '100%' },
  // Низ обложки скруглён — как карточка, выезжающая из-под экрана
  hero: { overflow: 'hidden', backgroundColor: '#0A1D14', justifyContent: 'space-between',
    borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: S.xl },
  // Марка в две строки: PADEL / MAGAS — крупнее, рядом с крупным щитом
  brand: { color: ON_PHOTO, fontFamily: DISP, fontSize: 17, lineHeight: 17,
    letterSpacing: -0.6 },
  badge: { position: 'absolute', top: 7, right: 8, width: 9, height: 9, borderRadius: 5,
    backgroundColor: '#C9F23D', borderWidth: 1.5, borderColor: '#020705' },
  // Круглые кнопки — сплошные тёмные, без обводки, как в референсе
  circle: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(14,16,17,.86)',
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

  // Плитки кортов
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: TILE_GAP, paddingHorizontal: S.xl },
  tile: { borderWidth: 1, borderColor: C.line, backgroundColor: C.surface, overflow: 'hidden',
    borderRadius: R.xl },
  tileWait: { opacity: 0.6 },
  tileN: { position: 'absolute', left: 10, bottom: 10, right: 10, color: ON_PHOTO,
    fontFamily: DISP, fontSize: 17, letterSpacing: -0.5, textTransform: 'uppercase' },
  tileBar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3 },
  tileBody: { paddingHorizontal: 11, paddingVertical: 11, gap: 4, minHeight: 74 },
  tileS: { fontFamily: BODY, color: C.limeDim, fontSize: 12, fontWeight: '600' },
  tileP: { color: C.text, fontFamily: DISP, fontSize: 15, letterSpacing: -0.4,
    fontVariant: ['tabular-nums'] },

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
