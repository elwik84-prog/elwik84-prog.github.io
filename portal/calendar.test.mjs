import test from 'node:test';
import assert from 'node:assert/strict';
import { mountCalendar } from './calendar.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(mode='bundle',taken=[]) {
  const handlers={};
  const container={
    innerHTML:'',
    addEventListener:(name,fn)=>{handlers[name]=fn;},
    removeEventListener:name=>{delete handlers[name];},
    querySelector:()=>null
  };
  const api=async(_action,{from,to})=>{
    const days={};
    for(let d=new Date(from+'T00:00:00Z');d.toISOString().slice(0,10)<=to;d.setUTCDate(d.getUTCDate()+1)) {
      const date=d.toISOString().slice(0,10);
      if(![0,6].includes(d.getUTCDay()) && !taken.includes(date)) days[date]=[9,10,11,12,13,14];
    }
    return {days};
  };
  const calendar=mountCalendar(container,{today:'2030-01-01',kind:'individual',pupilCount:1,minutes:60,mode,api});
  const click=dataset=>handlers.click({target:{closest:()=>({dataset,disabled:false})}});
  const change=target=>handlers.change({target});
  return {calendar,container,click,change};
}

test('one lesson: tapping a time chooses it and another replaces it',async()=>{
  const {calendar,click}=fixture('single');
  await flush();
  assert.equal(calendar.isValid(),false);
  click({date:'2030-01-07'});click({hour:'10'});await flush();
  assert.deepEqual(calendar.getVisits(),[{date:'2030-01-07',hour:10}]);
  assert.equal(calendar.isValid(),true);
  click({hour:'11'});await flush();
  assert.deepEqual(calendar.getVisits(),[{date:'2030-01-07',hour:11}]);
  calendar.destroy();
});

test('several lessons: times toggle, repeat weekly, and taken weeks can be skipped',async()=>{
  const {calendar,container,click,change}=fixture('bundle',['2030-01-14']);
  await flush();click({date:'2030-01-07'});click({hour:'9'});await flush();
  click({hour:'11'});await flush();click({hour:'11'});await flush();
  assert.equal(calendar.getVisits().length,1);
  change({id:'calendar-repeat-count',value:'3'});await flush();
  assert.equal(calendar.getVisits().length,3);
  assert.equal(calendar.isValid(),false);
  assert.match(container.innerHTML,/Taken: Mon,? 14 Jan/);
  click({skip:'1'});
  assert.deepEqual(calendar.getVisits().map(v=>v.date),['2030-01-07','2030-01-21']);
  assert.equal(calendar.isValid(),true);
  click({remove:'0'});await flush();
  assert.equal(calendar.getVisits().length,0);
  calendar.destroy();
});
