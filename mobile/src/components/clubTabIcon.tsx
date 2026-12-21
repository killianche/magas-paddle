import Svg, { Circle, Path, Rect } from 'react-native-svg';

type Props = { name: 'home' | 'bookings' | 'tournaments' | 'game'; color: string; focused: boolean };

// Общая сетка и оптическая толщина для четырёх вкладок.
export function ClubTabIcon({ name, color, focused }: Props) {
  return (
    <Svg width={25} height={25} viewBox="0 0 26 26" fill="none" stroke={color}
      strokeWidth={focused ? 2.05 : 1.8} strokeLinecap="round" strokeLinejoin="round">
      {name === 'home' && <>
        <Path d="M3 12Q3 10 5 8.5L11 3.8Q13 2.3 15 3.8L21 8.5Q23 10 23 12L22 20Q21.6 23 18.5 23H7.5Q4.4 23 4 20Z"
          fill={color} fillOpacity={focused ? 0.19 : 0} />
        <Path d="M10 18.5H16" />
      </>}
      {name === 'bookings' && <>
        <Rect x={3} y={5} width={20} height={18} rx={5}/>
        <Path d="M8 3V7M18 3V7M3 10H23M9.5 16.5L12 19L17 14"/>
      </>}
      {name === 'tournaments' && <>
        <Path d="M6.5 3.5H19.5L19 10Q18.5 16 13 16Q7.5 16 7 10Z"
          fill={color} fillOpacity={focused ? 0.2 : 0}/>
        <Path d="M6.5 6H2.5Q2.5 13 8 13M19.5 6H23.5Q23.5 13 18 13M13 16V20L8 23H18L13 20"/>
      </>}
      {name === 'game' && <>
        <Path d="M8 15C4 10 9 3 15.5 3C21 3 24 8.5 21 14C19 18 14 20 10.5 17L5 23L2.8 20.8Z"/>
        {[12,16].flatMap(x => [8,12].map(y => <Circle key={x+'-'+y} cx={x} cy={y} r={1.05} stroke="none" fill={color}/>))}
        <Circle cx={20.5} cy={21} r={2.3}/>
      </>}
    </Svg>
  );
}
