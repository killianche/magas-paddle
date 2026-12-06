import { useCallback, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn } from '../../src/components/ui';
import { Loading } from '../../src/components/status';
import { plural } from '../../src/dates';
import { C, DISP, DISP_MED, S, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { Field, FormatIcon, GameHero, Segmented, SelectRow, TextAction, gameStyles } from '../../src/selfgame/ui';
import { RulesEditor } from '../../src/selfgame/rules';
import { FORMATS, createGame, defaultRules, formatName, roundCount, rulesFor, type Format, type GameRules, type Pair } from '../../src/selfgame/model';
import { addGame, useGames } from '../../src/selfgame/store';

const SIZES = {
  americano: [4, 8, 12, 16],
  playoff: [4, 8, 16],
  roundrobin: [2, 3, 4, 5, 6, 7, 8],
};
type Filter = 'all' | 'live' | 'done';

export default function SelfGame() {
  useTheme();
  const insets = useSafeAreaInsets();
  const { games, ready } = useGames();
  const { repeat } = useLocalSearchParams<{ repeat?: string }>();
  const scroll = useRef<ScrollView>(null);
  const started = useRef(false);
  const [creating, setCreating] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [format, setFormat] = useState<Format>('americano');
  const [names, setNames] = useState<string[]>([]);
  const [sizes, setSizes] = useState<Partial<Record<Format, number>>>({});
  const [custom, setCustom] = useState<Partial<Record<Format, GameRules>>>({});
  const [attempted, setAttempted] = useState(false);

  const americano = format === 'americano';
  const groupSize = americano ? 1 : 2;
  const permitted = SIZES[format];
  const extent = names.reduce((size, name, index) => name.trim() ? index + 1 : size, 0);
  const count = sizes[format] ?? permitted.find(size => size * groupSize >= extent) ?? permitted[permitted.length - 1];
  const roster = Array.from({ length: count * groupSize }, (_, index) => names[index]?.trim() ?? '');
  const players = americano ? roster : [];
  const teams = americano ? [] : Array.from({ length: count }, (_, index): Pair => [roster[index * 2], roster[index * 2 + 1]]);
  const unique = new Set(roster.map(name => name.toLocaleLowerCase('ru'))).size === roster.length;
  const rosterError = roster.some(name => !name) ? 'Заполните все имена.' : !unique ? 'Укажите разные имена или добавьте фамилии.' : null;
  const selectedRules = custom[format] ?? defaultRules(players.length);
  const rules = americano ? { ...selectedRules, rounds: Math.min(selectedRules.rounds, players.length - 1) } : selectedRules;
  const roundsLabel = `${rules.rounds} ${plural(rules.rounds, 'раунд', 'раунда', 'раундов')}`;

  useFocusEffect(useCallback(() => {
    if (!repeat || !ready) return;
    const game = games.find(item => item.id === repeat && item.status === 'done');
    router.setParams({ repeat: '' });
    if (!game) return;
    const singles = game.format === 'americano';
    started.current = false;
    setFormat(game.format);
    setNames(singles ? game.players : game.teams.flat());
    setSizes({ [game.format]: singles ? game.players.length : game.teams.length });
    setCustom({ [game.format]: rulesFor(game) });
    setAttempted(false);
    setShowRules(false);
    setCreating(true);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [games, ready, repeat]));

  function editName(index: number, value: string) {
    setSizes(current => current[format] === undefined ? { ...current, [format]: count } : current);
    setNames(current => Array.from({ length: Math.max(current.length, index + 1) },
      (_, position) => position === index ? value : current[position] ?? ''));
  }

  function closeCreation() {
    setShowRules(false);
    setCreating(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  useFocusEffect(useCallback(() => {
    if (!creating) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showRules) setShowRules(false);
      else closeCreation();
      return true;
    });
    return () => subscription.remove();
  }, [creating, showRules]));

  function start() {
    setAttempted(true);
    if (rosterError || started.current) return;
    started.current = true;
    const game = createGame({ format, title: '', players, teams, rules });
    addGame(game);
    setFilter('all');
    closeCreation();
    router.push({ pathname: '/self-game/session', params: { id: game.id } });
  }

  if (!ready) return <Loading note="Открываем свои игры" />;

  const visible = filter === 'all' ? games : games.filter(game => game.status === filter);
  return <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[gameStyles.content, { paddingTop: insets.top + S.md, paddingBottom: TAB_SPACE + insets.bottom }]}>
      {!creating ? <>
        <GameHero title="Своя игра" subtitle="Мини-турнир для своей компании. Выберите формат и ведите счёт на корте." />
        <Btn title="Создать игру" onPress={() => {
          started.current = false;
          setFormat('americano'); setNames([]); setSizes({}); setCustom({});
          setAttempted(false); setShowRules(false); setCreating(true);
          scroll.current?.scrollTo({ y: 0, animated: false });
        }} />
        <Text accessibilityRole="header" style={gameStyles.heading}>Мои игры</Text>
        {games.length ? <Segmented<Filter> value={filter} onChange={setFilter} items={[
          { id: 'all', label: 'Все' }, { id: 'live', label: 'Активные' }, { id: 'done', label: 'Завершённые' },
        ]} /> : null}
        {visible.map(game => {
          const americano = game.format === 'americano';
          const count = americano ? game.players.length : game.teams.length;
          const members = americano ? plural(count, 'игрок', 'игрока', 'игроков') : plural(count, 'пара', 'пары', 'пар');
          return <SelectRow key={game.id} title={formatName(game.format)} icon={<FormatIcon format={game.format} />}
            subtitle={`${count} ${members} · ${game.status === 'done' ? 'Завершена' : `Раунд ${game.round} из ${roundCount(game)}`}`}
            onPress={() => router.push({ pathname: '/self-game/session', params: { id: game.id } })} />;
        })}
        {!visible.length ? <Text style={s.empty}>{games.length ? 'В этой вкладке пока нет игр.' : 'Здесь появятся ваши игры.'}</Text> : null}
      </> : <>
        <TextAction title="‹ Мои игры" onPress={closeCreation} />
        <Text accessibilityRole="header" style={gameStyles.title}>Новая игра</Text>
        <Segmented value={format} onChange={value => {
          setFormat(value);
          setAttempted(false);
          setShowRules(false);
        }} items={FORMATS.map(item => ({ id: item.id, label: item.name }))} />
        <Text style={gameStyles.meta}>{FORMATS.find(item => item.id === format)?.short}</Text>
        <SelectRow title="Правила игры" expanded={showRules} subtitle={rules.scoring === 'total'
          ? `${rules.points} ${plural(rules.points, 'очко', 'очка', 'очков')} на матч · ${roundsLabel}`
          : `До ${rules.points} ${rules.points === 1 ? 'очка' : 'очков'}${americano ? ` · ${roundsLabel}` : ''}`}
          onPress={() => setShowRules(open => !open)} />
        {showRules ? <RulesEditor format={format} rules={rules} maxRounds={players.length - 1}
          onSave={next => { setCustom(current => ({ ...current, [format]: next })); setShowRules(false); }}
          onCancel={() => setShowRules(false)} /> : null}
        <Text accessibilityRole="header" style={gameStyles.heading}>{americano ? 'Игроки' : 'Пары'}</Text>
        {format === 'roundrobin'
          ? <View style={[gameStyles.surface, s.stepper]}>
              <Text style={[gameStyles.meta, s.grow]}>Количество пар</Text>
              <TextAction title="−" label="Убрать пару" disabled={count <= 2}
                onPress={() => setSizes(current => ({ ...current, roundrobin: count - 1 }))} />
              <Text style={s.index} accessibilityLiveRegion="polite">{count}</Text>
              <TextAction title="+" label="Добавить пару" disabled={count >= 8}
                onPress={() => setSizes(current => ({ ...current, roundrobin: count + 1 }))} />
            </View>
          : <Segmented value={String(count)} onChange={value => setSizes(current => ({ ...current, [format]: Number(value) }))}
              items={permitted.map(size => ({ id: String(size), label: String(size) }))} />}
            <View style={s.roster}>
              {americano ? players.map((_, i) => <View key={i} style={s.nameRow}>
                <Text style={s.index}>{i + 1}</Text>
                <Field accessibilityLabel={`Игрок ${i + 1}`} placeholder="Имя игрока" maxLength={48}
                  value={names[i] ?? ''} autoCapitalize="words" style={s.grow}
                  onChangeText={value => editName(i, value)} />
              </View>) : teams.map((pair, i) => <View key={i} style={s.pair}>
                <Text style={s.label}>Пара {i + 1}</Text>
                <View style={s.pairFields}>{pair.map((_, j) => <Field key={j} accessibilityLabel={`Пара ${i + 1}, игрок ${j + 1}`}
                  placeholder={j === 0 ? 'Первый игрок' : 'Второй игрок'} value={names[i * 2 + j] ?? ''} autoCapitalize="words" maxLength={48}
                  onChangeText={value => editName(i * 2 + j, value)} />)}</View>
              </View>)}
            </View>
        {attempted && rosterError ? <Text accessibilityRole="alert" style={gameStyles.error}>{rosterError}</Text> : null}
        <Btn title="Начать игру" onPress={start} />
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  stepper: { paddingHorizontal: S.md, flexDirection: 'row', alignItems: 'center' },
  label: { fontFamily: DISP_MED, color: C.dim, fontSize: 13 },
  roster: { gap: S.sm },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  index: { width: 28, textAlign: 'center', fontFamily: DISP, color: C.accent, fontSize: 15 },
  grow: { flex: 1, minWidth: 0 },
  pair: { ...gameStyles.surface, flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.sm },
  pairFields: { flex: 1, minWidth: 0, gap: S.xs },
  empty: { ...gameStyles.meta, ...gameStyles.surface, textAlign: 'center', padding: S.xl },
}));
