// «Своя игра» — локальные мини-турниры для компании друзей.
// Всё живёт на одном телефоне: имена вводятся вручную, аккаунт не нужен,
// сервер не участвует. Модель и жеребьёвка — чистые функции без React.

export type Format = 'americano' | 'playoff' | 'roundrobin';

export type Pair = [string, string];

export interface Match {
  id: string;
  round: number;
  court: number;
  /** Пусто, пока в плей-офф не определился участник. */
  a: Pair | null;
  b: Pair | null;
  scoreA: number | null;
  scoreB: number | null;
  done: boolean;
}

export interface Game {
  id: string;
  format: Format;
  title: string;
  /** Американо и круговой — команды; в американо команды меняются каждый раунд. */
  players: string[];
  teams: Pair[];
  matches: Match[];
  round: number;
  status: 'live' | 'done';
  createdAt: number;
}

export const FORMATS: { id: Format; name: string; short: string; about: string; min: number }[] = [
  {
    id: 'americano',
    name: 'Американо',
    short: 'Пары меняются каждый раунд, очки личные',
    about: 'Каждый играет с каждым: партнёр меняется каждый раунд, очки считаются на игрока. Хорошо для компании 4–16 человек разного уровня.',
    min: 4,
  },
  {
    id: 'playoff',
    name: 'Плей-офф',
    short: 'Сетка на вылет, пары постоянные',
    about: 'Классическая сетка: проигравший вылетает, победитель идёт дальше. Пары вводятся сразу — 4, 8 или 16 команд.',
    min: 4,
  },
  {
    id: 'roundrobin',
    name: 'Круговой',
    short: 'Каждая пара играет с каждой',
    about: 'Постоянные пары и полный круг: все играют со всеми, победитель — по очкам. Хорошо для 4–8 команд.',
    min: 2,
  },
];

export const formatName = (f: Format) => FORMATS.find(x => x.id === f)?.name ?? f;

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr];
  let s = seed;
  for (let i = a.length - 1; i > 0; i -= 1) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Один раунд американо: все игроки делятся на корты по четыре,
 *  пары внутри корта меняются от раунда к раунду. */
export function americanoRound(players: string[], round: number): Match[] {
  const ordered = shuffle(players, round * 7919 + 13);
  const matches: Match[] = [];
  for (let i = 0; i + 3 < ordered.length; i += 4) {
    const [p1, p2, p3, p4] = ordered.slice(i, i + 4);
    matches.push({
      id: uid('m'),
      round,
      court: matches.length + 1,
      a: [p1, p2],
      b: [p3, p4],
      scoreA: null,
      scoreB: null,
      done: false,
    });
  }
  return matches;
}

/** Сетка плей-офф: первый круг из пар, дальше — пустые слоты. */
function playoffMatches(teams: Pair[]): Match[] {
  const size = Math.max(4, 2 ** Math.ceil(Math.log2(Math.max(2, teams.length))));
  const first: Match[] = [];
  for (let i = 0; i < size / 2; i += 1) {
    first.push({
      id: uid('m'),
      round: 1,
      court: i + 1,
      a: teams[i * 2] ?? null,
      b: teams[i * 2 + 1] ?? null,
      scoreA: null,
      scoreB: null,
      done: false,
    });
  }
  const matches = [...first];
  let count = first.length;
  let round = 2;
  while (count > 1) {
    count /= 2;
    for (let i = 0; i < count; i += 1) {
      matches.push({ id: uid('m'), round, court: i + 1, a: null, b: null, scoreA: null, scoreB: null, done: false });
    }
    round += 1;
  }
  return matches;
}

