// «Своя игра»: компактный экран в стиле iOS — небольшой заголовок, аккуратные
// поля и кнопки, создание игры без лишних шагов.
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { C, DISP, DISP_MED, BODY, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { Field, PrimaryButton, Segmented, SecondaryButton } from '../../src/selfgame/ui';
import { IconChevron, IconUsers, IconTrophy } from '../../src/components/icons';
import { FORMATS, createGame, formatName, type Format, type Pair } from '../../src/selfgame/model';
import { addGame, useGames } from '../../src/selfgame/store';

const emptyTeams = (): Pair[] => [['', ''], ['', ''], ['', ''], ['', '']];

export default function SelfGame() {
  useTheme();
  const games = useGames();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState<'all' | 'live' | 'done'>('all');
  const [format, setFormat] = useState<Format>('americano');
  const [names, setNames] = useState<string[]>(['', '', '', '']);
  const [teams, setTeams] = useState<Pair[]>(emptyTeams);

  const filledNames = names.map(n => n.trim()).filter(Boolean);
  const americanoOk = filledNames.length >= 4 && filledNames.length % 4 === 0;
  const filledTeams = teams
    .map(([a, b]) => [a.trim(), b.trim()] as Pair)
    .filter(([a, b]) => a.length > 0 && b.length > 0);
  const teamsOk = filledTeams.length >= (format === 'playoff' ? 4 : 2);
  const canStart = format === 'americano' ? americanoOk : teamsOk;

  const visible = useMemo(
    () => games.filter(g => (filter === 'all' ? true : filter === 'live' ? g.status === 'live' : g.status === 'done')),
    [games, filter],
  );

  const start = () => {
    if (!canStart) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const game = format === 'americano'
      ? createGame({ format, title: '', players: filledNames, teams: [] })
      : createGame({ format, title: '', players: [], teams: filledTeams });
    addGame(game);
    setCreating(false);
    setNames(['', '', '', '']);
    setTeams(emptyTeams());
    router.push({ pathname: '/self-game/[id]', params: { id: game.id } });
  };

  return (
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <View style={s.header}>
          <Text style={s.title}>Своя игра</Text>
          <Text style={s.subtitle}>
            Мини-турнир для своей компании: имена, пары и счёт — без клуба и записи.
          </Text>
        </View>

        <PrimaryButton
          title={creating ? 'Свернуть' : 'Создать игру'}
          onPress={() => { Haptics.selectionAsync(); setCreating(v => !v); }}
        />

        {creating && (
          <View style={s.form}>
            <Text style={s.label}>Формат</Text>
            <Segmented
              items={FORMATS.map(f => ({ id: f.id, label: f.name }))}
              value={format}
              onChange={setFormat}
            />
            <Text style={s.hint}>{FORMATS.find(f => f.id === format)?.short}</Text>

            <Text style={s.label}>{format === 'americano' ? 'Игроки' : 'Пары'}</Text>

            {format === 'americano' ? (
              <View style={{ gap: 10 }}>
                {names.map((n, i) => (
                  <View key={i} style={s.fieldRow}>
                    <Text style={s.fieldNum}>{i + 1}</Text>
                    <Field
                      value={n}
                      onChangeText={v => setNames(prev => prev.map((x, j) => (j === i ? v : x)))}
                      placeholder="Имя игрока"
                      autoCapitalize="words"
                      returnKeyType="next"
                    />
                  </View>
                ))}
                <View style={s.inlineActions}>
                  <SecondaryButton title="Добавить игрока" onPress={() => setNames(p => (p.length < 16 ? [...p, ''] : p))} />
                  {names.length > 4 && (
                    <SecondaryButton title="Убрать" onPress={() => setNames(p => p.slice(0, -1))} />
                  )}
                </View>
                {!americanoOk && <Text style={s.warn}>Нужно 4, 8, 12 или 16 имён</Text>}
              </View>
            ) : (
              <View style={{ gap: 10 }}>
                {teams.map((t, i) => (
                  <View key={i} style={s.pair}>
                    <Text style={s.pairLabel}>Пара {i + 1}</Text>
                    <Field
                      value={t[0]}
                      onChangeText={v => setTeams(prev => prev.map((x, j) => (j === i ? [v, x[1]] as Pair : x)))}
                      placeholder="Первый игрок"
                      autoCapitalize="words"
                    />
                    <Field
                      value={t[1]}
                      onChangeText={v => setTeams(prev => prev.map((x, j) => (j === i ? [x[0], v] as Pair : x)))}
                      placeholder="Второй игрок"
                      autoCapitalize="words"
                    />
                  </View>
                ))}
                <View style={s.inlineActions}>
                  <SecondaryButton title="Добавить пару" onPress={() => setTeams(p => (p.length < 8 ? [...p, ['', '']] : p))} />
                  {teams.length > 2 && (
                    <SecondaryButton title="Убрать" onPress={() => setTeams(p => p.slice(0, -1))} />
                  )}
                </View>
                {!teamsOk && <Text style={s.warn}>Нужно минимум {format === 'playoff' ? 4 : 2} полные пары</Text>}
              </View>
            )}

            <PrimaryButton title="Начать игру" onPress={start} disabled={!canStart} />
          </View>
        )}

        <View style={s.sectionHead}>
          <Text style={s.sectionTitle}>Мои игры</Text>
          <Text style={s.sectionCount}>{games.length}</Text>
        </View>

        {games.length > 0 && (
          <Segmented
            items={[{ id: 'all', label: 'Все' }, { id: 'live', label: 'Идут' }, { id: 'done', label: 'Завершены' }]}
            value={filter}
            onChange={setFilter}
          />
        )}

        {visible.length > 0 && (
          <View style={s.list}>
            {visible.map((g, i) => (
              <Pressable key={g.id}
                onPress={() => { Haptics.selectionAsync(); router.push({ pathname: '/self-game/[id]', params: { id: g.id } }); }}
                style={({ pressed }) => [s.gameRow, i > 0 && s.gameRowBorder, pressed && { backgroundColor: C.surface2 }]}>
                <View style={s.gameIcon}>
                  {g.status === 'done'
                    ? <IconTrophy size={18} color={C.amber} />
                    : <IconUsers size={18} color={C.lime} />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.gameTitle}>{formatName(g.format)}</Text>
                  <Text style={s.gameSub}>
                    {g.format === 'americano' ? `${g.players.length} игроков` : `${g.teams.length} пар`}
                    {' · '}раунд {g.round}
                    {g.status === 'done' ? ' · завершена' : ''}
                  </Text>
                </View>
                <IconChevron size={16} color={C.dim2} />
              </Pressable>
            ))}
          </View>
        )}

        {games.length === 0 && (
          <Text style={s.empty}>Пока ни одной игры — создайте первую.</Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  page: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: TAB_SPACE, gap: 14 },
  header: { gap: 4 },
  title: { fontFamily: DISP, fontSize: 22, letterSpacing: -0.4, color: C.text },
  subtitle: { fontFamily: BODY, fontSize: 13, lineHeight: 18, color: C.dim },

  form: { gap: 12, backgroundColor: C.surface, borderRadius: 14, padding: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.lineSoft },
  label: { fontFamily: DISP_MED, fontSize: 11, letterSpacing: 0.8, color: C.dim, textTransform: 'uppercase' },
  hint: { fontFamily: BODY, fontSize: 12, color: C.dim2 },
  warn: { fontFamily: BODY, fontSize: 12, color: C.amber },
  fieldRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fieldNum: { width: 18, fontFamily: BODY, fontSize: 13, color: C.dim2, textAlign: 'right' },
  inlineActions: { flexDirection: 'row', justifyContent: 'space-between' },
  pair: { gap: 8, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineSoft },
  pairLabel: { fontFamily: DISP_MED, fontSize: 12, color: C.dim },

  sectionHead: { flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 },
  sectionTitle: { fontFamily: DISP_MED, fontSize: 17, color: C.text },
  sectionCount: { fontFamily: BODY, fontSize: 13, color: C.dim2 },

  list: { backgroundColor: C.surface, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: C.lineSoft, overflow: 'hidden' },
  gameRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 },
  gameRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineSoft },
  gameIcon: { width: 32, height: 32, borderRadius: 8, backgroundColor: 'rgba(201,242,61,0.10)', alignItems: 'center', justifyContent: 'center' },
  gameTitle: { fontFamily: DISP_MED, fontSize: 15.5, color: C.text },
  gameSub: { fontFamily: BODY, fontSize: 12.5, color: C.dim, marginTop: 1 },
  empty: { fontFamily: BODY, fontSize: 13, color: C.dim2, textAlign: 'center', paddingVertical: 18 },
}));
