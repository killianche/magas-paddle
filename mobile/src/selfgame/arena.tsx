import { useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BOLD, C, DISP, DISP_MED, HIT, R, S, TITLE, sheet, useTheme } from '../theme';
import { IconArrowRight, IconChevron, Mark } from '../components/icons';
import { plural } from '../dates';
import { currentRoundMatches, formatName, roundCount, type Game } from './model';
import { FormatIcon, Segmented, gameStyles } from './ui';

const open = (game: Game) => router.push({pathname:'/self-game/session',params:{id:game.id}});

export function Arena({ games, create }: {games: Game[]; create:()=>void}) {
  useTheme();
  const {top} = useSafeAreaInsets();
  const [all,showAll] = useState(false);
  const [filter,select] = useState<'all'|'live'|'done'>('all');
  const active = games.find(g=>g.status==='live');
  const ongoing = active ? currentRoundMatches(active) : [];
  const match = ongoing.find(m=>!m.done && m.a && m.b) ?? ongoing[0];
  const visible = all ? games.filter(g=>filter==='all'||g.status===filter) : games.filter(g=>g!==active).slice(0,3);
  const help = () => Alert.alert('Своя игра','Выберите формат и впишите имена. Нажимайте на пару, чтобы добавить очко. Игры сохраняются на этом телефоне.');
  return <View>
    <View style={[a.cover,{paddingTop:top+8,minHeight:top+248}]}>
      <Image source={require('../../assets/img/arena.webp')} accessible={false} style={a.photo} resizeMode="cover"/>
      <LinearGradient colors={['#020705cc','#02070500','#02070500','#020705ef']} locations={[0,.22,.62,1]} style={a.photo}/>
      <View style={a.row}>
        <Mark size={40}/><Text style={a.logo}>{'PADEL\nMAGAS'}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Как играть" onPress={help} style={a.help}><Text style={a.question}>?</Text></Pressable>
      </View>
      <Text accessibilityRole="header" style={a.title}>Своя{'\n'}<Text style={a.lime}>игра</Text></Text>
    </View>
    {active && match && <View>
      <Pressable onPress={()=>open(active)} accessibilityRole="button" accessibilityLabel={'Открыть '+formatName(active.format)}>
        <View style={a.row}><Text style={[gameStyles.heading,a.flex]}>{formatName(active.format)}</Text>
          <Text style={a.live}>●  В ИГРЕ</Text></View>
        <Text style={a.meta}>Корт {match.court}　·　Раунд {active.round} из {roundCount(active)}</Text>
        <View style={a.preview}>
          {(['a','b'] as const).map(side=><View key={side} style={a.flex}>
            <Text maxFontSizeMultiplier={1.1} adjustsFontSizeToFit numberOfLines={1} style={[a.number,side==='a'&&a.first]}>{(side==='a'?match.scoreA:match.scoreB)??0}</Text>
            <Text style={a.team}>{match[side]?.join(' / ') ?? 'Ожидание'}</Text>
          </View>)}
          <Text style={a.colon}>:</Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={()=>open(active)} style={a.action}>
        <Text style={a.actionText}>Продолжить игру</Text><IconArrowRight color={C.onLime} size={21}/>
      </Pressable>
    </View>}
    <Pressable accessibilityRole="button" accessibilityLabel="Создать игру" style={[a.action,active&&a.secondary]} onPress={create}>
      <Text style={[a.actionText,active&&a.normal]}>＋　Создать игру</Text>
    </Pressable>
    <View style={[a.row,a.history]}>
      <Text style={[gameStyles.heading,a.flex]}>{all?'Мои игры':'История'}</Text>
      {games.length>0&&<Pressable accessibilityRole="button" style={a.row} onPress={()=>{showAll(!all);select('all')}}>
        <Text style={a.link}>{all?'Скрыть':'Все игры'}</Text><IconChevron color={C.accent} size={14}/>
      </Pressable>}
    </View>
    {all&&<Segmented value={filter} onChange={select} items={[{id:'all',label:'Все'},{id:'live',label:'Активные'},{id:'done',label:'Завершённые'}]}/>}
    {visible.map(g=>{
      const singles = g.format==='americano';
      const n = singles?g.players.length:g.teams.length;
      const rounds=roundCount(g);
      const info=g.status==='live'?'В игре · Раунд '+g.round:g.finishedEarly?'Завершена досрочно':rounds+' '+plural(rounds,'раунд','раунда','раундов');
      return <Pressable key={g.id} accessibilityRole="button" onPress={()=>open(g)} style={[a.row,a.item]}>
        <View style={a.symbol}><FormatIcon format={g.format}/></View>
        <View style={a.flex}><Text style={a.name}>{formatName(g.format)}</Text>
          <Text style={a.meta}>{n} {singles?plural(n,'игрок','игрока','игроков'):plural(n,'пара','пары','пар')} · {info}</Text></View>
        <Text style={a.meta}>{new Date(g.createdAt).toLocaleDateString('ru-RU',{day:'numeric',month:'short'})}</Text><IconChevron size={16}/>
      </Pressable>
    })}
    {!visible.length&&<Text style={gameStyles.meta}>{all?'Здесь пока нет игр.':'Здесь появятся ваши прошлые игры.'}</Text>}
  </View>;
}

