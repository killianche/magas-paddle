// Плавающая панель. Экраны резервируют TAB_SPACE под её нижним краем.
import { useEffect, useState } from 'react';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { ClubTabIcon } from '../../src/components/clubTabIcon';
import { AccessibilityInfo, Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Tabs } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, DISP, DISP_MED, sheet, useTheme } from '../../src/theme';
import { useClub } from '../../src/club';

const BAR = 71;
const TAB_W = 114.5;

function TabGlass() {
  const scheme = useTheme();
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    const sub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', setSolid);
    AccessibilityInfo.isReduceTransparencyEnabled().then(setSolid);
    return () => sub.remove();
  }, []);
  const native = Platform.OS === 'ios' && isGlassEffectAPIAvailable() && isLiquidGlassAvailable();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {solid ? <View style={[StyleSheet.absoluteFill, { backgroundColor: C.surface }]} />
        : native ? <GlassView glassEffectStyle="regular" colorScheme={scheme}
            style={[StyleSheet.absoluteFill, { borderRadius: BAR / 2 }]} />
        : Platform.OS === 'web' ? <View style={[StyleSheet.absoluteFill, s.webGlass]} />
        : <BlurView intensity={65} tint={C.blur} style={StyleSheet.absoluteFill} />}
      <View style={[StyleSheet.absoluteFill, s.tint, native && !solid && {
        backgroundColor: scheme === 'dark' ? 'rgba(9,15,20,.5)' : 'rgba(255,255,255,.32)',
      }]} />
      {!solid && <LinearGradient colors={['rgba(255,255,255,.18)', 'rgba(255,255,255,.015)', 'rgba(255,255,255,.06)']}
        start={{ x:0.05, y:0 }} end={{ x:0.52, y:1 }}
        style={[StyleSheet.absoluteFill, { borderRadius:BAR / 2 }]} />}
    </View>
  );
}

export default function TabsLayout() {
  useTheme();
  const club = useClub();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  // Панель ровно по своим пунктам и по центру экрана, но всегда с полями
  const count = club.showTournaments ? 4 : 3;
  const room = width - (width <= 375 ? 18 : 28);
  const barW = Math.min(room, count * TAB_W + 10);
  const side = Math.round((width - barW) / 2);

  // На iPhone с полосой жеста висим прямо над ней, не отступая на всю
  // безопасную зону, — иначе панель уезжает слишком высоко.
  const bottom = insets.bottom > 0 ? Math.max(insets.bottom - 14, 10) : 17;

  return (
    <Tabs
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: C.ink },
        headerTintColor: C.text,
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: DISP, fontSize: 18 },

        tabBarStyle: {
          position: 'absolute',
          // Библиотека сама ставит панели start: 0 и end: 0, а на iPhone
          // start/end важнее left/right — без них панель тянулась во всю
          // ширину. В браузере наоборот, поэтому там ошибки видно не было.
          left: side, right: side, start: side, end: side, bottom,
          height: BAR,
          borderRadius: BAR / 2,
          borderTopWidth: 0,
          backgroundColor: 'transparent',
          overflow: 'hidden',
          paddingTop: 5,
          paddingBottom: 5,
          paddingHorizontal: 5,
          // Тень отделяет панель от фотографии под ней
          shadowColor: '#000', shadowOpacity: C.shadow,
          shadowRadius: 22, shadowOffset: { width: 0, height: 10 },
          elevation: 14,
        },
        tabBarItemStyle: { overflow: 'hidden', paddingHorizontal: 0, borderRadius: BAR / 2,
          borderWidth: 1, borderColor: navigation.isFocused() ? (C.mode === 'dark' ? 'rgba(255,255,255,.25)' : C.lineStrong) : 'transparent' },
        tabBarBackground: () => <TabGlass />,
        tabBarActiveBackgroundColor: C.mode === 'dark' ? 'rgba(255,255,255,.13)' : 'rgba(32,101,68,.12)',
        tabBarLabelPosition: 'below-icon',
        // Выбранная вкладка — акцентом клуба, как принято в iOS
        tabBarActiveTintColor: C.mode === 'dark' ? '#D0FB46' : C.accent,
        // Светлее макета: на #68766D подпись давала контраст 4.1 при норме 4.5
        tabBarInactiveTintColor: C.mode === 'dark' ? '#F6F8FB' : C.tabInactive,
        tabBarLabelStyle: {
          fontFamily: DISP_MED, fontSize: width < 350 ? 10 : 11.75,
          lineHeight: 14, letterSpacing: -0.2,
          marginTop: 2,
        },
        sceneStyle: { backgroundColor: C.ink },
      })}>
      <Tabs.Screen name="index" options={{
        title: 'Главная', headerShown: false,
        tabBarIcon: ({ color, focused }) => <ClubTabIcon name="home" color={color as string} focused={focused} /> }} />
      <Tabs.Screen name="bookings" options={{
        title: 'Записи', headerTitleStyle: { fontFamily: DISP, fontSize: 26 },
        headerTitleAlign: 'left',
        tabBarIcon: ({ color, focused }) => <ClubTabIcon name="bookings" color={color as string} focused={focused} /> }} />
      {/* Клуб может выключить турниры в админке — тогда вкладки нет совсем */}
      <Tabs.Screen name="tournaments" options={{
        title: 'Турниры',
        href: club.showTournaments ? undefined : null,
        tabBarIcon: ({ color, focused }) => <ClubTabIcon name="tournaments" color={color as string} focused={focused} /> }} />
      {/* Свои игры — локальные мини-турниры компании, без клуба и аккаунта */}
      <Tabs.Screen name="self-game" options={{
        title: 'Своя игра', headerShown: false,
        tabBarLabel: width < 350 ? ({ color }) => <Text
          style={{ color, fontFamily: DISP_MED, fontSize: 9.5, lineHeight: 13, marginTop: 2 }}>Своя игра</Text> : undefined,
        tabBarIcon: ({ color, focused }) => <ClubTabIcon name="game" color={color as string} focused={focused} /> }} />
    </Tabs>
  );
}

const s = sheet(() => ({
  tint: { backgroundColor: C.mode === 'dark'
    ? Platform.OS === 'web' ? 'transparent' : 'rgba(9,15,20,.78)' : C.glass,
    borderWidth: 1, borderColor: C.mode === 'dark' ? 'rgba(255,255,255,.27)' : C.glassLine,
    borderTopColor: C.mode === 'dark' ? 'rgba(255,255,255,.57)' : '#ffffff',
    borderRadius: BAR / 2 },
  // На вебе BlurView даёт лишний слой; backdrop-filter делает то же дешевле
  webGlass: { backgroundColor: C.mode === 'dark' ? 'rgba(13,20,22,.78)' : C.glassWeb,
    backdropFilter: 'blur(18px) saturate(190%)', borderRadius: BAR / 2 },
}));
