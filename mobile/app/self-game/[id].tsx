// Экран своей игры: очки набираются тапами по команде — не нужно попадать
// в маленькое поле и открывать клавиатуру. Финал — с конфетти.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { C, R, S, DISP, DISP_MED, BODY, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { IconChevron, IconTrophy, IconUsers, IconCheck } from '../../src/components/icons';
import { Confetti } from '../../src/selfgame/Confetti';
import {
  advancePlayoff, americanoStandings, currentRoundMatches, formatName,
  matchWinner, nextAmericanoRound, teamStandings, type Game, type Match, type StandingRow,
} from '../../src/selfgame/model';
import { getGame, updateGame, useGames } from '../../src/selfgame/store';

const pad = (n: number) => String(n).padStart(2, '0');
const POINT_TO_WIN = 11;

export default function SelfGameScreen() {
  useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  useGames();
  const game = getGame(String(id));

  const [tab, setTab] = useState<'rounds' | 'table'>('rounds');
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [draft, setDraft] = useState<Record<string, [number, number]>>({});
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

  const bump = useCallback((match: Match, side: 'a' | 'b', delta: number) => {
    Haptics.selectionAsync();
    setDraft(prev => {
      const base = prev[match.id] ?? [match.scoreA ?? 0, match.scoreB ?? 0];
      const next: [number, number] = side === 'a'
        ? [Math.max(0, base[0] + delta), base[1]]
        : [base[0], Math.max(0, base[1] + delta)];
      return { ...prev, [match.id]: next };
    });
  }, []);

  const save = useCallback((g: Game, m: Match) => {
    const v = draft[m.id] ?? [m.scoreA ?? 0, m.scoreB ?? 0];
    if (v[0] === v[1]) return; // ничья в паделе невозможна — нужен победный счёт
    const matches = g.matches.map(x => (x.id === m.id ? { ...x, scoreA: v[0], scoreB: v[1], done: true } : x));
    let next: Game = { ...g, matches };
    if (g.format === 'playoff') next = advancePlayoff(next, m.id);
    const finished = next.format === 'playoff'
      ? next.matches.every(x => x.done)
      : next.format === 'americano' && next.round >= next.players.length - 1 && currentRoundMatches(next).every(x => x.done);
    if (finished) {
      next = { ...next, status: 'done' };
      setCelebrate(true);
    }
    updateGame(next);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }, [draft]);

  if (!game) {
    return (
      <View style={s.empty}>
        <Text style={s.emptyTxt}>Игра не найдена</Text>
        <Pressable onPress={() => router.replace('/(tabs)/self-game')} style={s.backBtn}>
          <Text style={s.backTxt}>К списку</Text>
        </Pressable>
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
        <LinearGradient colors={['#123A22', '#07160D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.head}>
          <View style={s.headTop}>
            <Pressable onPress={() => router.back()} hitSlop={10}>
              <IconChevron size={20} color={'#F5F8F2'} />
            </Pressable>
            <Text style={s.headFormat}>{formatName(game.format).toUpperCase()}</Text>
          </View>
          <View style={s.headRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.headTitle}>Раунд {game.round} из {totalRounds}</Text>
              <Text style={s.headMeta}>
                {isAmericano ? `${game.players.length} игроков` : `${game.teams.length} пар`}
              </Text>
            </View>
            <View style={s.timer}>
              <Text style={s.timerTxt}>{pad(Math.floor(seconds / 60))}:{pad(seconds % 60)}</Text>
              <View style={s.timerRow}>
                <Pressable onPress={() => setRunning(v => !v)} style={s.timerBtn}>
                  <Text style={s.timerBtnTxt}>{running ? 'Пауза' : 'Старт'}</Text>
                </Pressable>
                <Pressable onPress={() => { setRunning(false); setSeconds(0); }} style={s.timerBtn}>
                  <Text style={s.timerBtnTxt}>Сброс</Text>
                </Pressable>
              </View>
            </View>
          </View>
        </LinearGradient>

        <View style={s.segment}>
          <Pressable onPress={() => setTab('rounds')} style={[s.segBtn, tab === 'rounds' && s.segOn]}>
            <Text style={[s.segTxt, tab === 'rounds' && s.segTxtOn]}>Матчи</Text>
          </Pressable>
          <Pressable onPress={() => setTab('table')} style={[s.segBtn, tab === 'table' && s.segOn]}>
            <Text style={[s.segTxt, tab === 'table' && s.segTxtOn]}>Таблица</Text>
          </Pressable>
        </View>

        {tab === 'table' ? (
          <View style={s.table}>
            <View style={[s.trow, s.thead]}>
              <Text style={[s.th, { flex: 1, textAlign: 'left' }]}>Игрок</Text>
              <Text style={s.th}>И</Text>
              <Text style={s.th}>П</Text>
              <Text style={[s.th, { width: 56 }]}>Очки</Text>
            </View>
            {rows.map((r, i) => (
              <View key={r.name} style={[s.trow, i === 0 && s.trowTop]}>
                <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {i === 0 && <IconTrophy size={14} color={C.amber} />}
                  <Text style={[s.td, { flex: 1 }, i === 0 && s.tdTop]} numberOfLines={1}>{r.name}</Text>
                </View>
                <Text style={s.td}>{r.played}</Text>
                <Text style={s.td}>{r.wins}</Text>
                <View style={[s.points, i === 0 && s.pointsTop]}>
                  <Text style={[s.pointsTxt, i === 0 && { color: C.onLime }]}>{r.points}</Text>
                </View>
              </View>
            ))}
          </View>
        ) : (
          <>
            {groupByRound(game.matches).map(([rn, list]) => (
              <View key={rn} style={{ gap: 10 }}>
                <View style={s.roundHead}>
                  <Text style={s.roundTitle}>{isAmericano || game.format === 'roundrobin' ? `Раунд ${rn}` : `Круг ${rn}`}</Text>
                  <Text style={s.roundMeta}>
                    {list.filter(m => m.done).length}/{list.length}
                  </Text>
                </View>
                {list.map(m => (
                  <MatchCard
                    key={m.id}
                    m={m}
                    draft={draft[m.id]}
                    onBump={(side, d) => bump(m, side, d)}
                    onSave={() => save(game, m)}
                    active={!m.done && rn === game.round && game.status !== 'done'}
                  />
                ))}
              </View>
            ))}

            {isAmericano && game.status !== 'done' && (
              roundDone
                ? <Pressable style={s.nextRound} onPress={() => { updateGame(nextAmericanoRound(game)); setSeconds(0); setRunning(false); setTab('rounds'); }}>
                    <Text style={s.nextRoundTxt}>Следующий раунд</Text>
                    <IconChevron size={18} color={C.onLime} />
                  </Pressable>
                : <Text style={s.hint}>Нажимайте на команду, чтобы добавить очко</Text>
            )}

            {game.status === 'done' && (
              <Pressable style={s.nextRound} onPress={() => setCelebrate(true)}>
                <Text style={s.nextRoundTxt}>Показать итоги</Text>
                <IconTrophy size={18} color={C.onLime} />
              </Pressable>
            )}
          </>
        )}
      </ScrollView>

      {celebrate && (
        <View style={s.overlay}>
          <Confetti run={celebrate} />
          <View style={s.card}>
            <View style={s.cardIcon}><IconTrophy size={34} color={C.amber} /></View>
            <Text style={s.cardLabel}>ПОБЕДИТЕЛЬ</Text>
            <Text style={s.cardName}>{winnerName ?? '—'}</Text>
            <Text style={s.cardSub}>{formatName(game.format)} · {isAmericano ? `${game.players.length} игроков` : `${game.teams.length} пар`}</Text>
            <Pressable style={s.cardBtn} onPress={() => { setCelebrate(false); setTab('table'); }}>
              <Text style={s.cardBtnTxt}>Таблица</Text>
            </Pressable>
            <Pressable style={s.cardGhost} onPress={() => router.replace('/(tabs)/self-game')}>
              <Text style={s.cardGhostTxt}>Готово</Text>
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
  m, draft, onBump, onSave, active,
}: {
  m: Match;
  draft?: [number, number];
  onBump: (side: 'a' | 'b', delta: number) => void;
  onSave: () => void;
  active: boolean;
}) {
  const a = draft ? draft[0] : (m.scoreA ?? 0);
  const b = draft ? draft[1] : (m.scoreB ?? 0);
  const winner = matchWinner(m);
  const nameA = m.a ? m.a.join(' / ') : 'Победитель пары';
  const nameB = m.b ? m.b.join(' / ') : 'Победитель пары';
  const ready = m.a && m.b;
  const points = Math.max(a, b);
  return (
    <View style={s.match}>
      <View style={s.matchHead}>
        <Text style={s.court}>Корт {m.court}</Text>
        {m.done ? (
          <View style={s.winTag}><IconCheck size={11} color={C.onLime} /><Text style={s.winTagTxt}>Счёт записан</Text></View>
        ) : points >= POINT_TO_WIN ? (
          <Text style={s.matchHint}>победный счёт</Text>
        ) : null}
      </View>

      {(['a', 'b'] as const).map(side => {
        const name = side === 'a' ? nameA : nameB;
        const val = side === 'a' ? a : b;
        const isWinner = m.done && winner === side;
        const isLoser = m.done && winner !== null && winner !== side;
        return (
          <Pressable
            key={side}
            disabled={!active || !ready || m.done}
            onPress={() => onBump(side, 1)}
            style={({ pressed }) => [
              s.teamRow,
              pressed && active && !m.done && s.teamPressed,
              isWinner && s.teamWin,
            ]}>
            <View style={s.teamIcon}><IconUsers size={16} color={isWinner ? C.onLime : C.lime} /></View>
            <Text style={[s.teamName, isLoser && { opacity: 0.55 }, isWinner && { color: C.lime }]} numberOfLines={1}>
              {name}
            </Text>
            <View style={[s.scoreBox, isWinner && s.scoreBoxWin]}>
              <Text style={[s.scoreTxt, isWinner && { color: C.onLime }]}>{val}</Text>
            </View>
            {active && !m.done && ready && (
              <Pressable onPress={() => onBump(side, -1)} hitSlop={8} style={s.minus}>
                <Text style={s.minusTxt}>−</Text>
              </Pressable>
            )}
          </Pressable>
        );
      })}

      {active && !m.done && ready && (
        <Pressable onPress={onSave} disabled={a === b}
          style={({ pressed }) => [s.save, a === b && { opacity: 0.4 }, pressed && { transform: [{ scale: 0.995 }] }]}>
          <Text style={s.saveTxt}>{a === b ? 'Забейте победное очко' : `Сохранить ${a} : ${b}`}</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  page: { padding: S.lg, paddingBottom: TAB_SPACE, gap: 12 },
  empty: { flex: 1, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 16 },
  emptyTxt: { fontFamily: DISP_MED, fontSize: 16, color: C.text },
  backBtn: { backgroundColor: C.lime, borderRadius: R.pill, paddingHorizontal: 20, paddingVertical: 12 },
  backTxt: { fontFamily: DISP_MED, fontSize: 14, color: C.onLime },

  head: { borderRadius: 22, padding: 16, gap: 10 },
  headTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headFormat: { fontFamily: DISP_MED, fontSize: 10.5, letterSpacing: 1.4, color: '#C9F23D' },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headTitle: { fontFamily: DISP, fontSize: 24, letterSpacing: -0.5, color: '#F5F8F2' },
  headMeta: { fontFamily: BODY, fontSize: 12, color: 'rgba(245,248,242,0.72)', marginTop: 2 },
  timer: { backgroundColor: 'rgba(6,18,13,0.7)', borderRadius: R.lg, padding: 8, alignItems: 'center', minWidth: 108 },
  timerTxt: { fontFamily: DISP, fontSize: 22, color: '#F5F8F2', fontVariant: ['tabular-nums'] },
  timerRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  timerBtn: { paddingVertical: 2 },
  timerBtnTxt: { fontFamily: DISP_MED, fontSize: 11, color: C.lime },

  segment: { flexDirection: 'row', backgroundColor: C.surface, borderRadius: R.pill, padding: 3 },
  segBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: R.pill },
  segOn: { backgroundColor: C.lime },
  segTxt: { fontFamily: DISP_MED, fontSize: 13, color: C.dim },
  segTxtOn: { color: C.onLime },

  roundHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  roundTitle: { fontFamily: DISP, fontSize: 19, letterSpacing: -0.3, color: C.text },
  roundMeta: { fontFamily: DISP_MED, fontSize: 12, color: C.dim },

  match: { backgroundColor: C.surface, borderRadius: 18, padding: 12, gap: 8, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line },
  matchHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  court: { fontFamily: DISP_MED, fontSize: 10.5, color: C.dim, letterSpacing: 0.8, textTransform: 'uppercase' },
  matchHint: { fontFamily: BODY, fontSize: 11, color: C.amber },
  winTag: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: C.lime, paddingHorizontal: 8, paddingVertical: 3, borderRadius: R.pill },
  winTagTxt: { fontFamily: DISP_MED, fontSize: 9.5, color: C.onLime, textTransform: 'uppercase', letterSpacing: 0.4 },

  teamRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 8, borderRadius: R.md, backgroundColor: C.ink2 },
  teamPressed: { backgroundColor: 'rgba(201,242,61,0.10)' },
  teamWin: { backgroundColor: 'rgba(201,242,61,0.14)' },
  teamIcon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(201,242,61,0.10)' },
  teamName: { flex: 1, fontFamily: DISP_MED, fontSize: 14.5, color: C.text },
  scoreBox: { minWidth: 52, height: 40, borderRadius: R.md, backgroundColor: C.surface2, alignItems: 'center', justifyContent: 'center' },
  scoreBoxWin: { backgroundColor: C.lime },
  scoreTxt: { fontFamily: DISP, fontSize: 20, color: C.text, fontVariant: ['tabular-nums'] },
  minus: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.06)' },
  minusTxt: { fontFamily: DISP, fontSize: 18, color: C.dim },

  save: { height: 44, borderRadius: R.pill, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  saveTxt: { fontFamily: DISP_MED, fontSize: 14, color: C.onLime },

  nextRound: { height: 52, borderRadius: R.pill, backgroundColor: C.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 4 },
  nextRoundTxt: { fontFamily: DISP_MED, fontSize: 15.5, color: C.onLime },
  hint: { fontFamily: BODY, fontSize: 12, color: C.dim2, textAlign: 'center' },

  table: { backgroundColor: C.surface, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: C.line, overflow: 'hidden' },
  trow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineSoft },
  thead: { borderTopWidth: 0 },
  trowTop: { backgroundColor: 'rgba(201,242,61,0.07)' },
  th: { fontFamily: BODY, fontSize: 10, letterSpacing: 0.8, textTransform: 'uppercase', color: C.dim, width: 28, textAlign: 'center' },
  td: { fontFamily: BODY, fontSize: 13.5, color: C.text, width: 28, textAlign: 'center', fontVariant: ['tabular-nums'] },
  tdTop: { fontFamily: DISP_MED, color: C.text },
  points: { minWidth: 46, paddingHorizontal: 8, paddingVertical: 4, borderRadius: R.pill, backgroundColor: C.surface2, alignItems: 'center' },
  pointsTop: { backgroundColor: C.lime },
  pointsTxt: { fontFamily: DISP, fontSize: 14, color: C.text, fontVariant: ['tabular-nums'] },

  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(2,7,5,0.82)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', backgroundColor: C.surface, borderRadius: 26, padding: 22, alignItems: 'center', gap: 6, borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(201,242,61,0.35)' },
  cardIcon: { width: 68, height: 68, borderRadius: 34, backgroundColor: 'rgba(240,169,59,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  cardLabel: { fontFamily: DISP_MED, fontSize: 10.5, letterSpacing: 1.6, color: C.dim },
  cardName: { fontFamily: DISP, fontSize: 26, color: C.text, textAlign: 'center' },
  cardSub: { fontFamily: BODY, fontSize: 12.5, color: C.dim, marginBottom: 8 },
  cardBtn: { width: '100%', height: 48, borderRadius: R.pill, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' },
  cardBtnTxt: { fontFamily: DISP_MED, fontSize: 15, color: C.onLime },
  cardGhost: { paddingVertical: 10 },
  cardGhostTxt: { fontFamily: BODY, fontSize: 13, color: C.dim, textDecorationLine: 'underline' },
}));
