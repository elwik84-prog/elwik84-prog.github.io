import test from 'node:test';
import assert from 'node:assert/strict';
import { quoteLessons, reviewPriceRows } from './pricing.mjs';

test('review only shows savings that apply', () => {
  const quote=(kind,visits)=>quoteLessons({kind,minutes:60,visits});
  assert.deepEqual(reviewPriceRows(quote('individual',2)),[]);
  assert.deepEqual(reviewPriceRows(quote('individual',3)),[
    ['base',3500],['recurring',-175],['perVisit',3325]
  ]);
  assert.deepEqual(reviewPriceRows(quote('siblings',4)),[
    ['base',7000],['siblingSaving',-1000],['recurring',-600],['perVisit',5400]
  ]);
});

test('bundle boundaries and historical prices', () => {
  const quote=(kind,minutes,visits,version)=>quoteLessons({kind,minutes,visits,version});
  for (const [n,p] of [[1,0],[2,0],[3,5],[4,10],[7,10],[8,15],[12,20],[16,25],[48,25]]) {
    assert.equal(quote('individual',60,n).percent,p);
  }
  assert.equal(quote('individual',60,3).total,9975);
  assert.equal(quote('siblings',30,3).total,8550);
  assert.equal(quote('siblings',60,4).total,21600);
  assert.equal(quote('siblings',45,3).perVisit,4275);
  assert.equal(quote('siblings',30,3,'time-volume-v6').total,7500);
  assert.equal(quote('individual',60,4,'time-volume-v4').total,14400);
  assert.equal(quote('individual',60,4,'time-volume-v8').total,10800);
  assert.equal(quote('siblings',60,4,'time-volume-v8').total,18000);
});

test('long visits and up to four pupils use the sibling hourly rate', () => {
  const quote=(pupilCount,minutes,visits=1)=>quoteLessons({kind:pupilCount===1?'individual':'siblings',pupilCount,minutes,visits});
  assert.equal(quote(1,90).perVisit,5250);
  assert.equal(quote(1,120).perVisit,7000);
  assert.equal(quote(2,45).duration,90);
  assert.equal(quote(3,40).perVisit,6000);
  assert.equal(quote(4,30,4).total,21600);
  assert.equal(quote(5,30),null);
  assert.equal(quoteLessons({kind:'siblings',pupilCount:3,minutes:30,visits:1,version:'time-volume-v7'}),null);
  assert.equal(quoteLessons({kind:'siblings',minutes:60,visits:4,version:'time-volume-v7'}).total,18000);
});

test('the £30 sibling rate applies now; £25 stays on bookings priced before it', () => {
  assert.equal(quoteLessons({kind:'siblings',minutes:30,visits:1}).total,3000);
  assert.equal(quoteLessons({kind:'siblings',minutes:30,visits:1,version:'time-volume-v9'}).total,2500);
  assert.equal(quoteLessons({kind:'individual',minutes:60,visits:1,version:'time-volume-v9'}).total,3500);
});
