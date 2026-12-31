import { useState } from 'react';
import { Pressable, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { IconCheck } from '../components/icons';
import { plural } from '../dates';
import { BODY, C, DISP, DISP_MED, HIT, TITLE, sheet } from '../theme';
import { adjustScore, enterScore, isMatchPoint, matchRules, targetOvershoot, type Game, type Match, type Pair } from './model';
import { getGame, updateGame } from './store';
import { gameStyles } from './ui';

function Team({players}:{players:Pair}) {
  return <View style={s.team}>{players.map(player=>
    <View key={player} style={s.tag}><Text adjustsFontSizeToFit numberOfLines={1}
      style={s.name} accessibilityLabel={player}>{player}</Text></View>)}</View>;
}

type Side = 'a'|'b';
type Props = {game: Game; match: Match; editable:boolean};

export function CourtScore({game,match,editable}:Props) {
  const [draft,setDraft] = useState<{side:Side;text:string}>();
  const narrow = useWindowDimensions().width < 368;
  const rules = matchRules(game,match);
  const {scoring,points,winByTwo} = rules;
  const fixed = scoring==='total';
  const a=match.scoreA??0, b=match.scoreB??0;
  const started=match.scoreA!==null;
  const played=a+b;
  const caption = match.done?'В зачёте':targetOvershoot(rules,a,b)?'Проверьте счёт':fixed?
    (started?played+' из '+points:points+' '+plural(points,'розыгрыш','розыгрыша','розыгрышей')):
    scoring==='timed'?'По времени':isMatchPoint(game,match)?'Матчбол':'До '+points+' · отрыв '+(winByTwo?2:1);
  const green = match.court%2===0;
  const prefix = 'Корт '+match.court;
  const error = draft?.text && Number(draft.text)>(fixed?points:999);

  // Берём последнюю запись даже при нескольких быстрых нажатиях подряд.
  function change(side: Side, delta: 1|-1) {
    const latest=getGame(game.id);
    if(!latest || !editable)return;
    const next=adjustScore(latest,match.id,side,delta);
    if(next!==latest)updateGame(next);
    setDraft(undefined);
  }
  function typeScore(side:Side, value:string) {
    const text=value.replace(/[^0-9]/g,'');
    setDraft({side,text});
    const latest=getGame(game.id);
    if(!latest || !editable || text==='')return;
    const next=enterScore(latest,match.id,side,Number(text));
    if (next!==latest) updateGame(next);
  }

  function controls(side:Side, score:number) {
    const team = prefix+', '+match[side]?.join(' и ');
    const disabledPlus=match.done||score>=999;
    const step=(delta:1|-1, disabled:boolean)=>
      <Pressable accessibilityRole="button" accessibilityLabel={(delta===1?'Добавить очко. ':'Убрать очко. ')+team}
        accessibilityState={{disabled}} disabled={disabled} onPress={()=>change(side,delta)}
        style={({pressed})=>[s.step,delta===1&&s.add,disabled&&s.disabled,pressed&&s.pressed]}>
        <Svg width={20} height={20} viewBox="0 0 20 20">
          <Path d={delta===1?'M3 10H17M10 3V17':'M3 10H17'} fill="none" stroke={delta===1?C.onLime:C.text}
            strokeWidth={2.2} strokeLinecap="round"/>
        </Svg>
      </Pressable>;
    const small=score>99||(draft?.side===side&&draft.text.length>2);
    return <View style={s.controls}>
      {editable && step(-1,score===0)}
      {editable?<TextInput accessibilityLabel={'Счёт. '+team}
        accessibilityHint={fixed?'Введите итог пары. Счёт соперников рассчитается автоматически.':'Введите очки пары.'}
        style={[s.score, narrow&&s.narrow,small&&s.small,draft?.side===side&&s.focused]}
        value={draft?.side===side?draft.text:String(score)}
        selectTextOnFocus inputMode="numeric" maxLength={fixed?2:3} returnKeyType="done"
        onChangeText={value=>typeScore(side,value)}
        onBlur={()=>setDraft(current=>current?.side===side?undefined:current)}
      />:<Text style={s.score}>{score}</Text>}
      {editable && step(1,disabledPlus)}
    </View>;
  }
  if(!match.a||!match.b)return null;
  return <View style={[s.card,narrow&&s.slim]}>
    <View style={s.row}>
      <View style={[s.dot,green&&s.green]}/>
      <Text accessibilityRole="header" style={s.title}>{prefix}</Text>
      {match.done && <IconCheck size={18} color={C.accent} active/>}
      <Text accessibilityLiveRegion="polite" style={[s.caption,match.done&&s.done]}>{caption}</Text>
    </View>
    <LinearGradient style={s.court} colors={green?['#1a905b','#0b5942']:['#2078cf','#113f83']}
      start={{x:0,y:0}} end={{x:1,y:0.9}}>
      <View pointerEvents="none" style={s.outline}/>
      <View pointerEvents="none" style={s.inner}><View style={s.line}/></View>
      <Team players={match.a}/>
      <View style={s.net}/>
      <Team players={match.b}/>
    </LinearGradient>
    <View style={s.row}>
      {controls('a',a)}
      <Text style={s.colon}>:</Text>
      {controls('b',b)}
    </View>
    {!!error && <Text accessibilityRole="alert" style={gameStyles.error}>Введите от 0 до {points}</Text>}
  </View>;
}

const s=sheet(()=>({
  card:{...gameStyles.surface,padding:12,gap:10},
  slim:{paddingHorizontal:4},
  title:{...TITLE.bar,fontSize:18,color:C.text,flex:1},
  row:{flexDirection:'row',alignItems:'center',gap:5},
  dot:{width:10,height:10,borderRadius:6,backgroundColor:'#529dff',marginRight:3},
  green:{backgroundColor:'#2bcc86'},
  caption:{fontFamily:BODY,color:C.dim,fontSize:14},
  done:{fontFamily:DISP_MED,color:C.accent},
  court:{borderRadius:13,overflow:'hidden',flexDirection:'row',minHeight:108},
  outline:{position:'absolute',inset:9,borderColor:'#ffffff85',borderWidth:1.4},
  inner:{position:'absolute',left:'16%',right:'16%',top:9,bottom:9,borderColor:'#ffffff85',borderLeftWidth:1.4,borderRightWidth:1.4,justifyContent:'center'},
  line:{height:1.4,backgroundColor:'#ffffff85'},
  net:{width:6,backgroundColor:'#112b35',borderLeftWidth:2,borderLeftColor:'#fff'},
  team:{flex:1,minWidth:0,alignItems:'center',justifyContent:'center',gap:10,padding:7},
  tag:{borderRadius:18,backgroundColor:'#041416f2',paddingHorizontal:12,paddingVertical:6,maxWidth:'100%'},
  name:{fontFamily:DISP_MED,fontSize:15,color:'#fff',lineHeight:19},
  controls:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'space-between',minWidth:0},
  step:{width:HIT,height:HIT,alignItems:'center',justifyContent:'center',backgroundColor:C.surface2,borderRadius:14},
  add:{backgroundColor:C.lime},
  disabled:{opacity:.42},
  pressed:{opacity:.65},
  score:{textAlignVertical:'center',textAlign:'center',fontFamily:DISP,color:C.text,fontSize:30,letterSpacing:-1.1,flex:1,minWidth:0,
    fontVariant:['tabular-nums'],padding:0,height:HIT,borderRadius:9},
  narrow:{fontSize:24},
  small:{fontSize:18},
  focused:{backgroundColor:C.surface2,color:C.accent},
  colon:{fontFamily:DISP_MED,fontSize:24,color:C.dim,width:8,textAlign:'center',lineHeight:29},
}));