/** Круговой: каждая пара с каждой (алгоритм круга). */
function roundRobinMatches(teams: Pair[]): Match[] {
  const list: (Pair | null)[] = [...teams];
  if (list.length % 2 === 1) list.push(null);
  const n = list.length;
  const matches: Match[] = [];
  for (let r = 0; r < n - 1; r += 1) {
    for (let i = 0; i < n / 2; i += 1) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) {
        matches.push({ id: uid('m'), round: r + 1, court: i + 1, a, b, scoreA: null, scoreB: null, done: false });
      }
    }
    const fixed = list[0];
    const rest = list.slice(1);
    rest.unshift(rest.pop() as Pair | null);
    list.splice(0, list.length, fixed, ...rest);
  }
  return matches;
}

export function createGame(input: {
  format: Format;
  title: string;
  players: string[];
  teams: Pair[];
}): Game {
  const { format, players, teams } = input;
  const title = input.title.trim() || `Своя игра · ${formatName(format)}`;
  let matches: Match[] = [];
  if (format === 'americano') matches = americanoRound(players, 1);
  if (format === 'playoff') matches = playoffMatches(teams);
  if (format === 'roundrobin') matches = roundRobinMatches(teams);
  return {
    id: uid('g'),
    format,
    title,
    players,
    teams,
    matches,
    round: 1,
    status: 'live',
    createdAt: Date.now(),
  };
}

export function nextAmericanoRound(game: Game): Game {
  const round = game.round + 1;
  return { ...game, round, matches: [...game.matches, ...americanoRound(game.players, round)] };
}

/** Победитель матча по счёту; null при ничьей. */
export function matchWinner(m: Match): 'a' | 'b' | null {
  if (m.scoreA == null || m.scoreB == null) return null;
  if (m.scoreA === m.scoreB) return null;
  return m.scoreA > m.scoreB ? 'a' : 'b';
}

/** Плей-офф: после счёта победитель встаёт в следующий круг. */
export function advancePlayoff(game: Game, matchId: string): Game {
  const matches = game.matches.map(m => ({ ...m }));
  const src = matches.find(m => m.id === matchId);
  if (!src || !src.done) return game;
  const winner = matchWinner(src);
  if (!winner) return game;
  const win = winner === 'a' ? src.a : src.b;
  const nextRound = matches.filter(m => m.round === src.round + 1);
  if (nextRound.length === 0) return { ...game, matches };
  const indexInRound = matches.filter(m => m.round === src.round).findIndex(m => m.id === matchId);
  const target = nextRound[Math.floor(indexInRound / 2)];
  if (!target) return { ...game, matches };
  const slot: 'a' | 'b' = indexInRound % 2 === 0 ? 'a' : 'b';
  target[slot] = win;
  return { ...game, matches };
}

export interface StandingRow {
  name: string;
  played: number;
  wins: number;
  points: number;
  diff: number;
}

/** Личная таблица американо: очки — сумма своих очков, при равенстве — победы и разница. */
export function americanoStandings(game: Game): StandingRow[] {
  const map = new Map<string, StandingRow>();
  const row = (name: string) => {
    const r = map.get(name) ?? { name, played: 0, wins: 0, points: 0, diff: 0 };
    map.set(name, r);
    return r;
  };
  game.players.forEach(row);
  for (const m of game.matches) {
    if (!m.done || !m.a || !m.b || m.scoreA == null || m.scoreB == null) continue;
    const winner = matchWinner(m);
    for (const name of m.a) {
      const r = row(name);
      r.played += 1; r.points += m.scoreA; r.diff += m.scoreA - m.scoreB;
      if (winner === 'a') r.wins += 1;
    }
    for (const name of m.b) {
      const r = row(name);
      r.played += 1; r.points += m.scoreB; r.diff += m.scoreB - m.scoreA;
      if (winner === 'b') r.wins += 1;
    }
  }
  return [...map.values()].sort((x, y) => y.points - x.points || y.wins - x.wins || y.diff - x.diff);
}

