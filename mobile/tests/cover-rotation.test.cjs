const { test } = require('node:test');
const assert = require('node:assert/strict');
const { coverForVisit } = require('../src/coverRotation.ts');

test('Один кадр в пределах часа, без пропусков при перерыве, затем повтор', () => {
  let visit = null;
  for (const [i,h] of [0,1,2,26,27,101].entries()) {
    visit = coverForVisit(visit, h * 3600000, 5);
    assert.equal(visit.index, i % 5);
    const saved = JSON.parse(JSON.stringify(visit));
    assert.equal(coverForVisit(saved, (h+1)*3600000-1, 5), saved);
  }
});
test('Некорректное сохранение возвращает ночную обложку', () => {
  for (const saved of [{}, {index:-1,hour:2}, {index:5,hour:1}, {index:1.3,hour:1}])
    assert.equal(coverForVisit(saved, 3600000, 5).index, 0);
});
