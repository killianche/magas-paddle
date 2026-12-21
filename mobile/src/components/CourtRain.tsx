import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, AppState, Easing, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Svg, { Path } from 'react-native-svg';

// Two identical strips separated by one exact wind + gravity vector.
// Only their parent moves, so the native driver can run without JS frames.
function rainPath(count: number, length: number) {
  let seed = count;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  let path = '';
  for (let i = 0; i < count; i++) {
    const x = Math.floor(random() * 484) - 14;
    const y = Math.floor(random() * 600);
    const h = Math.round(length * (.45 + random()));
    for (const n of [0, 1]) path += `M${x - n * 60} ${y + n * 600}l${-h / 10} ${h}`;
  }
  return path;
}

const layers = [
  { path: rainPath(145, 4), duration: 3400, width: .7, opacity: .28 },
  { path: rainPath(74, 9), duration: 2050, width: .9, opacity: .36 },
  { path: rainPath(27, 17), duration: 1280, width: 1.35, opacity: .22 },
];

function Sheet({ layer, height, width }: { layer: typeof layers[number]; height: number; width: number }) {
  const phase = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(phase, {
      toValue: 1, duration: layer.duration, easing: Easing.linear, isInteraction: false, useNativeDriver: true,
    }));
    loop.start();
    return () => loop.stop();
  }, [layer, phase]);
  return <Animated.View style={{ position: 'absolute', left: 0, top: -height, width: width * 1.15, height: height * 2,
    transform: [
      { translateY: phase.interpolate({inputRange:[0,1],outputRange:[0,height]}) },
      { translateX: phase.interpolate({inputRange:[0,1],outputRange:[0,-width*.15]}) },
    ] }}>
    <Svg width="100%" height="100%" viewBox="0 0 460 1200" preserveAspectRatio="none">
      <Path d={layer.path} stroke="#e2fff3" strokeWidth={layer.width} opacity={layer.opacity} strokeLinecap="round"/>
    </Svg>
  </Animated.View>;
}

export function CourtRain() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [visible, setVisible] = useState(false);
  useFocusEffect(useCallback(() => {
    let mounted = true;
    let reduced = true;
    const sync = () => setVisible(!reduced && AppState.currentState === 'active');
    const state = AppState.addEventListener('change', sync);
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', value => { reduced = value; sync() });
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) { reduced = value; sync() }
    });
    return () => { mounted = false; state.remove(); motion.remove(); setVisible(false) };
  }, []));
  if (!visible) return null;
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow:'hidden' }]}
    onLayout={({nativeEvent:{layout}}) => setSize({width:layout.width,height:layout.height})}>
    {size.height > 0 && layers.map(layer => <Sheet key={layer.duration} layer={layer} {...size}/>)}
  </View>;
}
