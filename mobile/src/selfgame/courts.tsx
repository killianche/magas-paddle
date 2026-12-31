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

type Side = 'a'|'b';
type Props = {game: Game; match: Match; editable:boolean};

export function CourtScore({game,match,editable}:Props) {
  const [draft,setDraft] = useState<{side:Side;text:string}>();
  const {width,height} = useWindowDimensions();
  const compact = height < 830;
  const narrow = width < 360;
  const rules = matchRules(game,match);
  const {scoring,points,winByTwo} = rules;
  const fixed = scoring==='total';
  const a=match.scoreA??0, b=match.scoreB??0;
  const started=match.scoreA!==null;
  const played=a+b;
  const caption = match.done?'В зачёте':targetOvershoot(rules,a,b)?'Проверьте счёт':fixed?
    (started?played+' из '+points:points+' '+plural(points,'розыгрыш','розыгрыша','розыгрышей')):
    scoring==='timed'?'По времени':isMatchPoint(game,match)?'Матчбол':'До '+points+' · отрыв '+(winByTwo?2:1);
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

  function teamCard(side:Side, players:Pair, score:number) {
    const team = prefix+', '+players.join(' и ');
    const disabledPlus=match.done||score>=999;
    const step=(delta:1|-1, disabled:boolean)=>
      <Pressable accessibilityRole="button" accessibilityLabel={(delta===1?'Добавить очко. ':'Убрать очко. ')+team}
        accessibilityState={{disabled}} disabled={disabled} onPress={()=>change(side,delta)}
        style={({pressed})=>[s.step,delta===1&&s.add,disabled&&s.disabled,pressed&&s.pressed]}>
        <Svg width={26} height={26} viewBox="0 0 20 20">
          <Path d={delta===1?'M3 10H17M10 3V17':'M3 10H17'} fill="none" stroke={delta===1?'#08110e':'#ffffff'}
            strokeWidth={2.2} strokeLinecap="round"/>
        </Svg>
      </Pressable>;
    const value=draft?.side===side?draft.text:String(score);
    const bigNumber=value.length>2;
    const scoreStyle=[s.score,compact&&s.compactScore,bigNumber&&(narrow?s.smallDigits:s.threeDigits)];
    return <LinearGradient colors={side==='a'?['#183961','#102539']:['#174538','#112b21']}
      start={{x:.2,y:0}} end={{x:.8,y:1}} style={[s.team,compact&&s.compactTeam,narrow&&s.narrow]}>
      <View style={s.names}>
        {players.map(name=><Text key={name} adjustsFontSizeToFit minimumFontScale={0.8} numberOfLines={2}
          style={[s.name,name.length>13&&s.longName]} accessibilityLabel={name}>{name}</Text>)}
      </View>
      {editable?<TextInput accessibilityLabel={'Счёт. '+team}
        accessibilityHint={fixed?'Введите итог пары. Счёт соперников рассчитается автоматически.':'Введите очки пары.'}
        style={[...scoreStyle,draft?.side===side&&s.focused]} maxFontSizeMultiplier={1}
        value={value} selectionColor="#bded67" selectTextOnFocus inputMode="numeric" maxLength={fixed?2:3}
        returnKeyType="done" onChangeText={value=>typeScore(side,value)}
        onBlur={()=>setDraft(current=>current?.side===side?undefined:current)}
      />:<Text style={scoreStyle} maxFontSizeMultiplier={1}>{score}</Text>}
      {editable && <View style={[s.controls,narrow&&s.tight]}>
        {step(-1,score===0)}
        {step(1,disabledPlus)}
      </View>}
    </LinearGradient>;
  }
  if(!match.a||!match.b)return null;
  return <View style={s.card}>
    <View style={s.header}>
      <Text accessibilityRole="header" style={s.title}>{prefix}</Text>
      {match.done && <IconCheck size={18} color={C.accent} active/>}
      <Text accessibilityLiveRegion="polite" style={[s.caption,match.done&&s.done]}>{caption}</Text>
    </View>
    <View style={s.teams}>
      {teamCard('a',match.a,a)}
      {teamCard('b',match.b,b)}
    </View>
    {!!error && <Text accessibilityRole="alert" style={gameStyles.error}>Введите от 0 до {points}</Text>}
  </View>;
}

const s=sheet(()=>({
  card:{gap:8},
  header:{flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:2},
  title:{...TITLE.section,fontSize:21,lineHeight:24,color:C.text,flex:1},
  caption:{fontFamily:BODY,color:C.dim,fontSize:14},
  done:{fontFamily:DISP_MED,color:C.accent},
  teams:{flexDirection:'row',gap:10},
  team:{flex:1,minWidth:0,paddingHorizontal:12,paddingVertical:14,gap:8,borderRadius:22,
    borderWidth:1,borderColor:'#ffffff24',overflow:'hidden'},
  compactTeam:{paddingVertical:10,gap:5},
  narrow:{paddingHorizontal:8},
  names:{flexGrow:1,justifyContent:'center',gap:4},
  name:{textAlign:'center',fontFamily:DISP_MED,fontSize:18,lineHeight:22,color:'#fff'},
  longName:{fontSize:16,lineHeight:20},
  controls:{flexDirection:'row',gap:12},
  tight:{gap:8},
  step:{flex:1,minWidth:HIT,height:46,alignItems:'center',justifyContent:'center',
    backgroundColor:'#ffffff12',borderWidth:1,borderColor:'#ffffff24',borderRadius:15},
  add:{backgroundColor:'#fff'},
  disabled:{opacity:.55},
  pressed:{opacity:.72},
  score:{fontFamily:DISP,color:'#fff',fontSize:68,height:80,lineHeight:80,padding:0,minWidth:0,
    fontVariant:['tabular-nums'],textAlignVertical:'center',textAlign:'center',letterSpacing:-2.6,
    includeFontPadding:false,borderRadius:10},
  compactScore:{fontSize:60,height:70,lineHeight:70},
  threeDigits:{fontSize:53,letterSpacing:-2},
  smallDigits:{fontSize:46,letterSpacing:-1.6},
  focused:{backgroundColor:'#ffffff12'},
}));
