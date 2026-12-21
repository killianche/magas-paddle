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
  scoreRules?: GameRules;
  /** Порядок очков с момента обновления. Старые очки исправляются вручную. */
  rally?: string;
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
  rules?: GameRules;
  timer?: GameTimer;
  finishedEarly?: boolean;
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
    about: 'Все пары сыграют друг с другом. Места определяются по победам, затем по очкам.',
    min: 2,
  },
];

export const formatName = (f: Format) => FORMATS.find(x => x.id === f)?.name ?? f;

let seq = 0;
const uid = (p: string) => `${p}${Date.now().toString(36)}${(seq++).toString(36)}`;

export type GameRules = {
  scoring: 'target' | 'total';
  points: number;
  winByTwo: boolean;
  rounds: number;
  timerMinutes: number;
};

export type GameTimer = {
  elapsed: number;
  startedAt?: number;
};

export function pauseTimer(game: Game, now = Date.now()): Game {
  const timer = game.timer;
  if (timer?.startedAt === undefined) return game;
  return { ...game, timer: { elapsed: timer.elapsed + Math.max(0, now - timer.startedAt) } };
}

export function rulesFor(game: Game): GameRules {
  return game.rules ?? defaultRules(game.players.length);
}

export function defaultRules(players: number): GameRules {
  return { scoring: 'target', points: 11, winByTwo: true, rounds: Math.max(1, players - 1), timerMinutes: 0 };
}

export function roundCount(game: Game): number {
  return game.format === 'americano'
    ? rulesFor(game).rounds
    : Math.max(1, ...game.matches.map(match => match.round));
}

/** The circle rotation gives each player a different partner in every round. */
export function americanoRound(players: string[], round: number, previous: Match[] = []): Match[] {
  const rotating = players.slice(1);
  const offset = (round - 1) % rotating.length;
  const ordered = [players[0], ...rotating.slice(offset), ...rotating.slice(0, offset)];
  const pairs: Pair[] = [];
  for (let i = 0; i < ordered.length / 2; i++) {
    pairs.push([ordered[i], ordered[ordered.length - 1 - i]]);
  }
  const meetings = new Map<string, number>();
  const meetingKey = (a: string, b: string) => JSON.stringify(a < b ? [a, b] : [b, a]);
  for (const match of previous) {
    if (!match.a || !match.b) continue;
    for (const a of match.a) for (const b of match.b) {
      const key = meetingKey(a, b);
      meetings.set(key, (meetings.get(key) ?? 0) + 1);
    }
  }

  // A round has at most eight pairs. Try every pairing of courts and prefer
  // the schedule with fewer repeat opponents, without altering the partners.
  function assign(remaining: Pair[]): { cost: number; courts: [Pair, Pair][] } {
    if (!remaining.length) return { cost: 0, courts: [] };
    const [first, ...others] = remaining;
    let best = { cost: Infinity, courts: [] as [Pair, Pair][] };
    for (const [i, opponent] of others.entries()) {
      let cost = 0;
      for (const a of first) for (const b of opponent) {
        cost += 3 ** (meetings.get(meetingKey(a, b)) ?? 0);
      }
      const rest = assign(others.filter((_, index) => index !== i));
      if (cost + rest.cost < best.cost) {
        best = { cost: cost + rest.cost, courts: [[first, opponent], ...rest.courts] };
      }
    }
    return best;
  }

  return assign(pairs).courts.map(([a, b], index) => ({
    id: uid('m'), round, court: index + 1, a, b, scoreA: null, scoreB: null, done: false,
  }));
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
    let court = 1;
    for (let i = 0; i < n / 2; i += 1) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a && b) {
        matches.push({ id: uid('m'), round: r + 1, court: court++, a, b, scoreA: null, scoreB: null, done: false });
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
  rules: GameRules;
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
    rules: input.rules,
  };
}

