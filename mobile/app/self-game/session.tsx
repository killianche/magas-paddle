import { useCallback, useEffect, useRef, useState } from 'react';
import { useWindowDimensions, BackHandler, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import Svg, {Path} from 'react-native-svg';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IconClock, IconTrophy } from '../../src/components/icons';
import { Btn, Pill } from '../../src/components/ui';
import { Loading } from '../../src/components/status';
import { plural } from '../../src/dates';
import { C, DISP, DISP_MED, HIT, R, S, TITLE, sheet, useTheme } from '../../src/theme';
import { GamePage, Segmented, TextAction, gameStyles } from '../../src/selfgame/ui';
import { CourtScore } from '../../src/selfgame/courts';
import { RulesEditor } from '../../src/selfgame/rules';
import {
  balancedRound, individual, finishTimed, isMatchPoint, adjustScore, americanoStandings, canEditRound, changeRules, currentRoundMatches, formatName, matchRules,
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
    <Stack.Screen options={{ headerShown:false }}/>
    <GameDetail key={game.id} game={game} />
  </>;
}

function GameDetail({ game }: { game: Game }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [tab, setTab] = useState<'matches' | 'table'>('matches');
  const [showRules, setShowRules] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const americano = individual(game.format);
  const [review, setReview] = useState<number>();
  const rail = useRef<ScrollView>(null);
  const page = useRef<ScrollView>(null);
  const spacing = americano ? (height < 840 ? S.sm : 10) : S.lg;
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
  const timed = current.filter(m => !m.done && matchRules(game,m).scoring==='timed');
  const visibleRound = review ?? game.round;
  const canPreview = live && game.rotation==='balanced';
  const preview = canPreview && visibleRound>game.round;
  const visible = preview ? balancedRound(game.players,visibleRound)
    : review ? game.matches.filter(m=>m.round===review) : current;
  const fixed = current.every(m=>matchRules(game,m).scoring==='total');
  const caption = preview ? 'Будущие пары. Счёт доступен только в текущем раунде.' : review ? 'Прошедший раунд. Счёт уже в таблице.'
    : timed.length ? 'После сигнала доиграйте мяч и зафиксируйте счёт на всех кортах.'
    : fixed ? 'Достаточно ввести счёт одной пары.'
    : 'Нажимайте «+» за каждый мяч или впишите счёт под каждой парой.';
  useEffect(()=>{
    if(tab==='matches' && !review)rail.current?.scrollTo({x:Math.max(0,(game.round-4)*50),animated:false});
  },[game.round,tab,review]);
  function advance() {
    const latest = getGame(game.id);
    if (!latest || latest.round!==game.round) return;
    updateGame(nextRound(latest));
    setReview(undefined);
    page.current?.scrollTo({y:0,animated:false});
  }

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
    <GamePage title={formatName(game.format)}/>
    <ScrollView ref={page} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[gameStyles.content, { gap: spacing, paddingTop: insets.top + S.xs, paddingBottom: insets.bottom + S.xxl, paddingHorizontal:americano?S.lg:S.xl }]}>
        <View style={s.toolbar}>
          <Pressable accessibilityRole="button" accessibilityLabel="К списку игр" style={s.circle}
            onPress={()=>router.canGoBack()?router.back():router.replace('/(tabs)/self-game')}>
            <Glyph d="M20 12H4m7-7-7 7 7 7"/>
          </Pressable>
          <Text accessibilityRole="header" style={s.format}>{formatName(game.format)}</Text>
          {live ? <Pressable accessibilityRole="button" accessibilityLabel="Правила и настройки" accessibilityState={{expanded:showRules}}
            style={s.circle} onPress={()=>setShowRules(v=>!v)}>
            <Glyph d="M3 7h2m6 0h10M3 17h10m6 0h2M11 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0M19 17a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>
          </Pressable> : <View style={s.circle}><IconTrophy color={C.accent}/></View>}
        </View>
        {!live && <View style={s.summary}>
          <Text style={gameStyles.meta}>{count} {member} · Раунд {game.round} из {totalRounds}</Text>
          <View style={s.result}>
            <Pill text="Завершена" kind="ok" />
            <Text style={s.name}>{winner ?? 'Итог без победителя'}</Text>
          </View>
        </View>}
        {live && showRules ? <>
          <RulesEditor format={game.format} rules={rules} minRounds={game.round} maxRounds={game.players.length - 1}
            onCancel={() => setShowRules(false)} onSave={newRules => {
              const latest = getGame(game.id);
              if (latest) updateGame(changeRules(latest, newRules));
              setReview(undefined);
              setShowRules(false);
            }} />
          <Text style={gameStyles.meta}>Начатые матчи сохраняют свои правила счёта.</Text>
          {game.timer && <TextAction title="Сбросить таймер" onPress={()=>{
            const latest=getGame(game.id);
            if(latest)updateGame({...latest,timer:undefined});
          }}/>}
          <TextAction title="Завершить игру досрочно" onPress={() => setConfirmFinish(true)} danger />
        </> : null}
        {!live ? <Btn title="Сыграть ещё раз"
          onPress={() => router.navigate({ pathname: '/(tabs)/self-game', params: { repeat: game.id } })} /> : null}
        <Segmented value={tab} onChange={setTab} items={[{ id: 'matches', label: 'Матчи' }, { id: 'table', label: 'Таблица' }]} />
        {tab === 'table' ? <><View style={gameStyles.surface}>
          <View style={s.tableRow}>
            <Text style={[gameStyles.meta, s.flex]}>{americano ? 'Игрок' : 'Пара'}</Text>
            <Text style={s.stat}>Игры</Text><Text style={s.stat}>Поб.</Text><Text style={s.stat}>Очки</Text>
          </View>
          {rows.map((row, i) => <View key={row.name} style={[s.tableRow, s.divider, i === 0 && row.played > 0 && s.leader]}>
            <Text style={s.place}>{i + 1}</Text>
            <Text style={[s.name, s.flex]}>{row.name}</Text>
            <Text style={s.stat}>{row.played}</Text><Text style={s.stat}>{row.wins}</Text><Text style={[s.stat, s.points]}>{row.points}</Text>
          </View>)}
        </View>
          {Array.from({ length: game.round - 1 }, (_, i) => game.round - i - 1).map(round => (
            <View key={round} style={s.history}>
              <Text accessibilityRole="header" style={s.name}>Раунд {round}</Text>
              {game.matches.filter(match => match.round === round).map(match =>
                <MatchCard key={match.id} match={match} game={game} editable={false} record={record} />)}
            </View>
          ))}
        </> : <>
          <View style={[s.toolbar,{minHeight: HIT}]}>
            <View style={s.flex}>
              <Text accessibilityRole="header" style={gameStyles.heading}>Раунд {visibleRound}<Text style={s.rest}>{' из '}{totalRounds}</Text></Text>
              {!americano && current.length===1 && <Text style={gameStyles.meta} accessibilityLiveRegion="polite">{matchLabel(game,current[0])}</Text>}
            </View>
            {live && !review && !roundDone && <RoundTimer key={game.round} game={game}/>}
          </View>
          {americano && totalRounds>1 && <ScrollView horizontal ref={rail} showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.rounds} keyboardShouldPersistTaps="handled">
            {Array.from({length:totalRounds},(_,i)=>i+1).map(num=>
              <Pressable accessibilityRole="button" accessibilityLabel={'Раунд '+num} key={num}
                accessibilityState={{selected:num===visibleRound,disabled:num>game.round && !canPreview}} disabled={num>game.round && !canPreview}
                onPress={()=>setReview(num===game.round?undefined:num)}
                style={[s.round,num===visibleRound&&s.selected,num>game.round&&!canPreview&&s.future]}>
                <Text style={[s.roundNum,num===visibleRound&&{color:C.onLime}]}>{num}</Text>
              </Pressable>)}
          </ScrollView>}
          {americano && (live||review) && <Text style={gameStyles.meta}>{caption}</Text>}
          {visible.map(match => americano ?
            <CourtScore key={match.id} game={game} match={match} editable={!review&&canEditRound(game)} /> :
            <MatchCard key={match.id} match={match} game={game} editable={canEditRound(game)} record={record} />)}
          {review ? <Btn title="К текущему раунду" onPress={()=>setReview(undefined)} /> :
            live && timed.length>0 ? <Btn title="Засчитать раунд" disabled={timed.some(m=>m.scoreA==null || m.scoreB==null)}
              onPress={()=>{
                const latest=getGame(game.id);
                if(latest?.round===game.round)updateGame(finishTimed(latest));
              }}/> :
            live && roundDone && game.round < totalRounds ? <Btn title="Следующий раунд" onPress={advance}/> :
            americano && roundDone ? <Btn title="Итоги игры" onPress={()=>{setTab('table');page.current?.scrollTo({y:0});}}/> : null}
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

