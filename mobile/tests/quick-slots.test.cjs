const test = require('node:test');
const assert = require('node:assert/strict');
const { quickSlots } = require('../src/quickSlots.ts');

const court = (courtId, extra = {}) => ({
  courtId, name: 'Корт ' + courtId, hours: [12, 13, 14].map((hour, i) => ({
    hour, price: i ? 250000 : 200000, maxRun: 3 - i, status: 'free',
  })), ...extra,
});
const grid = { maxHours: 3, courts: [
  court('1'), court('2'), court('3', { closed: true }), court('4', { isFootball: true }),
] };
test('Courts, available starts and price across a tariff change', () => {
  const slots = quickSlots(grid, 2);
  assert.deepEqual([...slots.keys()], [12,13]);
  assert.deepEqual(slots.get(12).map(c => c.id), ['1','2']);
  assert.equal(slots.get(12)[0].price, 450000);
  assert.equal(slots.get(13)[0].price, 500000);
  assert.deepEqual([...quickSlots(grid, 1, 14).keys()], [14]);
});
test('No closed dates or unsupported durations', () => {
  assert.equal(quickSlots({ ...grid, dayOff: true }, 1).size, 0);
  for (const n of [0,4]) assert.equal(quickSlots(grid, n).size, 0);
});
test('No stitching a booking across courts or gaps', () => {
  const a = court('1'), b = court('2');
  a.hours[1].status = 'busy';
  b.hours.shift();
  const result = quickSlots({ ...grid, courts:[a,b] }, 2);
  assert.deepEqual([...result.keys()], [13]);
  assert.equal(result.get(13)[0].id, '2');
  b.hours[0].maxRun = 1;
  assert.equal(quickSlots({ ...grid, courts:[b] }, 2).size, 0);
});
