import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import type { Game } from './model';

const KEY = 'magas.self-games.v1';
const empty = { games: [] as Game[], ready: false };
let snapshot = empty;
let load: Promise<void> | undefined;
let pending = Promise.resolve();
const subscribers = new Set<() => void>();

function publish(games: Game[]) {
  snapshot = { games, ready: true };
  subscribers.forEach(listener => listener());
}

function subscribe(listener: () => void) {
  subscribers.add(listener);
  return () => { subscribers.delete(listener); };
}

async function hydrate() {
  let games: Game[] = [];
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const stored = raw ? JSON.parse(raw) : [];
    if (Array.isArray(stored)) games = stored;
  } catch {
    // The game is still playable if the device cannot read its archive.
  }
  publish(games);
}

function persist(games: Game[]) {
  publish(games);
  const data = JSON.stringify(games);
  pending = pending.then(() => AsyncStorage.setItem(KEY, data)).catch(() => {});
}

export function useGames() {
  useEffect(() => { load ??= hydrate(); }, []);
  return useSyncExternalStore(subscribe, () => snapshot, () => empty);
}

export function getGame(id: string) {
  return snapshot.games.find(game => game.id === id);
}

export function addGame(game: Game) {
  persist([game, ...snapshot.games]);
}

export function updateGame(game: Game) {
  persist(snapshot.games.map(current => current.id === game.id ? game : current));
}
