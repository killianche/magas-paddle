// Run with Node 22: node --experimental-strip-types --test tests/self-game.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  adjustScore, americanoRound, americanoStandings, changeRules, createGame, currentRoundMatches,
  defaultRules, nextRound, roundCount, teamStandings,
} = require('../src/selfgame/model.ts');

const names = count => Array.from({ length: count }, (_, i) => 'Игрок ' + (i + 1));
const pairs = count => Array.from({ length: count }, (_, i) => ['A' + i, 'B' + i]);

function start(format, count, overrides = {}) {
  const americano = format === 'americano';
  return createGame({
    format, title: '', players: americano ? names(count) : [], teams: americano ? [] : pairs(count),
    rules: { ...defaultRules(americano ? count : 0), ...overrides },
  });
}

function tap(game, match, side, times) {
  for (let i = 0; i < times; i++) game = adjustScore(game, match.id, side, 1);
  return game;
}

test('Американо меняет партнёров, распределяет соперников и переносит исходные имена', () => {
  for (const count of [4, 8, 12, 16]) {
    const roster = names(count);
    const matches = [];
    const partners = new Set();
    const opponents = new Set();
    const key = (a, b) => [a, b].sort().join('/');
    for (let round = 1; round < count; round++) {
      const courts = americanoRound(roster, round, matches);
      assert.deepEqual(courts.flatMap(match => [...match.a, ...match.b]).sort(), roster.slice().sort());
      for (const match of courts) {
        for (const team of [match.a, match.b]) {
          assert.ok(!partners.has(key(...team)));
          partners.add(key(...team));
        }
        for (const a of match.a) for (const b of match.b) opponents.add(key(a, b));
      }
      matches.push(...courts);
    }
    assert.ok(opponents.size >= count * (count - 1) / 2 * .9);
  }
});

test('Фиксированная сумма допускает ничью, очки идут игрокам, итог можно исправить', () => {
  let game = start('americano', 4, { rounds: 1, points: 4, scoring: 'total' });
  const match = game.matches[0];
  game = tap(tap(game, match, 'a', 2), match, 'b', 2);
  assert.equal(game.status, 'done');
  assert.deepEqual(americanoStandings(game).map(row => [row.played, row.wins, row.points]), Array(4).fill([1, 0, 2]));
  game = adjustScore(game, match.id, 'b', -1);
  assert.equal(game.status, 'live');
  assert.equal(americanoStandings(game)[0].played, 0);
  game = adjustScore(game, match.id, 'a', 1);
  assert.equal(game.status, 'done');
  assert.equal(americanoStandings(game)[0].points, 3);
});

test('Плей-офф ждёт все корты и обновляет сетку после исправления', () => {
  let game = start('playoff', 4, { points: 2 });
  const [first, second, final] = game.matches;
  game = tap(game, first, 'a', 2);
  assert.equal(nextRound(game), game);
  assert.deepEqual(game.matches[2].a, first.a);
  game = adjustScore(game, first.id, 'a', -1);
  assert.equal(game.matches[2].a, null);
  game = tap(game, first, 'b', 3);
  game = tap(game, second, 'a', 2);
  game = nextRound(game);
  assert.deepEqual(currentRoundMatches(game).map(match => [match.a, match.b]), [[first.b, second.a]]);
  assert.equal(adjustScore(game, first.id, 'b', -1), game);
  game = tap(game, final, 'a', 2);
  assert.equal(game.status, 'done');
  assert.equal(teamStandings(game)[0].name, first.b.join(' / '));
});

test('Круговой при нечётном числе пар пропускает раунд по очереди, новые правила идут в следующие матчи', () => {
  let game = start('roundrobin', 5, { points: 2, winByTwo: false });
  assert.equal(game.matches.length, 10);
  assert.equal(roundCount(game), 5);
  assert.equal(new Set(game.matches.map(match => [match.a[0], match.b[0]].sort().join('/'))).size, 10);
  const [first, second] = game.matches;
  game = tap(game, first, 'a', 1);
  game = changeRules(game, { ...game.rules, points: 3 });
  game = tap(game, first, 'a', 1);
  assert.equal(game.matches[0].done, true);
  game = tap(game, second, 'a', 2);
  assert.equal(game.matches[1].done, false);
  game = tap(game, second, 'a', 1);
  assert.equal(game.matches[1].done, true);
  assert.equal(nextRound(game).round, 2);
});

test('Таймер хранится в игре, останавливается после раунда и сбрасывается в следующем', () => {
  let game = start('americano', 4, { points: 1, winByTwo: false, timerMinutes: 10 });
  game.timer = { elapsed: 1500, startedAt: Date.now() - 2000 };
  game = tap(game, game.matches[0], 'a', 1);
  assert.ok(game.timer.elapsed >= 3500);
  assert.equal(game.timer.startedAt, undefined);
  assert.equal(nextRound(game).timer, undefined);
  assert.equal(changeRules(game, { ...game.rules, timerMinutes: 0 }).timer, undefined);
});

const { isMatchPoint, undoPoint } = require('../src/selfgame/model.ts');
test('Матчбол, сохранение и отмена последнего очка на каждом корте', () => {
  let g = start('americano', 8, {rounds: 1});
  const [x,y] = currentRoundMatches(g);
  g=tap(tap(g,x,'a',10),x,'b',10);
  assert.equal(isMatchPoint(g,g.matches[0]),false);
  g=tap(g,x,'a',1);
  assert.equal(isMatchPoint(g,g.matches[0]),true);
  g=tap(tap(g,x,'a',1),y,'b',11);
  assert.equal(g.status,'done');
  g=undoPoint(JSON.parse(JSON.stringify(g)),x.id);
  assert.equal(g.status,'live');
  assert.equal(g.matches[0].scoreA,11);
  assert.equal(g.matches[1].scoreB,11);
  g=undoPoint(undoPoint(g,x.id),x.id);
  assert.deepEqual([g.matches[0].scoreA,g.matches[0].scoreB],[10,9]);
});
test('Общая сумма и старые матчи без журнала нажатий', () => {
  let g=start('americano',4,{scoring:'total',points:4});
  const m=g.matches[0];
  g=tap(g,m,'b',3);
  assert.equal(isMatchPoint(g,g.matches[0]),true);
  delete g.matches[0].rally;
  assert.equal(undoPoint(g,m.id),g);
  g=adjustScore(g,m.id,'b',-1);
  assert.equal(g.matches[0].scoreB,2);
  g=tap(g,m,'a',2);
  const next=nextRound(g);
  assert.equal(undoPoint(next,m.id),next);
});

test('Each minus corrects its own side after 11–6 and survives reload', () => {
  let game = start('americano', 4);
  const [m] = currentRoundMatches(game);
  assert.equal(adjustScore(game, m.id, 'b', -1), game);
  game = tap(tap(game, m, 'b', 6), m, 'a', 11);
  const score = g => {
    const [match] = currentRoundMatches(g);
    return [match.scoreA, match.scoreB, match.done];
  };
  assert.deepEqual(score(game), [11, 6, true]);
  game = adjustScore(JSON.parse(JSON.stringify(game)), m.id, 'b', -1);
  assert.deepEqual(score(game), [11, 5, true]);
  game = adjustScore(game, m.id, 'a', -1);
  assert.deepEqual(score(game), [10, 5, false]);
  assert.deepEqual(score(adjustScore(game, m.id, 'b', 1)), [10, 6, false]);
});