const a=sheet(()=>({
  row:{flexDirection:'row',alignItems:'center',gap:8,minHeight:HIT},
  flex:{flex:1,minWidth:0},
  cover:{marginHorizontal:-S.xl,paddingHorizontal:S.xl,backgroundColor:'#020705',overflow:'hidden'},
  photo:{position:'absolute',top:0,left:0,right:0,bottom:0,width:'auto',height:'auto'},
  logo:{color:'white',fontFamily:DISP,fontSize:15,lineHeight:16,letterSpacing:-.5},
  help:{width:HIT,height:HIT,alignItems:'center',justifyContent:'center',backgroundColor:'#02070599',borderRadius:24,marginLeft:'auto'},
  question:{color:'white',borderWidth:2,borderColor:'white',width:20,height:20,borderRadius:10,fontSize:13,lineHeight:16,textAlign:'center',fontFamily:BOLD},
  title:{...TITLE.hero,color:'white',marginTop:56,letterSpacing:-2.5,textShadowColor:'#02070580',textShadowRadius:8},
  lime:{color:'#C9F23D'},
  live:{fontSize:11,fontFamily:BOLD,letterSpacing:1,color:C.accent},
  meta:{color:C.dim,fontFamily:DISP_MED,fontSize:12,lineHeight:17},
  preview:{flexDirection:'row',gap:20,paddingVertical:10},
  number:{color:C.text,fontFamily:DISP,fontSize:80,lineHeight:89,letterSpacing:-4,textAlign:'center'},
  first:{color:C.accent},
  colon:{position:'absolute',width:24,left:'50%',marginLeft:-12,top:10,textAlign:'center',fontSize:45,lineHeight:84,fontFamily:DISP,color:C.dim},
  team:{fontSize:14,fontFamily:BOLD,color:C.text,textAlign:'center'},
  action:{backgroundColor:C.lime,borderRadius:R.lg,minHeight:52,flexDirection:'row',gap:10,alignItems:'center',justifyContent:'center',marginTop:8},
  secondary:{backgroundColor:C.surface2,minHeight:47},
  actionText:{fontFamily:BOLD,fontSize:16,color:C.onLime},
  normal:{color:C.text},
  history:{marginTop:9},
  link:{fontFamily:BOLD,fontSize:13,color:C.accent},
  item:{minHeight:60,paddingVertical:6,borderBottomWidth:1,borderColor:C.line},
  name:{fontFamily:BOLD,fontSize:15,color:C.text},
  symbol:{width:42,height:42,alignItems:'center',justifyContent:'center',backgroundColor:C.accentSoft,borderRadius:R.md},
}));
