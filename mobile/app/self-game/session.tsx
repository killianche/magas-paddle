import { useCallback, useEffect, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconCheck, IconChevron, IconClock, IconGrid, IconTrophy } from '../../src/components/icons';
import { Btn, Pill } from '../../src/components/ui';
import { Loading } from '../../src/components/status';
import { plural } from '../../src/dates';
import { C, DISP, DISP_MED, HIT, R, S, sheet, useTheme } from '../../src/theme';
import { Segmented, SelectRow, TextAction, gameStyles } from '../../src/selfgame/ui';
import { RulesEditor } from '../../src/selfgame/rules';
import {
  adjustScore, americanoStandings, canEditRound, changeRules, currentRoundMatches, formatName, matchRules,
  matchWinner, nextRound, pauseTimer, roundCount, rulesFor, teamStandings, type Game, type Match,
} from '../../src/selfgame/model';
import { getGame, updateGame, useGames } from '../../src/selfgame/store';

export default function SelfGameScreen() {
  useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, games } = useGames();
  const game = games.find(item => item.id === id);
  if (!ready) return <Loading note="Открываем игру" />;
  if (!game) return <View style={s.empty}>
    <Text style={gameStyles.heading}>Игра не найдена</Text>
    <Btn title="К списку игр" onPress={() => router.replace('/(tabs)/self-game')} />
  </View>;
  return <>
    {!router.canGoBack() ? <Stack.Screen options={{
      headerLeft: () => <Pressable accessibilityRole="button" accessibilityLabel="К списку игр"
        style={s.back} onPress={() => router.replace('/(tabs)/self-game')}>
        <View style={s.backIcon}><IconChevron color={C.text} size={20} /></View>
      </Pressable>,
    }} /> : null}
    <GameDetail key={game.id} game={game} />
  </>;
}