function RoundTimer({ game }: { game: Game }) {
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

  const showTime = minutes || elapsed || active;
  return <View style={s.timer}>
    {!!showTime && <>
    <IconClock size={20} color={C.accent} />
    <Text accessibilityLabel={minutes ? 'Таймер' : 'Секундомер'} style={s.timerValue}>
      {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
    </Text>
    </>}
    <Pressable accessibilityRole="button" accessibilityLabel={active?'Пауза':elapsed&&seconds?'Продолжить':'Старт'}
      onPress={toggle} style={s.circle}><Glyph color={C.accent} d={active?'M7 5h3v14H7zM14 5h3v14h-3z':'M6 4l13 8-13 8z'}/></Pressable>
  </View>;
}

function Glyph({d,color=C.text}:{d:string;color?:string}) {
  return <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><Path d={d}/></Svg>;
}

function matchLabel(game:Game,match:Match) {
  const r=matchRules(game,match);
  if (!match.done && isMatchPoint(game,match)) return individual(game.format) && r.scoring==='total' ? 'Последнее очко' : 'Матчбол';
  return individual(game.format)&&r.scoring==='total'
    ? r.points+' '+plural(r.points,'очко','очка','очков')+' на матч'
    : 'До '+r.points+' '+plural(r.points,'очка','очков','очков');
}

function MatchCard({ match, game, editable, record }: {
  match: Match; game: Game; editable: boolean; record: (id: string, side: 'a' | 'b', delta: 1 | -1) => void;
}) {
  const {width,height}=useWindowDimensions();
  const a=match.scoreA??0, b=match.scoreB??0;
  if(!editable || !match.a || !match.b) return <View style={s.compact}>
    <Text style={s.meta}>Корт {match.court}</Text>
    {(['a','b'] as const).map(side=><View key={side} style={s.toolbar}>
      <Text style={[s.name,s.flex]}>{match[side]?.join(' / ')??'Ожидает соперника'}</Text>
      <Text style={[s.name,matchWinner(match)===side&&s.won]}>{side==='a'?a:b}</Text>
    </View>)}
  </View>;
  const multiple=currentRoundMatches(game).length>1;
  const size = Math.min(128, Math.floor((Math.min(620,width)-70)/(Math.max(a,b)>99?4.4:2.9)));
  const tileHeight = Math.max(244, Math.min(374, height * (multiple ? .32 : .41)));
  return <View style={s.board}>
    {multiple&&<Text style={s.name}>Корт {match.court} · {matchLabel(game,match)}</Text>}
    <View style={s.tiles}>
      {(['a','b'] as const).map(side=>{
        const first=side==='a', score=first?a:b, team=match[side]!;
        const label=(first?'первой':'второй')+' пары, корт '+match.court+': '+team.join(' / ');
        const active=!match.done&&score<999;
        const bright = match.done ? matchWinner(match)===side : first;
        return <View style={[s.flex,s.column]} key={side}>
          <Pressable accessibilityRole="button" disabled={!active}
            accessibilityLabel={(active?'Добавить очко ':'Счёт ')+label+', счёт '+score}
            onPress={()=>record(match.id,side,1)}
            style={({pressed})=>[s.tile,{minHeight:tileHeight},bright&&s.bright,pressed&&s.pressed]}>
            <View>{team.map((player,i)=><Text key={i} numberOfLines={1} adjustsFontSizeToFit
              style={[s.pair,bright&&s.dark]}>{player}</Text>)}</View>
            <Text style={[s.score,{fontSize:size,lineHeight:Math.ceil(size*1.16)},bright&&s.dark]}
              maxFontSizeMultiplier={1} adjustsFontSizeToFit numberOfLines={1}>{score}</Text>
            <View style={s.add}>
              {active ? <Glyph color={bright?C.onLime:C.text} d="M2 12h20M12 2v20"/> :
                match.done && bright ? <Glyph color={C.onLime} d="M3 12l6 6L21 5"/> : null}
            </View>
          </Pressable>
          <Pressable disabled={!score} accessibilityRole="button" accessibilityLabel={'Убрать очко '+label}
            style={({pressed})=>[s.minus,!score&&s.inactive,pressed&&s.pressed]}
            onPress={()=>record(match.id,side,-1)}>
            <Glyph d="M3 12h18"/>
          </Pressable>
        </View>;
      })}
    </View>
  </View>;
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  overlay: { flex: 1, justifyContent: 'flex-end', alignItems: 'center', padding: S.lg, backgroundColor: C.scrim },
  sheet: { ...gameStyles.surface, width: '100%', maxWidth: 500, padding: S.xl, gap: S.md },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: S.lg, backgroundColor: C.ink },
  flex: { flex: 1, minWidth: 0 },
  summary: { ...gameStyles.surface, padding: S.lg, gap: S.md },
  result: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: S.md },
  rounds:{gap:6,flexGrow:1},
  round:{flexGrow:1,minWidth:HIT,height:HIT,borderRadius:13,backgroundColor:C.surface2,alignItems:'center',justifyContent:'center'},
  roundNum:{color:C.text,fontFamily:DISP_MED,fontSize:16},
  selected:{backgroundColor:C.lime},
  future:{backgroundColor:C.surface,borderWidth:1,borderColor:C.line,opacity:.65},
  toolbar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:6},
  format:{...TITLE.section,color:C.text,fontSize:21,textAlign:'center',flex:1},
  circle:{width:HIT,height:HIT,borderRadius:22,backgroundColor:C.surface,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:C.line},
  timer:{flexDirection:'row',alignItems:'center',gap:6},
  timerValue:{color:C.text,fontFamily:DISP_MED,fontSize:20,fontVariant:['tabular-nums']},
  rest:{fontSize:16,color:C.dim},
  compact:{gap:S.sm,paddingVertical:10},
  history:{borderTopWidth:1,borderColor:C.line,paddingTop:S.lg},
  board:{gap:S.md},
  tiles:{flexDirection:'row',gap:10},
  column:{gap:10},
  tile:{flex:1,backgroundColor:C.surface2,borderRadius:24,justifyContent:'space-between',alignItems:'center',paddingHorizontal:6,paddingVertical:21,gap:6},
  bright:{backgroundColor:C.lime},
  pair:{color:C.text,textAlign:'center',fontSize:19,lineHeight:24,fontFamily:DISP_MED},
  score:{color:C.text,fontFamily:DISP,letterSpacing:-3,textAlign:'center',width:'100%',fontVariant:['tabular-nums']},
  dark:{color:C.onLime},
  add:{height:32,alignItems:'center',justifyContent:'center'},
  minus:{height:58,borderRadius:18,backgroundColor:C.surface,borderWidth:1,borderColor:C.line,alignItems:'center',justifyContent:'center'},
  meta:{...gameStyles.meta,fontSize:12},
  pressed: { opacity: .65 },
  inactive: { opacity: .38 },
  won: { color: C.accent },
  name: { fontFamily: DISP_MED, fontSize: 15, color: C.text },
  tableRow: { flexDirection: 'row', alignItems: 'center', gap: S.xs, minHeight: 50, paddingVertical: S.sm, paddingHorizontal: S.md },
  divider: { borderTopWidth: 1, borderTopColor: C.line },
  place: { width: 18, color: C.dim, fontFamily: DISP_MED, fontSize: 12 },
  stat: { width: 41, textAlign: 'right', color: C.dim, fontFamily: DISP_MED, fontSize: 12 },
  points: { fontFamily: DISP, color: C.accent },
  leader: { backgroundColor: C.accentSoft },
}));