export function nextRound(game: Game): Game {
  const current = currentRoundMatches(game);
  if (game.status !== 'live' || game.round >= roundCount(game) ||
      !current.length || current.some(match => !match.done)) return game;
  const round = game.round + 1;
  const matches = game.format === 'americano'
    ? [...game.matches, ...americanoRound(game.players, round, game.matches)]
    : game.matches;
  return { ...game, round, matches, timer: undefined };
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
  if (!src) return game;
  const winner = src.done ? matchWinner(src) : null;
  const win = winner === 'a' ? src.a : winner === 'b' ? src.b : null;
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
  const key = (p: Pair) => JSON.stringify(p);
  const row = (p: Pair) => {
    const k = key(p);
    const r = map.get(k) ?? { name: p.join(' / '), played: 0, wins: 0, points: 0, diff: 0 };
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

export function canEditRound(game: Game): boolean {
  return game.status === 'live' || (!game.finishedEarly && game.round === roundCount(game) &&
    currentRoundMatches(game).length > 0 && currentRoundMatches(game).every(match => match.done));
}

export function matchRules(game: Game, match: Match): GameRules {
  return match.scoreRules ?? rulesFor(game);
}

export function undoPoint(game: Game, id: string): Game {
  const side = game.matches.find(m => m.id === id)?.rally?.slice(-1);
  return side === 'a' || side === 'b' ? adjustScore(game, id, side, -1) : game;
}

export function isMatchPoint(game: Game, match: Match): boolean {
  if (match.done || !match.a || !match.b) return false;
  const rules = matchRules(game, match);
  const a = match.scoreA ?? 0, b = match.scoreB ?? 0;
  if (game.format === 'americano' && rules.scoring === 'total') return a + b + 1 === rules.points;
  return Math.max(a,b) + 1 >= rules.points && (!rules.winByTwo || a !== b);
}

export function adjustScore(game: Game, matchId: string, side: 'a' | 'b', delta: 1 | -1): Game {
  if (!canEditRound(game)) return game;
  const match = game.matches.find(item => item.id === matchId);
  if (!match || !match.a || !match.b || match.round !== game.round || (match.done && delta === 1)) return game;

  const a = match.scoreA ?? 0;
  const b = match.scoreB ?? 0;
  const scoreA = a + (side === 'a' ? delta : 0);
  const scoreB = b + (side === 'b' ? delta : 0);
  if (scoreA < 0 || scoreB < 0 || scoreA > 999 || scoreB > 999) return game;

  const scoreRules = matchRules(game, match);
  const fixedTotal = game.format === 'americano' && scoreRules.scoring === 'total';
  if (fixedTotal && scoreA + scoreB > scoreRules.points && delta === 1) return game;
  const done = fixedTotal ? scoreA + scoreB === scoreRules.points
    : Math.max(scoreA, scoreB) >= scoreRules.points &&
      Math.abs(scoreA - scoreB) >= (scoreRules.winByTwo ? 2 : 1);
  const history = match.rally ?? '';
  const index = history.lastIndexOf(side);
  const rally = delta > 0 ? history + side : index < 0 ? history : history.slice(0,index) + history.slice(index + 1);
  const scored: Game = {
    ...game,
    status: 'live',
    matches: game.matches.map(item => item === match
      ? { ...item, scoreA, scoreB, done, rally, scoreRules: scoreA || scoreB ? scoreRules : undefined }
      : item),
  };
  const updateBracket = game.format === 'playoff' && (match.done || done);
  return finishIfComplete(updateBracket ? advancePlayoff(scored, matchId) : scored);
}

export function changeRules(game: Game, rules: GameRules): Game {
  if (game.status !== 'live') return game;
  const previous = rulesFor(game);
  return finishIfComplete({
    ...game,
    rules,
    timer: previous.timerMinutes === rules.timerMinutes ? game.timer : undefined,
    matches: game.matches.map(match => !match.scoreRules && (match.scoreA || match.scoreB || match.done)
      ? { ...match, scoreRules: previous }
      : match),
  });
}

export function finishIfComplete(game: Game): Game {
  const current = currentRoundMatches(game);
  if (game.status !== 'live' || !current.length || current.some(match => !match.done)) return game;
  const paused = pauseTimer(game);
  return game.round >= roundCount(game) ? { ...paused, status: 'done' } : paused;
}