function GameDetail({ game }: { game: Game }) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<'matches' | 'table'>('matches');
  const [showRules, setShowRules] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const americano = game.format === 'americano';
  const count = americano ? game.players.length : game.teams.length;
  const member = americano ? plural(count, 'игрок', 'игрока', 'игроков') : plural(count, 'пара', 'пары', 'пар');
  const live = game.status === 'live';
  const rules = rulesFor(game);
  useFocusEffect(useCallback(() => {
    if (!showRules) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      setShowRules(false);
      return true;
    });
    return () => subscription.remove();
  }, [showRules]));
  const current = currentRoundMatches(game);
  const totalRounds = roundCount(game);
  const roundDone = current.length > 0 && current.every(match => match.done);

  const rows = americano ? americanoStandings(game) : teamStandings(game);
  const final = game.matches.find(match => match.round === totalRounds && match.done);
  const winningSide = final ? matchWinner(final) : null;
  const finalWinner = winningSide ? (winningSide === 'a' ? final?.a : final?.b)?.join(' / ') : null;
  const tied = rows.filter(row => row.points === rows[0]?.points && row.wins === rows[0]?.wins && row.diff === rows[0]?.diff);
  const winner = game.format === 'playoff' ? finalWinner : rows[0]?.played ? tied.map(row => row.name).join(', ') : null;

  function record(matchId: string, side: 'a' | 'b', delta: 1 | -1) {
    const latest = getGame(game.id);
    if (!latest) return;
    const next = adjustScore(latest, matchId, side, delta);
    if (next !== latest) updateGame(next);
  }

  return <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled"
      contentContainerStyle={[gameStyles.content, { paddingTop: S.md, paddingBottom: insets.bottom + S.xxl }]}>
        <View style={s.summary}>
          <View style={s.summaryLine}>
            <View style={s.flex}>
              <Text accessibilityRole="header" style={gameStyles.title}>{formatName(game.format)}</Text>
              <Text style={gameStyles.meta}>{count} {member} · Раунд {game.round} из {totalRounds}</Text>
            </View>
            {!live ? <IconTrophy color={C.accent} /> : null}
          </View>
          {live ? <>
            <RoundTimer game={game} complete={roundDone} />
            <SelectRow title="Правила и настройки" expanded={showRules} onPress={() => setShowRules(open => !open)} />
          </> :
            <View style={s.result}>
              <Pill text="Завершена" kind="ok" />
              <Text style={s.name}>{winner ?? 'Итог без победителя'}</Text>
            </View>}
        </View>
        {live && showRules ? <>
          <RulesEditor format={game.format} rules={rules} minRounds={game.round} maxRounds={game.players.length - 1}
            onCancel={() => setShowRules(false)} onSave={newRules => {
              const latest = getGame(game.id);
              if (latest) updateGame(changeRules(latest, newRules));
              setShowRules(false);
            }} />
          <Text style={gameStyles.meta}>Начатые матчи сохраняют свои правила счёта.</Text>
          <TextAction title="Завершить игру досрочно" onPress={() => setConfirmFinish(true)} danger />
        </> : null}
        {!live ? <Btn title="Сыграть ещё раз"
          onPress={() => router.navigate({ pathname: '/(tabs)/self-game', params: { repeat: game.id } })} /> : null}
        <Segmented value={tab} onChange={setTab} items={[{ id: 'matches', label: 'Матчи' }, { id: 'table', label: 'Таблица' }]} />
        {tab === 'table' ? <View style={gameStyles.surface}>
          <View style={s.tableRow}>
            <Text style={[gameStyles.meta, s.flex]}>{americano ? 'Игрок' : 'Пара'}</Text>
            <Text style={s.stat}>Игры</Text><Text style={s.stat}>Поб.</Text><Text style={s.stat}>Очки</Text>
          </View>
          {rows.map((row, i) => <View key={row.name} style={[s.tableRow, s.divider, i === 0 && row.played > 0 && s.leader]}>
            <Text style={s.place}>{i + 1}</Text>
            <Text style={[s.name, s.flex]}>{row.name}</Text>
            <Text style={s.stat}>{row.played}</Text><Text style={s.stat}>{row.wins}</Text><Text style={[s.stat, s.points]}>{row.points}</Text>
          </View>)}
        </View> : <>
          <Text accessibilityRole="header" style={gameStyles.heading}>Раунд {game.round}</Text>
          {current.map(match => <MatchCard key={match.id} match={match} game={game} editable={canEditRound(game)} record={record} />)}
          {live && roundDone && game.round < totalRounds
            ? <Btn title={`Следующий раунд (${game.round + 1})`} onPress={() => {
              const latest = getGame(game.id);
              if (latest?.round === game.round) updateGame(nextRound(latest));
            }} />
            : live && !roundDone && <Text style={gameStyles.meta}>Тапните по паре, чтобы добавить очко. Счёт сохраняется сразу.</Text>}
          {Array.from({ length: game.round - 1 }, (_, i) => game.round - i - 1).map(round => (
            <View key={round} style={s.history}>
              <Text accessibilityRole="header" style={gameStyles.heading}>Раунд {round}</Text>
              {game.matches.filter(match => match.round === round).map(match =>
                <MatchCard key={match.id} match={match} game={game} editable={false} record={record} />)}
            </View>
          ))}
        </>}
    </ScrollView>
    <Modal visible={confirmFinish} animationType="fade" transparent onRequestClose={() => setConfirmFinish(false)}>
      <View style={[s.overlay, { paddingBottom: insets.bottom + S.lg }]}>
        <View style={s.sheet} accessibilityViewIsModal>
          <Text accessibilityRole="header" style={gameStyles.heading}>Завершить игру?</Text>
          <Text style={gameStyles.meta}>Сохранённые результаты останутся в «Моих играх».</Text>
          <Btn title="Завершить игру" kind="danger" onPress={() => {
            const latest = getGame(game.id);
            if (latest) updateGame({ ...pauseTimer(latest), status: 'done', finishedEarly: true });
            setConfirmFinish(false);
            setShowRules(false);
            setTab('table');
          }} />
          <TextAction title="Продолжить игру" onPress={() => setConfirmFinish(false)} />
        </View>
      </View>
    </Modal>
  </KeyboardAvoidingView>;
}

