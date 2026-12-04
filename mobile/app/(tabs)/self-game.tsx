// Вкладка «Своя игра» — мини-турниры для своей компании.
// Ни аккаунта, ни сервера, ни приглашений: имена вводятся вручную здесь же,
// и игра живёт на этом телефоне.
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { C, R, S, DISP, DISP_MED, TITLE, EYEBROW, BODY, TAB_SPACE, HIT, sheet, useTheme } from '../../src/theme';
import { Btn, Card, SectionTitle } from '../../src/components/ui';
import { IconChevron } from '../../src/components/icons';
import { FORMATS, createGame, formatName, type Format, type Pair } from '../../src/selfgame/model';
import { addGame, useGames } from '../../src/selfgame/store';

type Step = 'list' | 'format' | 'players' | 'teams';

const MAX_PLAYERS = 16;

export default function SelfGame() {
  useTheme();
  const games = useGames();
  const [step, setStep] = useState<Step>('list');
  const [format, setFormat] = useState<Format>('americano');
  const [names, setNames] = useState<string[]>(['', '', '', '']);
  const [teams, setTeams] = useState<Array<[string, string]>>([['', ''], ['', ''], ['', ''], ['', '']]);

  const filled = (v: string) => v.trim().length > 0;

  const americanoOk = names.filter(filled).length >= 4 && names.filter(filled).length % 4 === 0;
  const teamsOk = teams.filter(t => filled(t[0]) && filled(t[1])).length >= 2;

  const start = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (format === 'americano') {
      const players = names.map(n => n.trim()).filter(Boolean);
      const game = createGame({ format, title: '', players, teams: [] });
      addGame(game);
      setStep('list');
      reset();
      router.push({ pathname: '/self-game/[id]', params: { id: game.id } });
      return;
    }
    const pairs = teams
      .map(([a, b]) => [a.trim(), b.trim()] as Pair)
      .filter(([a, b]) => a.length > 0 && b.length > 0);
    const game = createGame({ format, title: '', players: [], teams: pairs });
    addGame(game);
    setStep('list');
    reset();
    router.push({ pathname: '/self-game/[id]', params: { id: game.id } });
  };

  const reset = () => {
    setNames(['', '', '', '']);
    setTeams([['', ''], ['', ''], ['', ''], ['']] as Array<[string, string]>);
  };

  if (step === 'format') {
    return (
      <ScrollView style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>НОВАЯ ИГРА</Text>
        <Text style={s.h1}>Как играем?</Text>
        {FORMATS.map(f => {
          const active = format === f.id;
          return (
            <Pressable key={f.id} onPress={() => { Haptics.selectionAsync(); setFormat(f.id); }}
              style={[s.formatCard, active && s.formatOn]}>
              <View style={{ flex: 1 }}>
                <Text style={[s.formatName, active && { color: C.onLime }]}>{f.name}</Text>
                <Text style={[s.formatAbout, active && { color: C.onLime, opacity: 0.85 }]}>{f.short}</Text>
              </View>
              <Text style={[s.formatCheck, active && { color: C.onLime }]}>{active ? '✓' : ''}</Text>
            </Pressable>
          );
        })}
        <Btn title="Дальше" onPress={() => setStep(format === 'americano' ? 'players' : 'teams')} />
        <Pressable onPress={() => setStep('list')} style={s.linkWrap}><Text style={s.link}>Отмена</Text></Pressable>
      </ScrollView>
    );
  }

  if (step === 'players') {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
        <ScrollView style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
          <Text style={s.eyebrow}>АМЕРИКАНО</Text>
          <Text style={s.h1}>Кто играет?</Text>
          <Text style={s.note}>
            Введите имена. Партнёры меняются каждый раунд, поэтому число игроков
            должно быть кратно четырём — 4, 8, 12 или 16.
          </Text>
          {names.map((n, i) => (
            <View key={i} style={s.nameRow}>
              <Text style={s.nameNum}>{i + 1}</Text>
              <TextInput
                value={n}
                onChangeText={v => setNames(prev => prev.map((x, j) => (j === i ? v : x)))}
                placeholder="Имя игрока"
                placeholderTextColor={C.dim}
                style={s.input}
                returnKeyType="next"
                autoCapitalize="words"
              />
            </View>
          ))}
          <View style={s.rowBtns}>
            <Pressable onPress={() => setNames(prev => (prev.length < MAX_PLAYERS ? [...prev, ''] : prev))}
              style={s.addBtn}><Text style={s.addTxt}>+ Добавить игрока</Text></Pressable>
            {names.length > 4 && (
              <Pressable onPress={() => setNames(prev => prev.slice(0, -1))}
                style={s.addBtn}><Text style={[s.addTxt, { color: C.dim }]}>− Убрать</Text></Pressable>
            )}
          </View>
          {!americanoOk && (
            <Text style={s.warn}>Нужно минимум 4 имени и кратно четырём</Text>
          )}
          <Btn title="Начать игру" onPress={start} disabled={!americanoOk} />
          <Pressable onPress={() => setStep('format')} style={s.linkWrap}><Text style={s.link}>Назад</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  if (step === 'teams') {
    return (
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.fill}>
        <ScrollView style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
          <Text style={s.eyebrow}>{formatName(format).toUpperCase()}</Text>
          <Text style={s.h1}>Пары</Text>
          <Text style={s.note}>Каждая пара — два имени. Для сетки достаточно 4 пар, для кругового — 2.</Text>
          {teams.map((t, i) => (
            <View key={i} style={s.teamCard}>
              <Text style={s.teamNum}>Пара {i + 1}</Text>
              <TextInput
                value={t[0]}
                onChangeText={v => setTeams(prev => prev.map((x, j) => (j === i ? [v, x[1]] as [string, string] : x)))}
                placeholder="Первый игрок"
                placeholderTextColor={C.dim}
                style={s.input}
                autoCapitalize="words"
              />
              <TextInput
                value={t[1]}
                onChangeText={v => setTeams(prev => prev.map((x, j) => (j === i ? [x[0], v] as [string, string] : x)))}
                placeholder="Второй игрок"
                placeholderTextColor={C.dim}
                style={s.input}
                autoCapitalize="words"
              />
            </View>
          ))}
          <View style={s.rowBtns}>
            <Pressable onPress={() => setTeams(prev => (prev.length < 8 ? [...prev, ['', '']] : prev))}
              style={s.addBtn}><Text style={s.addTxt}>+ Добавить пару</Text></Pressable>
            {teams.length > 2 && (
              <Pressable onPress={() => setTeams(prev => prev.slice(0, -1))}
                style={s.addBtn}><Text style={[s.addTxt, { color: C.dim }]}>− Убрать</Text></Pressable>
            )}
          </View>
          {!teamsOk && <Text style={s.warn}>Нужно минимум 2 полные пары</Text>}
          <Btn title="Начать игру" onPress={start} disabled={!teamsOk} />
          <Pressable onPress={() => setStep('format')} style={s.linkWrap}><Text style={s.link}>Назад</Text></Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <ScrollView style={s.fill} contentContainerStyle={s.page}>
      <Text style={s.eyebrow}>СВОЯ ИГРА</Text>
      <Text style={s.h1}>Играем своей компанией</Text>
      <Text style={s.note}>
        Мини-турнир без клуба и администратора: введите имена, выберите формат —
        приложение само составит пары и посчитает очки.
      </Text>

      <Pressable onPress={() => { Haptics.selectionAsync(); setStep('format'); }} style={s.cta}>
        <Text style={s.ctaPlus}>+</Text>
        <Text style={s.ctaText}>Создать игру</Text>
      </Pressable>

      {games.length > 0 && <SectionTitle>Мои игры</SectionTitle>}
      {games.map(g => (
        <Pressable key={g.id}
          onPress={() => { Haptics.selectionAsync(); router.push({ pathname: '/self-game/[id]', params: { id: g.id } }); }}
          style={s.gameRow}>
          <View style={{ flex: 1 }}>
            <Text style={s.gameTitle}>{g.title}</Text>
            <Text style={s.gameMeta}>
              {formatName(g.format)} · {g.format === 'americano' ? `${g.players.length} игроков` : `${g.teams.length} пар`}
              {g.status === 'done' ? ' · завершена' : ` · раунд ${g.round}`}
            </Text>
          </View>
          <IconChevron size={18} color={C.dim} />
        </Pressable>
      ))}
    </ScrollView>
  );
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  page: { padding: S.lg, paddingBottom: TAB_SPACE, gap: 10 },
  eyebrow: { fontFamily: EYEBROW.fontFamily, fontSize: 11, letterSpacing: 1.6, color: C.dim },
  h1: { fontFamily: DISP, fontSize: 30, lineHeight: 34, letterSpacing: -0.8, color: C.text },
  note: { fontFamily: BODY, fontSize: 13.5, lineHeight: 19, color: C.dim },
  cta: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    backgroundColor: C.lime, borderRadius: R.xl, height: 54, marginTop: 6,
  },
  ctaPlus: { fontFamily: DISP, fontSize: 24, color: C.onLime, marginTop: -2 },
  ctaText: { fontFamily: DISP_MED, fontSize: 16, color: C.onLime },
  gameRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.surface, borderRadius: R.lg, padding: S.md, borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.line,
  },
  gameTitle: { fontFamily: DISP_MED, fontSize: 15, color: C.text },
  gameMeta: { fontFamily: BODY, fontSize: 12, color: C.dim, marginTop: 2 },
  formatCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.surface, borderRadius: R.lg, padding: S.md,
    borderWidth: StyleSheet.hairlineWidth, borderColor: C.line,
  },
  formatOn: { backgroundColor: C.lime, borderColor: C.lime },
  formatName: { fontFamily: DISP_MED, fontSize: 16, color: C.text },
  formatAbout: { fontFamily: BODY, fontSize: 12, color: C.dim, marginTop: 2 },
  formatCheck: { fontFamily: DISP, fontSize: 18, color: C.dim },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  nameNum: { width: 22, fontFamily: DISP_MED, fontSize: 13, color: C.dim, textAlign: 'right' },
  input: {
    flex: 1, height: HIT, borderRadius: R.md, paddingHorizontal: 12,
    backgroundColor: C.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line,
    fontFamily: BODY, fontSize: 15, color: C.text,
  },
  teamCard: { gap: 8, backgroundColor: C.surface, borderRadius: R.lg, padding: S.md, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  teamNum: { fontFamily: DISP_MED, fontSize: 12, color: C.dim, textTransform: 'uppercase', letterSpacing: 0.8 },
  rowBtns: { flexDirection: 'row', gap: 16, paddingVertical: 4 },
  addBtn: { paddingVertical: 6 },
  addTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.lime },
  warn: { fontFamily: BODY, fontSize: 12, color: C.amber },
  linkWrap: { alignItems: 'center', paddingVertical: 8 },
  link: { fontFamily: BODY, fontSize: 13, color: C.dim, textDecorationLine: 'underline' },
}));
