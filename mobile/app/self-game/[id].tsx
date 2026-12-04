// Экран своей игры: раунды, счёт, таймер и таблица.
// Всё считается локально — ни сервера, ни аккаунта.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { C, R, S, DISP, DISP_MED, BODY, TAB_SPACE, HIT, sheet, useTheme } from '../../src/theme';
import { Btn, SectionTitle } from '../../src/components/ui';
import { IconChevron } from '../../src/components/icons';
import {
  advancePlayoff, americanoStandings, currentRoundMatches, formatName,
  matchWinner, nextAmericanoRound, teamStandings, type Game, type Match, type StandingRow,
} from '../../src/selfgame/model';
import { getGame, updateGame, useGames } from '../../src/selfgame/store';

const pad = (n: number) => String(n).padStart(2, '0');

export default function SelfGameScreen() {
  useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  useGames();
  const game = getGame(String(id));
  const [tab, setTab] = useState<'rounds' | 'table'>('rounds');
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [scores, setScores] = useState<Record<string, [string, string]>>({});
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      return;
    }
    timer.current = setInterval(() => setSeconds(v => v + 1), 1000);
    return () => { if (timer.current) clearInterval(timer.current); };
  }, [running]);

  const save = useCallback((g: Game, m: Match, a: number | null, b: number | null) => {
    if (a === null || b === null || a < 0 || b < 0) return;
    const matches = g.matches.map(x => (x.id === m.id ? { ...x, scoreA: a, scoreB: b, done: true } : x));
    let next: Game = { ...g, matches };
    if (g.format === 'playoff') next = advancePlayoff({ ...next, matches }, m.id);
    updateGame(next);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, []);

  if (!game) {
    return (
      <View style={s.empty}>
        <Text style={s.emptyTxt}>Игра не найдена</Text>
        <Btn title="К списку" onPress={() => router.replace('/(tabs)/self-game')} />
      </View>
    );
  }

  const isAmericano = game.format === 'americano';
  const rows: StandingRow[] = isAmericano ? americanoStandings(game) : teamStandings(game);
  const matches = tab === 'rounds' ? game.matches : [];
  const round = game.round;
  const current = currentRoundMatches(game);
  const roundDone = current.length > 0 && current.every(m => m.done);
  const totalRounds = isAmericano ? game.players.length - 1 : Math.max(...game.matches.map(m => m.round));
  const finished = game.status === 'done' || (!isAmericano && game.matches.every(m => m.done) && game.format === 'playoff');

  const winnerName = (() => {
    if (isAmericano) return rows[0]?.name;
    const last = game.matches[game.matches.length - 1];
    const w = last ? matchWinner(last) : null;
    return w && last ? (w === 'a' ? last.a : last.b)?.join(' / ') : rows[0]?.name;
  })();

  const finish = () => {
    Alert.alert('Завершить игру?', 'Итоги останутся в списке.', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Завершить', style: 'destructive', onPress: () => { updateGame({ ...game, status: 'done' }); setTab('table'); } },
    ]);
  };

  return (
    <ScrollView style={s.fill} contentContainerStyle={s.page}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.eyebrow}>{formatName(game.format).toUpperCase()}</Text>
          <Text style={s.h1}>{game.title}</Text>
          <Text style={s.meta}>
            {isAmericano ? `${game.players.length} игроков` : `${game.teams.length} пар`} · раунд {game.round} из {totalRounds}
          </Text>
        </View>
        <View style={s.timer}>
          <Text style={s.timerTxt}>{pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}</Text>
          <View style={s.timerBtns}>
            <Pressable onPress={() => setRunning(v => !v)} style={s.timerBtn}>
              <Text style={s.timerBtnTxt}>{running ? 'Пауза' : 'Старт'}</Text>
            </Pressable>
            <Pressable onPress={() => { setRunning(false); setSeconds(0); }} style={s.timerBtn}>
              <Text style={s.timerBtnTxt}>Сброс</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={s.tabs}>
        <Pressable onPress={() => setTab('rounds')} style={[s.tabBtn, tab === 'rounds' && s.tabOn]}>
          <Text style={[s.tabTxt, tab === 'rounds' && s.tabTxtOn]}>Матчи</Text>
        </Pressable>
        <Pressable onPress={() => setTab('table')} style={[s.tabBtn, tab === 'table' && s.tabOn]}>
          <Text style={[s.tabTxt, tab === 'table' && s.tabTxtOn]}>Таблица</Text>
        </Pressable>
      </View>

      {tab === 'table' ? (
        <View style={s.table}>
          <View style={[s.trow, s.thead]}>
            <Text style={[s.th, { flex: 1 }]}>Игрок</Text>
            <Text style={s.th}>И</Text>
            <Text style={s.th}>П</Text>
            <Text style={[s.th, { width: 54 }]}>Очки</Text>
          </View>
          {rows.map((r, i) => (
            <View key={r.name} style={s.trow}>
              <Text style={[s.td, { flex: 1 }, i === 0 && s.tdTop]} numberOfLines={1}>{r.name}</Text>
              <Text style={s.td}>{r.played}</Text>
              <Text style={s.td}>{r.wins}</Text>
              <Text style={[s.td, { width: 54, fontFamily: DISP_MED }]}>{r.points}</Text>
            </View>
          ))}
        </View>
      ) : (
        <>
          {groupByRound(matches).map(([rn, list]) => (
            <View key={rn} style={{ gap: 8 }}>
              <SectionTitle>{isAmericano || game.format === 'roundrobin' ? `Раунд ${rn}` : `Круг ${rn}`}</SectionTitle>
              {list.map(m => (
                <MatchCard
                  key={m.id}
                  m={m}
                  editable={!game.matches.find(x => x.id === m.id)?.done && game.status !== 'done'}
                  onSave={(a, b) => save(game, m, a, b)}
                  values={scores[m.id] ?? ['', '']}
                  onChange={(a, b) => setScores(prev => ({ ...prev, [m.id]: [a, b] }))}
                />
              ))}
            </View>
          ))}

          {isAmericano && game.status !== 'done' && (
            roundDone
              ? <Btn title={`Следующий раунд (${round + 1})`} onPress={() => { updateGame(nextAmericanoRound(game)); setSeconds(0); setRunning(false); }} />
              : <Text style={s.hint}>Заполните счёт всех матчей раунда, чтобы продолжить</Text>
          )}

          {game.status !== 'done' && (finished || (!isAmericano && game.format === 'playoff' && game.matches.at(-1)?.done)) && (
            <Btn title="Итоги игры" onPress={() => setTab('table')} />
          )}
          {game.status !== 'done' && tab === 'rounds' && (
            <Pressable onPress={finish} style={s.finish}><Text style={s.finishTxt}>Завершить игру</Text></Pressable>
          )}
          {game.status === 'done' && (
            <View style={s.winner}>
              <Text style={s.winnerLabel}>ПОБЕДИТЕЛЬ</Text>
              <Text style={s.winnerName}>{winnerName ?? '—'}</Text>
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}

function groupByRound(matches: Match[]): Array<[number, Match[]]> {
  const map = new Map<number, Match[]>();
  for (const m of matches) {
    const list = map.get(m.round) ?? [];
    list.push(m);
    map.set(m.round, list);
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]);
}

function MatchCard({
  m, editable, onSave, values, onChange,
}: {
  m: Match;
  editable: boolean;
  onSave: (a: number | null, b: number | null) => void;
  values: [string, string];
  onChange: (a: string, b: string) => void;
}) {
  const winner = matchWinner(m);
  const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')));
  const canSave = num(values[0]) !== null && num(values[1]) !== null;
  const nameA = m.a ? m.a.join(' / ') : '—';
  const nameB = m.b ? m.b.join(' / ') : '—';
  return (
    <View style={s.match}>
      <View style={s.matchTop}>
        <Text style={s.court}>Корт {m.court}</Text>
        {m.done && winner && <Text style={s.winTag}>{winner === 'a' ? 'победа 1' : 'победа 2'}</Text>}
      </View>
      <View style={s.scoreRow}>
        <Text style={[s.team, m.done && winner === 'a' && s.teamWin]} numberOfLines={2}>{nameA}</Text>
        {m.done ? (
          <Text style={s.score}>{m.scoreA} : {m.scoreB}</Text>
        ) : editable ? (
          <View style={s.inputs}>
            <TextInput value={values[0]} onChangeText={v => onChange(v, values[1])}
              keyboardType="number-pad" maxLength={2} style={s.scoreInput} placeholder="0" placeholderTextColor={C.dim2} />
            <Text style={s.colon}>:</Text>
            <TextInput value={values[1]} onChangeText={v => onChange(values[0], v)}
              keyboardType="number-pad" maxLength={2} style={s.scoreInput} placeholder="0" placeholderTextColor={C.dim2} />
          </View>
        ) : (
          <Text style={s.score}>— : —</Text>
        )}
      </View>
      <Text style={[s.team, m.done && winner === 'b' && s.teamWin]} numberOfLines={2}>{nameB}</Text>
      {editable && !m.done && (
        <Pressable onPress={() => onSave(num(values[0]), num(values[1]))} style={[s.save, !canSave && { opacity: 0.45 }]}
          disabled={!canSave}>
          <Text style={s.saveTxt}>Сохранить счёт</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  page: { padding: S.lg, paddingBottom: TAB_SPACE, gap: 12 },
  empty: { flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
  emptyTxt: { fontFamily: DISP_MED, fontSize: 16, color: C.text },
  head: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  eyebrow: { fontFamily: BODY, fontSize: 11, letterSpacing: 1.6, color: C.dim },
  h1: { fontFamily: DISP, fontSize: 26, lineHeight: 30, letterSpacing: -0.6, color: C.text },
  meta: { fontFamily: BODY, fontSize: 12, color: C.dim, marginTop: 2 },
  timer: { backgroundColor: C.surface, borderRadius: R.md, padding: 8, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  timerTxt: { fontFamily: DISP, fontSize: 22, color: C.text, fontVariant: ['tabular-nums'] },
  timerBtns: { flexDirection: 'row', gap: 6, marginTop: 2 },
  timerBtn: { paddingHorizontal: 6, paddingVertical: 3 },
  timerBtnTxt: { fontFamily: DISP_MED, fontSize: 11, color: C.lime },
  tabs: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: R.pill, padding: 3 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: R.pill },
  tabOn: { backgroundColor: C.lime },
  tabTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.dim },
  tabTxtOn: { color: C.onLime },
  match: { backgroundColor: C.surface, borderRadius: R.lg, padding: S.md, gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  matchTop: { flexDirection: 'row', justifyContent: 'space-between' },
  court: { fontFamily: DISP_MED, fontSize: 11, color: C.dim, letterSpacing: 0.6, textTransform: 'uppercase' },
  winTag: { fontFamily: DISP_MED, fontSize: 11, color: C.lime },
  scoreRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  team: { flex: 1, fontFamily: DISP_MED, fontSize: 14, color: C.text },
  teamWin: { color: C.lime },
  score: { fontFamily: DISP, fontSize: 20, color: C.text, fontVariant: ['tabular-nums'] },
  inputs: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  scoreInput: {
    width: 44, height: 40, borderRadius: R.sm, textAlign: 'center',
    backgroundColor: C.ink2, color: C.text, fontFamily: DISP, fontSize: 18,
    borderWidth: StyleSheet.hairlineWidth, borderColor: C.line,
  },
  colon: { fontFamily: DISP, fontSize: 18, color: C.dim },
  save: { marginTop: 4, height: 36, borderRadius: R.md, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  saveTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.onLime },
  hint: { fontFamily: BODY, fontSize: 12, color: C.dim, textAlign: 'center' },
  table: { backgroundColor: C.surface, borderRadius: R.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, overflow: 'hidden' },
  trow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineSoft },
  thead: { borderTopWidth: 0 },
  th: { fontFamily: BODY, fontSize: 10.5, letterSpacing: 0.8, textTransform: 'uppercase', color: C.dim, width: 26, textAlign: 'center' },
  td: { fontFamily: BODY, fontSize: 13, color: C.text, width: 26, textAlign: 'center', fontVariant: ['tabular-nums'] },
  tdTop: { fontFamily: DISP_MED, color: C.lime },
  finish: { alignItems: 'center', paddingVertical: 10 },
  finishTxt: { fontFamily: BODY, fontSize: 12.5, color: C.red },
  winner: { backgroundColor: C.accentSoft, borderRadius: R.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: C.accentBorder, padding: 16, alignItems: 'center', gap: 4 },
  winnerLabel: { fontFamily: BODY, fontSize: 10.5, letterSpacing: 1.4, color: C.dim },
  winnerName: { fontFamily: DISP, fontSize: 24, color: C.lime, textAlign: 'center' },
}));
