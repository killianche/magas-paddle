// «Своя игра» — мини-турниры для компании. Всё локально: имена вводятся на
// этом же экране, отдельного шага с выбором формата больше нет — формат
// выбирается чипами прямо над именами.
import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { C, R, S, DISP, DISP_MED, BODY, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { IconChevron, IconUsers, IconTrophy, IconBall } from '../../src/components/icons';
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

  const reset = () => {
    setNames(['', '', '', '']);
    setTeams(emptyTeams());
    setCreating(false);
  };

  const start = () => {
    if (!canStart) return;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const game = format === 'americano'
      ? createGame({ format, title: '', players: filledNames, teams: [] })
      : createGame({ format, title: '', players: [], teams: filledTeams });
    addGame(game);
    reset();
    router.push({ pathname: '/self-game/[id]', params: { id: game.id } });
  };

  return (
    <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView style={s.fill} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <LinearGradient
          colors={['#123A22', '#0A2415', '#06120D']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
          style={s.hero}>
          <View style={s.heroTop}>
            <View style={s.heroBadge}>
              <IconBall size={14} color={'#C9F23D'} />
              <Text style={s.heroBadgeTxt}>БЕЗ КЛУБА И ЗАПИСИ</Text>
            </View>
            <IconUsers size={30} color={C.lime} />
          </View>
          <Text style={s.heroTitle}>Играйте своей компанией</Text>
          <Text style={s.heroSub}>
            Американо, сетка или круг — приложение само составит пары и посчитает очки.
          </Text>
          <Pressable
            onPress={() => { Haptics.selectionAsync(); setCreating(v => !v); }}
            style={({ pressed }) => [s.heroCta, pressed && { transform: [{ scale: 0.99 }] }]}>
            <Text style={s.heroCtaPlus}>{creating ? '×' : '+'}</Text>
            <Text style={s.heroCtaTxt}>{creating ? 'Свернуть' : 'Создать игру'}</Text>
          </Pressable>
        </LinearGradient>

        {creating && (
          <View style={s.create}>
            <Text style={s.fieldLabel}>Формат</Text>
            <View style={s.chipsRow}>
              {FORMATS.map(f => {
                const on = format === f.id;
                return (
                  <Pressable key={f.id} onPress={() => { Haptics.selectionAsync(); setFormat(f.id); }}
                    style={[s.chip, on && s.chipOn]}>
                    <Text style={[s.chipTxt, on && s.chipTxtOn]}>{f.name}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={s.formatHint}>{FORMATS.find(f => f.id === format)?.short}</Text>

            <Text style={s.fieldLabel}>{format === 'americano' ? 'Имена игроков' : 'Пары'}</Text>

            {format === 'americano' ? (
              <View style={{ gap: 8 }}>
                {names.map((n, i) => (
                  <View key={i} style={s.row}>
                    <View style={s.num}><Text style={s.numTxt}>{i + 1}</Text></View>
                    <TextInput
                      value={n}
                      onChangeText={v => setNames(prev => prev.map((x, j) => (j === i ? v : x)))}
                      placeholder="Имя"
                      placeholderTextColor={C.dim2}
                      style={s.input}
                      autoCapitalize="words"
                    />
                  </View>
                ))}
                <View style={s.rowBtns}>
                  <Pressable onPress={() => setNames(p => (p.length < 16 ? [...p, ''] : p))}>
                    <Text style={s.addTxt}>+ Игрок</Text>
                  </Pressable>
                  {names.length > 4 && (
                    <Pressable onPress={() => setNames(p => p.slice(0, -1))}>
                      <Text style={s.removeTxt}>− Убрать</Text>
                    </Pressable>
                  )}
                </View>
                {!americanoOk && <Text style={s.hint}>Нужно 4, 8, 12 или 16 имён</Text>}
              </View>
            ) : (
              <View style={{ gap: 8 }}>
                {teams.map((t, i) => (
                  <View key={i} style={s.pairCard}>
                    <View style={s.pairTag}><IconUsers size={16} color={C.lime} /></View>
                    <View style={{ flex: 1, gap: 6 }}>
                      <TextInput
                        value={t[0]}
                        onChangeText={v => setTeams(prev => prev.map((x, j) => (j === i ? [v, x[1]] as Pair : x)))}
                        placeholder="Игрок"
                        placeholderTextColor={C.dim2}
                        style={s.input}
                        autoCapitalize="words"
                      />
                      <TextInput
                        value={t[1]}
                        onChangeText={v => setTeams(prev => prev.map((x, j) => (j === i ? [x[0], v] as Pair : x)))}
                        placeholder="Игрок"
                        placeholderTextColor={C.dim2}
                        style={s.input}
                        autoCapitalize="words"
                      />
                    </View>
                    <View style={s.pairNum}><Text style={s.pairNumTxt}>{i + 1}</Text></View>
                  </View>
                ))}
                <View style={s.rowBtns}>
                  <Pressable onPress={() => setTeams(p => (p.length < 8 ? [...p, ['', '']] : p))}>
                    <Text style={s.addTxt}>+ Пара</Text>
                  </Pressable>
                  {teams.length > 2 && (
                    <Pressable onPress={() => setTeams(p => p.slice(0, -1))}>
                      <Text style={s.removeTxt}>− Убрать</Text>
                    </Pressable>
                  )}
                </View>
                {!teamsOk && <Text style={s.hint}>Нужно минимум {format === 'playoff' ? 4 : 2} полные пары</Text>}
              </View>
            )}

            <Pressable onPress={start} disabled={!canStart}
              style={({ pressed }) => [s.start, !canStart && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.99 }] }]}>
              <Text style={s.startTxt}>Начать игру</Text>
              <IconChevron size={18} color={C.onLime} />
            </Pressable>
          </View>
        )}

        <View style={s.listHead}>
          <Text style={s.listTitle}>Мои игры</Text>
          <Text style={s.listCount}>{games.length}</Text>
        </View>

        {games.length > 0 && (
          <View style={s.filters}>
            {([['all', 'Все'], ['live', 'Идут'], ['done', 'Завершены']] as const).map(([k, l]) => (
              <Pressable key={k} onPress={() => setFilter(k)} style={[s.filter, filter === k && s.filterOn]}>
                <Text style={[s.filterTxt, filter === k && s.filterTxtOn]}>{l}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {visible.map(g => (
          <Pressable key={g.id}
            onPress={() => { Haptics.selectionAsync(); router.push({ pathname: '/self-game/[id]', params: { id: g.id } }); }}
            style={({ pressed }) => [s.gameRow, pressed && { opacity: 0.9 }]}>
            <View style={s.gameIcon}>
              {g.status === 'done'
                ? <IconTrophy size={22} color={C.amber} />
                : <IconUsers size={22} color={C.lime} />}
            </View>
            <View style={{ flex: 1 }}>
              <View style={s.gameTop}>
                <Text style={s.gameTitle}>{formatName(g.format)}</Text>
                <View style={[s.status, g.status === 'done' ? s.statusDone : s.statusLive]}>
                  <Text style={[s.statusTxt, { color: g.status === 'done' ? C.dim : C.onLime }]}>
                    {g.status === 'done' ? 'Завершена' : 'Идёт игра'}
                  </Text>
                </View>
              </View>
              <Text style={s.gameMeta}>
                {g.format === 'americano' ? `${g.players.length} игроков` : `${g.teams.length} пар`}
                {' · '}раунд {g.round}
              </Text>
            </View>
            <IconChevron size={18} color={C.dim} />
          </Pressable>
        ))}

        {games.length === 0 && (
          <View style={s.empty}>
            <Text style={s.emptyTxt}>Пока ни одной игры. Нажмите «Создать игру» — это займёт полминуты.</Text>
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  page: { padding: S.lg, paddingBottom: TAB_SPACE, gap: 12 },
  title: { fontFamily: DISP, fontSize: 28, letterSpacing: -0.6, color: C.text },

  hero: { borderRadius: 24, padding: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(201,242,61,0.18)' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(201,242,61,0.15)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: R.pill },
  heroBadgeTxt: { fontFamily: DISP_MED, fontSize: 9.5, letterSpacing: 1.1, color: '#C9F23D' },
  heroTitle: { marginTop: 14, fontFamily: DISP, fontSize: 26, lineHeight: 29, letterSpacing: -0.6, color: '#F5F8F2' },
  heroSub: { marginTop: 6, fontFamily: BODY, fontSize: 13, lineHeight: 18, color: 'rgba(245,248,242,0.78)' },
  heroCta: { marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: C.lime, borderRadius: R.pill, height: 50 },
  heroCtaPlus: { fontFamily: DISP, fontSize: 22, color: C.onLime, marginTop: -2 },
  heroCtaTxt: { fontFamily: DISP_MED, fontSize: 15.5, color: C.onLime },

  create: { backgroundColor: C.surface, borderRadius: 20, padding: 14, gap: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  fieldLabel: { fontFamily: DISP_MED, fontSize: 11, letterSpacing: 1.1, color: C.dim, textTransform: 'uppercase', marginTop: 2 },
  chipsRow: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: R.md, backgroundColor: C.ink2, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  chipOn: { backgroundColor: C.lime, borderColor: C.lime },
  chipTxt: { fontFamily: DISP_MED, fontSize: 12.5, color: C.dim },
  chipTxtOn: { color: C.onLime },
  formatHint: { fontFamily: BODY, fontSize: 11.5, color: C.dim2 },

  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  num: { width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink2, alignItems: 'center', justifyContent: 'center' },
  numTxt: { fontFamily: DISP_MED, fontSize: 12, color: C.lime },
  input: { flex: 1, height: 46, borderRadius: R.md, paddingHorizontal: 12, backgroundColor: C.ink2, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, fontFamily: BODY, fontSize: 15, color: C.text },
  rowBtns: { flexDirection: 'row', gap: 16, paddingVertical: 2 },
  addTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.lime },
  removeTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.dim },
  hint: { fontFamily: BODY, fontSize: 11.5, color: C.amber },

  pairCard: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.ink2, borderRadius: R.lg, padding: 10, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  pairTag: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(201,242,61,0.12)', alignItems: 'center', justifyContent: 'center' },
  pairNum: { width: 24, alignItems: 'center' },
  pairNumTxt: { fontFamily: DISP, fontSize: 14, color: C.dim },

  start: { marginTop: 6, height: 52, borderRadius: R.pill, backgroundColor: C.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  startTxt: { fontFamily: DISP_MED, fontSize: 15.5, color: C.onLime },

  listHead: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  listTitle: { fontFamily: DISP, fontSize: 20, letterSpacing: -0.3, color: C.text },
  listCount: { fontFamily: DISP_MED, fontSize: 13, color: C.dim },
  filters: { flexDirection: 'row', gap: 6 },
  filter: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: R.pill, backgroundColor: C.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  filterOn: { backgroundColor: C.lime, borderColor: C.lime },
  filterTxt: { fontFamily: DISP_MED, fontSize: 12, color: C.dim },
  filterTxtOn: { color: C.onLime },

  gameRow: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.surface, borderRadius: 18, padding: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  gameIcon: { width: 46, height: 46, borderRadius: 15, backgroundColor: 'rgba(201,242,61,0.12)', alignItems: 'center', justifyContent: 'center' },
  gameTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  gameTitle: { fontFamily: DISP_MED, fontSize: 15.5, color: C.text },
  status: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.pill },
  statusLive: { backgroundColor: C.lime },
  statusDone: { backgroundColor: C.surface2 },
  statusTxt: { fontFamily: DISP_MED, fontSize: 9.5, letterSpacing: 0.4, textTransform: 'uppercase' },
  gameMeta: { fontFamily: BODY, fontSize: 12, color: C.dim, marginTop: 3 },
  empty: { paddingVertical: 26, alignItems: 'center' },
  emptyTxt: { fontFamily: BODY, fontSize: 13, color: C.dim2, textAlign: 'center', maxWidth: 280 },
}));
