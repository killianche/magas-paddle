// Локальное хранилище «Своих игр». Данные живут в памяти приложения:
// аккаунт и сервер не нужны, игры доступны, пока приложение открыто.
import { useSyncExternalStore } from 'react';
import type { Game } from './model';

let games: Game[] = [];
const subs = new Set<() => void>();

function emit() { subs.forEach(fn => fn()); }

function subscribe(fn: () => void) {
  subs.add(fn);
  return () => { subs.delete(fn); };
}

export function useGames(): Game[] {
  return useSyncExternalStore(subscribe, () => games, () => games);
}

export function getGame(id: string): Game | undefined {
  return games.find(g => g.id === id);
}

export function addGame(game: Game) {
  games = [game, ...games];
  emit();
}

export function updateGame(game: Game) {
  games = games.map(g => (g.id === game.id ? game : g));
  emit();
}

export function removeGame(id: string) {
  games = games.filter(g => g.id !== id);
  emit();
}
