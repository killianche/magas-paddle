// Экран игры: очки сохраняются сразу после каждого тапа — кнопки «Сохранить»
// нет. Промахнулись — «−» рядом со счётом возвращает очко назад.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { C, DISP, DISP_MED, BODY, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { Card, PrimaryButton, Segmented } from '../../src/selfgame/ui';
import { IconChevron, IconTrophy, IconUsers, IconCheck } from '../../src/components/icons';
import { Confetti } from '../../src/selfgame/Confetti';
import {
  americanoStandings, applyPoint, currentRoundMatches, formatName,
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
  const [celebrate, setCelebrate] = useState(false);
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

  const rows: StandingRow[] = useMemo(() => {
    if (!game) return [];
    return game.format === 'americano' ? americanoStandings(game) : teamStandings(game);
  }, [game]);

  const bump = useCallback((matchId: string, side: 'a' | 'b', delta: number) => {
    Haptics.selectionAsync();
    const g = getGame(String(id));
    if (!g) return;
    const next = applyPoint(g, matchId, side, delta);
    updateGame(next);
    if (next.status === 'done' && g.status !== 'done') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCelebrate(true);
    }
  }, [id]);

  if (!game) {
    return (
      <View style={s.empty}>
        <Text style={s.emptyTxt}>Игра не найдена</Text>
        <PrimaryButton title="К списку" onPress={() => router.replace('/(tabs)/self-game')} style={{ marginTop: 12 }} />
      </View>
    );
  }

  const isAmericano = game.format === 'americano';
  const current = currentRoundMatches(game);
  const roundDone = current.length > 0 && current.every(m => m.done);
  const totalRounds = isAmericano
    ? Math.max(1, game.players.length - 1)
    : Math.max(...game.matches.map(m => m.round));
  const winnerName = (() => {
    if (isAmericano) return rows[0]?.name;
    const last = [...game.matches].sort((a, b) => b.round - a.round)[0];
    const w = last ? matchWinner(last) : null;
    return w && last ? (w === 'a' ? last.a : last.b)?.join(' / ') : rows[0]?.name;
  })();

  return (
    <View style={s.fill}>
      <ScrollView style={s.fill} contentContainerStyle={s.page}>
        <View style={s.nav}>
          <Text style={s.navTitle}>{formatName(game.format)}</Text>
          <View style={s.timer}>
            <Text style={s.timerTxt}>{pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}</Text>
            <Pressable onPress={() => setRunning(v => !v)} hitSlop={8}>
              <Text style={s.timerBtn}>{running ? 'Стоп' : 'Старт'}</Text>
            </Pressable>
          </View>
        </View>

        <Text style={s.meta}>
          Раунд {game.round} из {totalRounds}
          {' · '}
          {isAmericano ? `${game.players.length} игроков` : `${game.teams.length} пар`}
        </Text>

        <Segmented
          items={[{ id: 'rounds', label: 'Матчи' }, { id: 'table', label: 'Таблица' }]}
          value={tab}
          onChange={setTab}
        />

        {tab === 'table' ? (
          <Card style={{ marginTop: 12 }}>
            <View style={[s.trow, s.thead]}>
              <Text style={[s.th, { flex: 1, textAlign: 'left' }]}>Игрок</Text>
              <Text style={s.th}>И</Text>
              <Text style={s.th}>П</Text>
              <Text style={[s.th, { width: 56 }]}>Очки</Text>
            </View>
            {rows.map((r, i) => (
              <View key={r.name} style={[s.trow, i > 0 && s.trowBorder]}>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {i === 0 && <IconTrophy size={13} color={C.amber} />}
                  <Text style={[s.td, { flex: 1 }, i === 0 && { fontFamily: DISP_MED }]} numberOfLines={1}>{r.name}</Text>
                </View>
                <Text style={s.td}>{r.played}</Text>
                <Text style={s.td}>{r.wins}</Text>
                <View style={[s.points, i === 0 && s.pointsTop]}>
                  <Text style={[s.pointsTxt, i === 0 && { color: C.onLime }]}>{r.points}</Text>
                </View>
              </View>
            ))}
          </Card>
        ) : (
          <>
            {groupByRound(game.matches).map(([rn, list]) => (
              <View key={rn} style={{ gap: 8, marginTop: 12 }}>
                <Text style={s.roundTitle}>{isAmericano || game.format === 'roundrobin' ? `Раунд ${rn}` : `Круг ${rn}`}</Text>
                {list.map(m => (
                  <MatchCard
                    key={m.id}
                    m={m}
                    active={Boolean(m.a && m.b)}
                    onBump={(side, d) => bump(m.id, side, d)}
                  />
                ))}
              </View>
            ))}

            {isAmericano && game.status !== 'done' && (
              roundDone
                ? <PrimaryButton title="Следующий раунд" style={{ marginTop: 12 }}
                    onPress={() => { updateGame(nextAmericanoRound(game)); setSeconds(0); setRunning(false); }} />
                : <Text style={s.hint}>Тапните по команде, чтобы добавить очко</Text>
            )}

            {game.status === 'done' && (
              <PrimaryButton title="Итоги игры" style={{ marginTop: 12 }} onPress={() => setCelebrate(true)} />
            )}
          </>
        )}
      </ScrollView>

      {celebrate && (
        <View style={s.overlay}>
          <Confetti run={celebrate} />
          <View style={s.winnerCard}>
            <View style={s.winnerIcon}><IconTrophy size={30} color={C.amber} /></View>
            <Text style={s.winnerLabel}>Победитель</Text>
            <Text style={s.winnerName}>{winnerName ?? '—'}</Text>
            <Text style={s.winnerSub}>{formatName(game.format)}</Text>
            <PrimaryButton title="Таблица" onPress={() => { setCelebrate(false); setTab('table'); }} style={{ width: '100%', marginTop: 8 }} />
            <Pressable onPress={() => router.replace('/(tabs)/self-game')} style={s.doneLink}>
              <Text style={s.doneTxt}>Готово</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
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
  m, active, onBump,
}: {
  m: Match;
  active: boolean;
  onBump: (side: 'a' | 'b', delta: number) => void;
}) {
  const winner = matchWinner(m);
  const ready = Boolean(m.a && m.b);
  return (
    <Card>
      <View style={s.matchHead}>
        <Text style={s.court}>Корт {m.court}</Text>
        {m.done
          ? <View style={s.doneTag}><IconCheck size={11} color={C.onLime} /><Text style={s.doneTagTxt}>Готово</Text></View>
          : ready ? <Text style={s.liveTag}>в игре</Text> : null}
      </View>
      {(['a', 'b'] as const).map(side => {
        const name = (side === 'a' ? m.a : m.b)?.join(' / ') ?? 'Победитель пары';
        const val = (side === 'a' ? m.scoreA : m.scoreB) ?? 0;
        const isWinner = m.done && winner === side;
        return (
          <View key={side} style={[s.teamRow, isWinner && s.teamWin]}>
            <Text style={[s.teamName, isWinner && { color: C.lime }]} numberOfLines={2}>{name}</Text>
            <View style={s.scoreControls}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Убрать очко: ${name}`}
                disabled={!ready || val === 0}
                onPress={() => onBump(side, -1)}
                style={({ pressed }) => [s.bigMinus, (!ready || val === 0) && { opacity: 0.3 }, pressed && { opacity: 0.6 }]}>
                <Text style={s.bigMinusTxt}>−</Text>
              </Pressable>
              <View style={[s.scoreBox, isWinner && s.scoreBoxWin]}>
                <Text style={[s.scoreTxt, isWinner && { color: C.onLime }]}>{val}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Добавить очко: ${name}`}
                disabled={!ready}
                onPress={() => onBump(side, 1)}
                style={({ pressed }) => [s.bigPlus, !ready && { opacity: 0.3 }, pressed && { opacity: 0.75 }]}>
                <Text style={s.bigPlusTxt}>+</Text>
              </Pressable>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  page: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: TAB_SPACE, gap: 10 },
  empty: { flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', padding: 24 },
  emptyTxt: { fontFamily: DISP_MED, fontSize: 16, color: C.text },

  nav: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  navBack: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginLeft: -6 },
  navTitle: { flex: 1, fontFamily: DISP_MED, fontSize: 17, color: C.text },
  timer: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.surface, borderRadius: 9, paddingHorizontal: 10, height: 32, borderWidth: StyleSheet.hairlineWidth, borderColor: C.lineSoft },
  timerTxt: { fontFamily: DISP_MED, fontSize: 14, color: C.text, fontVariant: ['tabular-nums'] },
  timerBtn: { fontFamily: DISP_MED, fontSize: 12, color: C.lime },
  meta: { fontFamily: BODY, fontSize: 13, color: C.dim, marginTop: -4 },

  roundTitle: { fontFamily: DISP_MED, fontSize: 15, color: C.text },

  matchHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: 10 },
  court: { fontFamily: BODY, fontSize: 12, color: C.dim },
  liveTag: { fontFamily: BODY, fontSize: 12, color: C.dim2 },
  doneTag: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: C.lime, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  doneTagTxt: { fontFamily: DISP_MED, fontSize: 10, color: C.onLime, textTransform: 'uppercase', letterSpacing: 0.3 },

  teamRow: { paddingHorizontal: 12, paddingVertical: 10, marginTop: 8, gap: 8, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineSoft },
  teamWin: { backgroundColor: 'rgba(201,242,61,0.08)' },
  teamName: { fontFamily: DISP_MED, fontSize: 16, color: C.text },
  scoreControls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 4 },
  bigMinus: { flex: 1, height: 64, borderRadius: 14, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  bigMinusTxt: { fontFamily: DISP, fontSize: 30, color: C.dim, lineHeight: 34 },
  scoreBox: { width: 96, height: 64, borderRadius: 14, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  scoreBoxWin: { backgroundColor: C.lime },
  scoreTxt: { fontFamily: DISP, fontSize: 36, color: C.text, fontVariant: ['tabular-nums'], lineHeight: 40 },
  bigPlus: { flex: 1, height: 64, borderRadius: 14, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  bigPlusTxt: { fontFamily: DISP, fontSize: 30, color: C.onLime, lineHeight: 34 },

  table: { backgroundColor: C.surface },
  trow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 11 },
  thead: {},
  trowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineSoft },
  th: { fontFamily: BODY, fontSize: 11, color: C.dim, width: 26, textAlign: 'center' },
  td: { fontFamily: BODY, fontSize: 14, color: C.text, width: 26, textAlign: 'center', fontVariant: ['tabular-nums'] },
  points: { minWidth: 44, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7, backgroundColor: C.ink2, alignItems: 'center' },
  pointsTop: { backgroundColor: C.lime },
  pointsTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.text, fontVariant: ['tabular-nums'] },

  hint: { fontFamily: BODY, fontSize: 12.5, color: C.dim2, textAlign: 'center', marginTop: 10 },

  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(2,7,5,0.8)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  winnerCard: { width: '100%', backgroundColor: C.surface, borderRadius: 18, padding: 20, alignItems: 'center', gap: 4, borderWidth: StyleSheet.hairlineWidth, borderColor: C.lineSoft },
  winnerIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(240,169,59,0.12)', alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  winnerLabel: { fontFamily: BODY, fontSize: 12, color: C.dim },
  winnerName: { fontFamily: DISP, fontSize: 24, color: C.text, textAlign: 'center' },
  winnerSub: { fontFamily: BODY, fontSize: 12.5, color: C.dim2, marginBottom: 6 },
  doneLink: { paddingVertical: 10 },
  doneTxt: { fontFamily: BODY, fontSize: 14, color: C.dim, textDecorationLine: 'underline' },
}));