/** Таблица кругового/плей-офф по парам. */
export function teamStandings(game: Game): StandingRow[] {
  const map = new Map<string, StandingRow>();
  const key = (p: Pair) => p.join(' / ');
  const row = (p: Pair) => {
    const k = key(p);
    const r = map.get(k) ?? { name: k, played: 0, wins: 0, points: 0, diff: 0 };
    map.set(k, r);
    return r;
  };
  game.teams.forEach(row);
  for (const m of game.matches) {
    if (!m.done || !m.a || !m.b || m.scoreA == null || m.scoreB == null) continue;
    const winner = matchWinner(m);
    const a = row(m.a); const b = row(m.b);
    a.played += 1; a.points += m.scoreA; a.diff += m.scoreA - m.scoreB;
    b.played += 1; b.points += m.scoreB; b.diff += m.scoreB - m.scoreA;
    if (winner === 'a') a.wins += 1;
    if (winner === 'b') b.wins += 1;
  }
  return [...map.values()].sort((x, y) => y.wins - x.wins || y.points - x.points || y.diff - x.diff);
}

export function currentRoundMatches(game: Game): Match[] {
  return game.matches.filter(m => m.round === game.round);
}

/** Матч закончен: кто-то взял 11 очков с разницей минимум 2. */
export function matchIsDone(m: Match): boolean {
  if (m.scoreA == null || m.scoreB == null) return false;
  const a = m.scoreA;
  const b = m.scoreB;
  return (a >= 11 || b >= 11) && Math.abs(a - b) >= 2;
}

/**
 * Пересобирает состояние игры по введённым очкам: отмечает законченные матчи
 * и заново расставляет победителей по сетке. Нужна для автoсохранения и для
 * отмены очка: если счёт уменьшили, матч снова «идёт», а сетка чистится.
 */
export function rebuild(game: Game): Game {
  const matches = game.matches.map(m => ({ ...m, done: matchIsDone(m) }));
  const byId = new Map(matches.map(m => [m.id, m]));

  if (game.format === 'playoff') {
    for (const m of matches) {
      if (m.round > 1) {
        m.a = null;
        m.b = null;
      }
    }
    const rounds = [...new Set(matches.map(m => m.round))].sort((x, y) => x - y);
    for (const r of rounds) {
      const inRound = matches.filter(m => m.round === r).sort((x, y) => x.court - y.court);
      inRound.forEach((m, idx) => {
        if (!m.done || !m.a || !m.b) return;
        const w = matchWinner(m);
        if (!w) return;
        const next = matches.filter(x => x.round === r + 1).sort((x, y) => x.court - y.court)[Math.floor(idx / 2)];
        if (!next) return;
        const slot: 'a' | 'b' = idx % 2 === 0 ? 'a' : 'b';
        next[slot] = w === 'a' ? m.a : m.b;
      });
    }
  }

  let status: Game['status'] = 'live';
  if (game.format === 'playoff') {
    const lastRound = Math.max(...matches.map(m => m.round));
    const final = matches.find(m => m.round === lastRound);
    if (final?.done) status = 'done';
  } else {
    const total = Math.max(1, game.players.length - 1);
    const lastRound = Math.max(...matches.map(m => m.round));
    const lastMatches = matches.filter(m => m.round === lastRound);
    if (lastRound >= total && lastMatches.length > 0 && lastMatches.every(m => m.done)) status = 'done';
  }
  return { ...game, matches, status };
}

/** Счёт матча после тапа: 0..99, без отрицательных. */
export function applyPoint(
  game: Game,
  matchId: string,
  side: 'a' | 'b',
  delta: number,
): Game {
  const matches = game.matches.map(m => {
    if (m.id !== matchId) return { ...m };
    const a = m.scoreA ?? 0;
    const b = m.scoreB ?? 0;
    return side === 'a'
      ? { ...m, scoreA: Math.max(0, Math.min(99, a + delta)), scoreB: b }
      : { ...m, scoreA: a, scoreB: Math.max(0, Math.min(99, b + delta)) };
  });
  return rebuild({ ...game, matches });
}
