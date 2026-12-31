const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createGame, defaultRules, personalRules, currentRoundMatches, americanoStandings,
  nextRound, adjustScore, enterScore, finishTimed, changeRules, americanoRound
} = require('../src/selfgame/model.ts');

const game = (size, format = 'americano', overrides = {}) => createGame({
  format, title: '', teams: [], players: Array.from({length:size}, (_, i) => 'P'+i),
  rules:{...personalRules(size), ...overrides},
});

test('Полный круг даёт каждого партнёра один раз и каждого соперника дважды', () => {
  for (const n of [4,8,12,16]) {
    let g=game(n);
    assert.equal(g.rules.scoring,'total');
    assert.equal(g.rules.points,24);
    for (let r=1;r<n;r++) {
      assert.equal(g.round,r);
      assert.equal(currentRoundMatches(g).length,n/4);
      for (const m of currentRoundMatches(g)) g=enterScore(g,m.id,'a',12);
      g=nextRound(JSON.parse(JSON.stringify(g)));
    }
    assert.equal(g.status,'done');
    for (const x of g.players) for(const y of g.players) if(x!==y) {
      let together=0, against=0;
      for (const {a,b} of g.matches) {
        if (a.includes(x)&&a.includes(y)||b.includes(x)&&b.includes(y)) together++;
        if (a.includes(x)&&b.includes(y)||b.includes(x)&&a.includes(y)) against++;
      }
      assert.deepEqual([together,against],[1,2]);
    }
  }
});

test('Ввод с обеих сторон и исправление затрагивают только нужный корт', () => {
  let g=game(8);
  const [one,two]=g.matches;
  for(const score of [25,-1,0.3,NaN]) assert.equal(enterScore(g,one.id,'a',score),g);
  g=enterScore(g,one.id,'a',14);
  assert.equal(g.matches[0].scoreB,10);
  assert.equal(g.matches[1],two);
  assert.equal(nextRound(g),g);
  g=enterScore(g,one.id,'b',12);
  assert.equal(g.matches[0].scoreA,12);
  g=adjustScore(g,one.id,'a',-1);
  assert.equal(g.matches[0].done,false);
  g=adjustScore(g,one.id,'b',1);
  assert.equal(g.matches[0].done,true);
  g=nextRound(enterScore(g,two.id,'b',0));
  assert.equal(g.round,2);
  assert.equal(enterScore(g,one.id,'a',4),g);
});

test('Мексикано собирает новые пары из рейтинга только после всех результатов', () => {
  let g=game(8,'mexicano');
  const [one,two]=g.matches;
  assert.equal(new Set(g.matches.flatMap(m=>[...m.a,...m.b])).size,8);
  g=enterScore(g,one.id,'a',16);
  assert.equal(nextRound(g),g);
  g=enterScore(g,two.id,'b',13);
  const names=americanoStandings(g).map(x=>x.name);
  g=nextRound(g);
  assert.deepEqual(currentRoundMatches(g).flatMap(m=>[...m.a,...m.b]), [0,3,1,2,4,7,5,6].map(i=>names[i]));
});

test('По времени допускается ничья, финал фиксируется на текущих кортах', () => {
  let g=game(8,'mexicano',{scoring:'timed',timerMinutes:12});
  const [one,two]=g.matches;
  g=enterScore(enterScore(g,one.id,'a',11),one.id,'b',11);
  g=adjustScore(g,two.id,'a',1);
  assert.equal(nextRound(g),g);
  g=finishTimed(g);
  assert.equal(americanoStandings(g).filter(x=>x.wins).length,2);
  assert.equal(nextRound(g).round,2);
  assert.equal(finishTimed(nextRound(g)).round,2);
});

test('Ввод до 11 проверяет отрыв, исправления и сохранение правил', () => {
  let g=game(4,'americano',defaultRules(4));
  const {id}=g.matches[0];
  g=enterScore(enterScore(g,id,'b',10),id,'a',11);
  assert.equal(g.matches[0].done,false);
  g=changeRules(g,personalRules(4));
  g=enterScore(g,id,'a',12);
  assert.equal(g.matches[0].done,true);
  const invalid=enterScore(g,id,'a',15);
  assert.equal(invalid.matches[0].done,false);
  assert.equal(nextRound(invalid),invalid);
  assert.equal(americanoStandings(invalid)[0].played,0);
  assert.equal(nextRound(g).round,2);
});

test('Старая партия продолжает исходную ротацию без смены правил', () => {
  let g=game(8);
  delete g.rotation;
  g.matches=americanoRound(g.players,1);
  delete g.rules;
  for(const m of g.matches)g=enterScore(g,m.id,'a',11);
  const old=americanoRound(g.players,2,g.matches).map(m=>[m.a,m.b]);
  assert.deepEqual(currentRoundMatches(nextRound(g)).map(m=>[m.a,m.b]),old);
});

test('Ввод 12:10 начинается с любой пары, 12:0 не попадает в таблицу', () => {
  let g=game(4,'americano',defaultRules(4));
  const id=g.matches[0].id;
  g=enterScore(g,id,'a',12);
  assert.equal(g.matches[0].scoreA,12);
  assert.equal(americanoStandings(g)[0].played,0);
  assert.equal(enterScore(g,id,'b',10).matches[0].done,true);
});