function RoundTimer({ game, complete }: { game: Game; complete: boolean }) {
  const minutes = rulesFor(game).timerMinutes;
  const [now, setNow] = useState(Date.now);
  const elapsed = game.timer?.elapsed ?? 0;
  const startedAt = game.timer?.startedAt;
  const elapsedNow = startedAt === undefined ? elapsed : elapsed + Math.max(0, now - startedAt);
  const seconds = minutes ? Math.max(0, minutes * 60 - Math.floor(elapsedNow / 1000)) : Math.floor(elapsedNow / 1000);
  const active = startedAt !== undefined && (!minutes || seconds > 0);

  useEffect(() => {
    if (!active) return;
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [active]);

  function toggle() {
    const latest = getGame(game.id);
    if (!latest || latest.status !== 'live') return;
    if (active) {
      updateGame(pauseTimer(latest));
    } else {
      const time = Date.now();
      setNow(time);
      updateGame({ ...latest, timer: { elapsed: minutes && seconds === 0 ? 0 : latest.timer?.elapsed ?? 0, startedAt: time } });
    }
  }

  function reset() {
    const latest = getGame(game.id);
    if (latest) updateGame({ ...latest, timer: undefined });
  }

  return <View style={s.timer}>
    <IconClock size={20} color={C.accent} />
    <Text accessibilityLabel={minutes ? 'Таймер' : 'Секундомер'} style={[s.timerValue, s.flex]}>
      {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
    </Text>
    {!complete ? <TextAction title={active ? 'Пауза' : elapsed && seconds ? 'Продолжить' : 'Старт'} onPress={toggle} /> : null}
    {startedAt !== undefined || elapsed > 0 ? <TextAction title="Сброс" onPress={reset} /> : null}
  </View>;
}

function MatchCard({ match, game, editable, record }: {
  match: Match; game: Game; editable: boolean; record: (id: string, side: 'a' | 'b', delta: 1 | -1) => void;
}) {
  const ready = !!(match.a && match.b);
  const won = match.done ? matchWinner(match) : null;
  const rules = matchRules(game, match);
  const target = game.format === 'americano' && rules.scoring === 'total'
    ? `${rules.points} ${plural(rules.points, 'очко', 'очка', 'очков')} на матч` : `До ${rules.points} · отрыв ${rules.winByTwo ? 2 : 1}`;
  return <View style={s.match}>
    <View style={s.court}>
      <IconGrid size={19} color={C.accent} />
      <Text style={s.name}>Корт {match.court}</Text>
      {match.done
        ? <View style={s.saved}><IconCheck size={15} color={C.accent} /><Text style={gameStyles.meta}>Матч завершён</Text></View>
        : ready && editable ? <Text style={s.saved}>{target}</Text> : null}
    </View>
    {(['a', 'b'] as const).map(side => {
      const team = (side === 'a' ? match.a : match.b)?.join(' / ') ?? 'Ожидает соперника';
      const score = (side === 'a' ? match.scoreA : match.scoreB) ?? 0;
      const leading = won === side;
      const label = side === 'a' ? 'первой пары' : 'второй пары';
      const increase = ready && editable && !match.done && score < 999;
      const showMinus = ready && editable;
      return <View key={side} style={s.scoreRow}>
        <Pressable accessibilityRole={increase ? 'button' : undefined} disabled={!increase}
          accessibilityLabel={increase ? `Добавить очко ${label}, корт ${match.court}: ${team}, счёт ${score}` : undefined}
          onPress={() => record(match.id, side, 1)}
          style={({ pressed }) => [s.scoreTeam, increase && s.scoreActive, leading && s.scoreWinner, pressed && s.pressed]}>
          <Text style={[s.team, s.flex, leading && s.won]}>{team}</Text>
          <Text style={[s.score, leading && s.won]}>{score}</Text>
          {increase ? <Text style={s.plus} accessible={false}>+</Text> : null}
        </Pressable>
        {showMinus ? <Pressable accessibilityRole="button"
          accessibilityLabel={`Убрать очко ${label}, корт ${match.court}: ${team}`}
          accessibilityState={{ disabled: score === 0 }} disabled={score === 0}
          onPress={() => record(match.id, side, -1)}
          style={({ pressed }) => [s.minus, score === 0 && s.inactive, pressed && s.pressed]}>
          <Text style={s.minusText}>−</Text>
        </Pressable> : null}
      </View>;
    })}
  </View>;
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: S.lg, backgroundColor: C.scrim },
  sheet: { ...gameStyles.surface, width: '100%', maxWidth: 500, padding: S.xl, gap: S.md },
  back: { minWidth: HIT, minHeight: HIT, justifyContent: 'center' },
  backIcon: { alignSelf: 'flex-start', transform: [{ rotate: '180deg' }] },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.lg, backgroundColor: C.ink },
  flex: { flex: 1, minWidth: 0 },
  summary: { ...gameStyles.surface, padding: S.lg, gap: S.md },
  summaryLine: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  result: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: S.md },
  timer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', backgroundColor: C.surface2, gap: S.md, borderRadius: R.md, paddingHorizontal: S.md },
  timerValue: { color: C.text, fontFamily: DISP, fontSize: 22, minWidth: 65, fontVariant: ['tabular-nums'] },
  history: { gap: S.md },
  match: { ...gameStyles.surface, padding: S.md, gap: S.md },
  court: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: S.sm,
    paddingBottom: S.sm, marginBottom: S.xs, borderBottomWidth: 1, borderBottomColor: C.line },
  saved: { ...gameStyles.meta, flexDirection: 'row', alignItems: 'center', gap: S.xs, marginLeft: 'auto' },
  scoreRow: { flexDirection: 'row', alignItems: 'stretch', gap: S.sm },
  scoreTeam: { flex: 1, minWidth: 0, minHeight: HIT + 8, flexDirection: 'row', alignItems: 'center',
    gap: S.sm, borderRadius: R.md, paddingHorizontal: S.md, paddingVertical: S.sm, backgroundColor: C.surface2 },
  scoreActive: { backgroundColor: C.accentSoft },
  scoreWinner: { backgroundColor: C.accentSoft },
  score: { fontFamily: DISP, fontSize: 26, color: C.text, fontVariant: ['tabular-nums'] },
  plus: { fontFamily: DISP, fontSize: 24, color: C.accent },
  minus: { minWidth: HIT, minHeight: HIT, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: C.line, borderRadius: R.md, paddingHorizontal: S.xs },
  minusText: { fontFamily: DISP_MED, fontSize: 23, color: C.dim },
  pressed: { opacity: .65 },
  inactive: { opacity: .38 },
  team: { fontFamily: DISP_MED, fontSize: 14, color: C.text, paddingVertical: 5 },
  won: { color: C.accent },
  name: { fontFamily: DISP_MED, fontSize: 15, color: C.text },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: S.xs, minHeight: 50, paddingVertical: S.sm, paddingHorizontal: S.md },
  divider: { borderTopWidth: 1, borderTopColor: C.line },
  place: { width: 18, color: C.dim, fontFamily: DISP_MED, fontSize: 12 },
  stat: { width: 41, textAlign: 'right', color: C.dim, fontFamily: DISP_MED, fontSize: 12 },
  points: { fontFamily: DISP, color: C.accent },
  leader: { backgroundColor: C.accentSoft },
}));
