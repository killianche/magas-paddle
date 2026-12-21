const test = require('node:test');
const assert = require('node:assert/strict');
const { withCourtStyle, isSingle, isWide } = require('../src/courtStyle.ts');
const { quickSlots } = require('../src/quickSlots.ts');

test('Club defaults agree between courts and availability, and survive slot grouping', () => {
  const courts = Array.from({length:6}, (_,i) => withCourtStyle({
    courtId:'c'+(i+1), name:'Корт '+(i+1), color:null, tags:[], isFootball:false,
    hours:[{hour:19,status:'free',maxRun:1,price:250000}],
  }));
  const choices = quickSlots({courts, maxHours:3},1).get(19);
  assert.deepEqual(choices.map(c=>c.color.key), ['blue','green','blue','green','blue','blue']);
  assert.deepEqual(choices.filter(c=>isWide(c.tags)).map(c=>c.id), ['c1']);
  assert.deepEqual(choices.filter(c=>isSingle(c.tags)).map(c=>c.id), ['c5']);
  choices.forEach(c=>assert.deepEqual(c.color,withCourtStyle({id:c.id}).color));
});
test('Club overrides and alternative labels', () => {
  const color={key:'green',hex:'#2E9A55',name:'Зелёный'};
  const c=withCourtStyle({id:'c1',color,tags:['Узкий']});
  assert.equal(c.color,color);
  assert.ok(isSingle(c.tags) && !isWide(c.tags));
  for (const tag of ['1 на 1','1×1','Одиночный','1x1']) assert.ok(isSingle([tag]));
  for (const tag of ['Ультраширокий','Ультрапанорамный','Ультра']) assert.ok(isWide([tag]));
  for(const x of [{id:'x'},{id:'c5',isFootball:true}]) assert.equal(withCourtStyle(x),x);
});
