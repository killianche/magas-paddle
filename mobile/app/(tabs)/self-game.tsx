import { StatusBar } from 'expo-status-bar';
import { Arena } from '../../src/selfgame/arena';
import { useCallback, useRef, useState } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Btn } from '../../src/components/ui';
import { Loading } from '../../src/components/status';
import { plural } from '../../src/dates';
import { C, DISP, DISP_MED, S, TAB_SPACE, sheet, useTheme } from '../../src/theme';
import { GamePage, Field, Segmented, SelectRow, TextAction, gameStyles } from '../../src/selfgame/ui';
import { RulesEditor } from '../../src/selfgame/rules';
import { PickFormat, Presets } from '../../src/selfgame/setup';
import { individual, personalRules, createGame, defaultRules, rulesFor, type Format, type GameRules, type Pair } from '../../src/selfgame/model';
import { addGame, useGames } from '../../src/selfgame/store';

const SIZES = {
  americano: [4, 8, 12, 16],
  mexicano: [4, 8, 12, 16],
  playoff: [4, 8, 16],
  roundrobin: [2, 3, 4, 5, 6, 7, 8],
};


export default function SelfGame() {
  useTheme();
  const [focused, setFocused] = useState(false);
  const [overCover, setOverCover] = useState(true);
  useFocusEffect(useCallback(() => {
    setFocused(true);
    return () => setFocused(false);
  }, []));
  const insets = useSafeAreaInsets();
  const { games, ready } = useGames();
  const { repeat } = useLocalSearchParams<{ repeat?: string }>();
  const scroll = useRef<ScrollView>(null);
  const started = useRef(false);
  const [creating, setCreating] = useState(false);
  const [showRules, setShowRules] = useState(false);

  const [format, setFormat] = useState<Format>('americano');
  const [names, setNames] = useState<string[]>([]);
  const [sizes, setSizes] = useState<Partial<Record<Format, number>>>({});
  const [custom, setCustom] = useState<Partial<Record<Format, GameRules>>>({});
  const [attempted, setAttempted] = useState(false);

  const [choosingNames, setChoosingNames] = useState(false);
  const americano = individual(format);
  const groupSize = americano ? 1 : 2;
  const permitted = SIZES[format];
  const extent = names.reduce((size, name, index) => name.trim() ? index + 1 : size, 0);
  const count = sizes[format] ?? permitted.find(size => size * groupSize >= extent) ?? permitted[permitted.length - 1];
  const roster = Array.from({ length: count * groupSize }, (_, index) => names[index]?.trim() ?? '');
  const players = americano ? roster : [];
  const teams = americano ? [] : Array.from({ length: count }, (_, index): Pair => [roster[index * 2], roster[index * 2 + 1]]);
  const unique = new Set(roster.map(name => name.toLocaleLowerCase('ru'))).size === roster.length;
  const rosterError = roster.some(name => !name) ? 'Заполните все имена.' : !unique ? 'Укажите разные имена или добавьте фамилии.' : null;
  const selectedRules = custom[format] ?? (americano ? personalRules(players.length) : defaultRules(0));
  const rules = americano ? { ...selectedRules, rounds: Math.min(selectedRules.rounds, players.length - 1) } : selectedRules;
  const roundsLabel = `${rules.rounds} ${plural(rules.rounds, 'раунд', 'раунда', 'раундов')}`;

  useFocusEffect(useCallback(() => {
    if (!repeat || !ready) return;
    const game = games.find(item => item.id === repeat && item.status === 'done');
    router.setParams({ repeat: '' });
    if (!game) return;
    const singles = individual(game.format);
    started.current = false;
    setChoosingNames(singles);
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
    setChoosingNames(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
  }

  useFocusEffect(useCallback(() => {
    if (!creating) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (showRules) setShowRules(false);
      else if (choosingNames) setChoosingNames(false);
      else closeCreation();
      return true;
    });
    return () => subscription.remove();
  }, [creating, showRules, choosingNames]));

  function start() {
    setAttempted(true);
    if (rosterError || started.current) return;
    started.current = true;
    const game = createGame({ format, title: '', players, teams, rules });
    addGame(game);

    closeCreation();
    router.push({ pathname: '/self-game/session', params: { id: game.id } });
  }

  const matches = rules.rounds * count / 4;
  const plan = roundsLabel+' · '+matches+' '+plural(matches,'матч','матча','матчей')+
    (rules.scoring==='timed' ? ' · '+(rules.timerMinutes*rules.rounds+rules.rounds-1)+' мин' : '');
  function changeSize(size: number) {
    setSizes(current=>({...current,[format]:size}));
    if (americano && custom[format]) setCustom(current=>({...current,[format]:{
      ...rules,rounds:rules.rounds===count-1?size-1:Math.min(size-1,rules.rounds),
    }}));
    setShowRules(false);
  }
  function save(next:GameRules) {
    setCustom(current=>({...current,[format]:next}));
    setShowRules(false);
  }
  function toggleRoster() {
    setChoosingNames(!choosingNames);
    setAttempted(false);
    scroll.current?.scrollTo({y:0,animated:false});
  }

  if (!ready) return <Loading note="Открываем свои игры" />;

  return <KeyboardAvoidingView style={s.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <GamePage title={creating?'Новая игра':'Своя игра'}/>
    {focused && !creating && overCover && <StatusBar style="light" />}
    <ScrollView scrollEventThrottle={32}
      onScroll={event => setOverCover(event.nativeEvent.contentOffset.y < 248 + insets.top / 2)}
      ref={scroll} keyboardShouldPersistTaps="handled"
      contentContainerStyle={[gameStyles.content, { gap: creating ? S.md : S.lg, paddingTop: creating ? insets.top + S.xs : 0, paddingBottom: TAB_SPACE + insets.bottom }]}>
      {!creating ? <>
        <Arena games={games} create={() => {
          started.current = false;
          setFormat('americano'); setNames([]); setSizes({americano: 8, mexicano: 8}); setCustom({});
          setAttempted(false); setShowRules(false); setCreating(true);
          scroll.current?.scrollTo({ y: 0, animated: false });
        }} />
      </> : <>
        <TextAction title={choosingNames?'‹ Настройки':'‹ Мои игры'} onPress={choosingNames?toggleRoster:closeCreation} />
        <Text accessibilityRole="header" style={gameStyles.title}>{choosingNames?'Игроки':'Новая игра'}</Text>
        {!choosingNames && <>
        <PickFormat format={format} onChange={value => {
          if (individual(value) && americano) setSizes(current=>({...current,[value]:count}));
          setFormat(value);
          setAttempted(false);
          setShowRules(false);
        }}/>
        {!americano && <SelectRow title="Правила игры" expanded={showRules}
          subtitle={'До '+rules.points+(rules.points===1?' очка':' очков')}
          onPress={() => setShowRules(open => !open)} />}
        <View style={s.stepper}>
          <Text accessibilityRole="header" style={[s.grow,s.subtitle]}>{americano ? 'Игроки' : 'Пары'}</Text>
          {americano && <Text style={gameStyles.meta}>{count/4} {plural(count/4,'корт','корта','кортов')}</Text>}
        </View>
        {format === 'roundrobin'
          ? <View style={[gameStyles.surface, s.stepper,{paddingHorizontal:S.md}]}>
              <Text style={[gameStyles.meta, s.grow]}>Количество пар</Text>
              <TextAction title="−" label="Убрать пару" disabled={count <= 2}
                onPress={() => setSizes(current => ({ ...current, roundrobin: count - 1 }))} />
              <Text style={s.index} accessibilityLiveRegion="polite">{count}</Text>
              <TextAction title="+" label="Добавить пару" disabled={count >= 8}
                onPress={() => setSizes(current => ({ ...current, roundrobin: count + 1 }))} />
            </View>
          : <Segmented value={String(count)} onChange={value => changeSize(Number(value))}
              items={permitted.map(size => ({ id: String(size), label: String(size) }))} />}
        {americano && <Presets rules={rules} open={showRules} toggle={()=>setShowRules(v=>!v)} onChange={save}/>}
        {showRules && <RulesEditor format={format} rules={rules} maxRounds={players.length - 1}
          onSave={save} onCancel={()=>setShowRules(false)} />}
        {americano && !showRules && <>
          <Text accessibilityLiveRegion="polite" style={s.plan}>{plan}</Text>
          <Btn title="Выбрать игроков" onPress={toggleRoster}/>
        </>}
        </>}
        {(!americano || choosingNames) && <>
            {choosingNames && <Text style={gameStyles.meta}>{count} {plural(count,'игрок','игрока','игроков')} · {plan}</Text>}
            <View style={[s.roster,choosingNames&&s.people]}>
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
      </>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const s = sheet(() => ({
  fill: { flex: 1, backgroundColor: C.ink },
  subtitle:{fontFamily:DISP_MED,color:C.text,fontSize:19},
  plan:{fontFamily:DISP_MED,color:C.text,fontSize:14,textAlign:'center',marginTop:S.xs},
  people:{flexDirection:'row',flexWrap:'wrap'},
  stepper: { flexDirection: 'row', alignItems: 'center' },
  label: { fontFamily: DISP_MED, color: C.dim, fontSize: 13 },
  roster: { gap: S.sm },
  nameRow: { width:'48%', flexDirection: 'row', alignItems: 'center', gap: S.sm },
  index: { width: 19, textAlign: 'center', fontFamily: DISP, color: C.accent, fontSize: 15 },
  grow: { flex: 1, minWidth: 0 },
  pair: { ...gameStyles.surface, flexDirection: 'row', alignItems: 'center', gap: S.md, padding: S.sm },
  pairFields: { flex: 1, minWidth: 0, gap: S.xs },
}));
