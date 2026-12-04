// Конфетти для финала игры: лёгкие частицы на Animated, без сторонних библиотек.
import { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { C } from '../theme';

const COLORS = [C.lime, C.amber, '#7EE0A3', '#F0A93B', '#FFFFFF'];

export function Confetti({ run }: { run: boolean }) {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo(
    () => Array.from({ length: 26 }, (_, i) => ({
      key: i,
      x: Math.random() * width,
      delay: Math.random() * 600,
      size: 6 + Math.random() * 8,
      color: COLORS[i % COLORS.length],
      tilt: Math.random() * 360,
    })),
    [width],
  );
  const anims = useRef(pieces.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    if (!run) return;
    anims.forEach((v, i) => {
      v.setValue(0);
      Animated.timing(v, {
        toValue: 1,
        duration: 2200 + (i % 5) * 250,
        delay: pieces[i].delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    });
  }, [run, anims, pieces]);

  if (!run) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Animated.View
          key={p.key}
          style={{
            position: 'absolute',
            left: p.x,
            top: -20,
            width: p.size,
            height: p.size * 1.6,
            borderRadius: 2,
            backgroundColor: p.color,
            opacity: 0.95,
            transform: [
              { translateY: anims[i].interpolate({ inputRange: [0, 1], outputRange: [0, height + 40] }) },
              { rotate: `${p.tilt}deg` },
            ],
          }}
        />
      ))}
    </View>
  );
}
