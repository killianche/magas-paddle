import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { coverForVisit, type CoverVisit } from './coverRotation';

const KEY = 'magas.home-cover.v1';
const covers = [
  require('../assets/img/covers/night.webp'),
  require('../assets/img/covers/carbon.webp'),
  require('../assets/img/covers/mountains.webp'),
  require('../assets/img/covers/bounce.webp'),
  require('../assets/img/covers/geometry.webp'),
];

let last: CoverVisit | null = null;
let loading: Promise<void> | undefined;

async function restore() {
  try {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved) last = JSON.parse(saved);
  } catch { /* Start with the night court if local data is unavailable. */ }
}

export function useHomeCover() {
  const [index, setIndex] = useState<number | null>(null);
  useFocusEffect(useCallback(() => {
    let focused = true;
    async function visit() {
      await (loading ??= restore());
      if (!focused) return;
      const next = coverForVisit(last, Date.now(), covers.length);
      if (next !== last) {
        last = next;
        AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      }
      setIndex(next.index);
    }
    void visit();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void visit();
    });
    return () => { focused = false; subscription.remove() };
  }, []));
  return index === null ? null : { source: covers[index], rain: index === 0 };
}
