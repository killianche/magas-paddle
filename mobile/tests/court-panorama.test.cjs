const {test} = require('node:test');
const assert = require('node:assert/strict');
const {panoramaId, cardRate} = require('../src/courtPanorama.ts');
const {withCourtStyle} = require('../src/courtStyle.ts');

test('Six distinct views with club defaults, overrides follow the configured colour', () => {
  for (let i=1; i<=6; i++) {
    const id='c'+i;
    const row = withCourtStyle({courtId:id, isFootball:false});
    assert.equal(panoramaId(id,row.color),id);
    assert.ok(['c2','c4'].includes(panoramaId(id,{key:'green'})));
    assert.ok(['c1','c3','c5','c6'].includes(panoramaId(id,{key:'blue'})));
  }
  assert.equal(panoramaId('new',{key:'green'}),'c2');
  assert.equal(panoramaId('new',{key:'blue'}),'c1');
});
test('Show exact hourly tariff or minimum of bookable prices only', () => {
  const row={closed:false,hours:[]};
  assert.equal(cardRate(row,false),null);
  row.hours=[{price:100,status:'past'},{price:125,status:'busy'},{price:0,status:'free'},
    {price:250000,status:'free'},{price:250000,status:'free'}];
  assert.deepEqual(cardRate(row,false),{price:250000,variable:false});
  row.hours.push({price:200000,status:'free'});
  assert.deepEqual(cardRate(row,false),{price:200000,variable:true});
  assert.equal(cardRate(row,true),null);
  assert.equal(cardRate({...row,closed:true},false),null);
});
