import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { IconCheck, IconChevron, IconClock, IconTrophy } from '../components/icons';
import { plural } from '../dates';
import { BODY, C, DISP_MED, HIT, TITLE, sheet } from '../theme';
import { FORMATS, personalRules, type Format, type GameRules } from './model';
import { FormatIcon, SelectRow, gameStyles } from './ui';

function CourtArt() {
  return <View style={s.art} pointerEvents="none">
    <Svg width={154} height={144} viewBox="0 0 154 144">
      <G transform="translate(92 73) rotate(28) skewX(-8)">
        <Rect x="-68" y="-148" width="136" height="296" fill="#278750" />
        <Path d="M-60 120V-120H60V120M-60 66H60M-60-66H60M0-70V70" stroke="#bfecd1" strokeWidth={1.75} fill="none" />
        <Path d="M-65 0H65L76 12H-54Z" fill="#104e34" />
        <Path d="M-65 0H65L58-16H-72Z" fill="#0a2a21" />
        <Path d="M-72-16H58" stroke="#e1f7e2" strokeWidth={2.4}/>
      </G>
      <Ellipse cx={111} cy={102} rx={15} ry={6} fill="#082619" opacity={0.65}/>
      <Circle cx={105} cy={94} r={11} fill="#d9fb2a"/>
      <Path d="M102 84Q105 93 116 93M95 96Q105 95 107 104" stroke="#fffed1" strokeWidth={1.5} fill="none"/>
    </Svg>
    <LinearGradient colors={['#142d24','#142d2400']} start={{x:0,y:0}} end={{x:0.6,y:0}} style={s.fade}/>
  </View>;
}

export function PickFormat({ format, onChange }: {format: Format; onChange: (value: Format) => void}) {
  const [open, setOpen] = useState(false);
  const item = FORMATS.find(f => f.id === format)!;
  return <View style={s.stack}>
    <Pressable accessibilityRole="button"
      accessibilityState={{expanded:open}} onPress={() => setOpen(!open)} style={s.hero}>
      <CourtArt/>
      <Text style={s.kicker}>ФОРМАТ ИГРЫ</Text>
      <View style={s.name}><Text style={s.title}>{item.name}</Text>
        <View style={{transform:[{rotate:open?'-90deg':'90deg'}]}}><IconChevron color="#fff" size={19}/></View>
      </View>
      <Text style={s.about}>{item.id==='americano' ? 'Каждый раунд с новым партнёром. Личный зачёт.' : item.short}</Text>
    </Pressable>
    {open && FORMATS.map(f=><SelectRow key={f.id} title={f.name} subtitle={f.short} icon={<FormatIcon format={f.id}/>}
      selected={f.id===format} onPress={()=>{setOpen(false);onChange(f.id)}}/>)}
  </View>;
}

export function Presets({rules, onChange, toggle, open}: {
  rules:GameRules; onChange:(rules:GameRules)=>void; toggle:()=>void; open:boolean;
}) {
  const choices = (['total','target','timed'] as const).map(scoring =>
    scoring === rules.scoring ? rules : personalRules(rules.rounds + 1, scoring));
  return <View style={s.stack}>
    <View style={s.row}>
      <Text style={s.heading}>Как играть</Text>
      <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={toggle} style={s.tune}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={C.accent} strokeWidth={1.8}>
          <Path d="M2 7H6M12 7H22M2 17H12M18 17H22"/><Circle cx={9} cy={7} r={3}/><Circle cx={15} cy={17} r={3}/>
        </Svg>
        <Text style={s.link}>{open?'Свернуть':'Настроить'}</Text>
      </Pressable>
    </View>
    {!open && choices.map(choice=>{
      const {scoring,points,timerMinutes,winByTwo} = choice;
      const selected = scoring === rules.scoring;
      const color = selected ? C.onLime : C.text;
      const a = Math.min(points,Math.floor(points / 2)+2);
      const title = scoring==='total' ? points+' '+plural(points,'розыгрыш','розыгрыша','розыгрышей')
        : scoring==='timed' ? 'По времени' : 'До '+points+(points===1?' очка':' очков');
      const hint = scoring==='total' ? 'На обе пары, например '+a+':'+(points-a)
        : scoring==='timed' ? timerMinutes+' мин игры и 1 мин на переход' : 'Отрыв для победы — '+(winByTwo?'2 очка':'1 очко');
      return <Pressable key={scoring} accessibilityRole="radio" aria-checked={selected} accessibilityState={{checked:selected}}
          accessibilityLabel={title+'. '+hint} style={[s.card,selected&&s.active]} onPress={()=>onChange(choice)}>
        <View style={[s.icon,selected&&s.lime]}>
          {scoring==='total'?<Svg width={23} height={23} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7}>
            <Circle cx={12} cy={12} r={9}/><Path d="M3 12Q12 12 12 3M12 21Q12 12 21 12"/>
          </Svg>:scoring==='timed'?<IconClock size={21} color={color}/>:<IconTrophy size={21} color={color}/>}
        </View>
        <View style={s.copy}><Text style={s.cardTitle}>{title}</Text><Text style={s.detail}>{hint}</Text></View>
        <View style={[s.tick,selected&&s.lime]}>{selected&&<IconCheck size={16} active/>}</View>
      </Pressable>;
    })}
  </View>;
}

const s=sheet(()=>({
  stack:{gap:8},
  hero:{backgroundColor:'#142d24',borderRadius:21,borderWidth:1,borderColor:'#335544',padding:16,overflow:'hidden',gap:5},
  art:{position:'absolute',right:0,top:'50%',marginTop:-72},
  fade:{position:'absolute',top:0,left:0,right:0,bottom:0},
  kicker:{fontFamily:DISP_MED,color:'#cef73d',fontSize:11,letterSpacing:1.4},
  title:{...TITLE.card,color:'#fff',fontSize:25,letterSpacing:-.8},
  name:{flexDirection:'row',alignItems:'center',gap:6},
  about:{fontFamily:BODY,color:'#ecf7f0',fontSize:14,lineHeight:19,width:'63%'},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
  tune:{flexDirection:'row',alignItems:'center',gap:6,minHeight:HIT},
  link:{color:C.accent,fontFamily:DISP_MED,fontSize:14},
  heading:{fontFamily:DISP_MED,fontSize:19,color:C.text},
  card:{...gameStyles.surface,borderRadius:17,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:13,paddingVertical:10,minHeight:64},
  active:{borderColor:C.accent,backgroundColor:C.accentSoft},
  copy:{flex:1,gap:3},
  cardTitle:{fontSize:16,fontFamily:DISP_MED,color:C.text},
  detail:{fontSize:13,fontFamily:BODY,lineHeight:18,color:C.dim},
  icon:{width:38,height:38,alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:C.surface2},
  tick:{width:21,height:21,alignItems:'center',justifyContent:'center',borderRadius:12,borderWidth:1.5,borderColor:C.dim},
  lime:{backgroundColor:C.lime,borderColor:C.lime},
}));
