import test from 'node:test';
import assert from 'node:assert/strict';
import { mountCalendar } from './calendar.mjs';

const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(mode='bundle') {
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
      if(![0,6].includes(d.getUTCDay())) days[d.toISOString().slice(0,10)]=[9,10,11,12,13,14];
    }
    return {days};
  };
  const calendar=mountCalendar(container,{today:'2030-01-01',kind:'individual',pupilCount:1,minutes:60,mode,api});
  const click=dataset=>handlers.click({target:{closest:()=>({dataset,disabled:false})}});
  const change=target=>handlers.change({target});
  return {calendar,container,click,change};
}

test('choose a time explicitly and show the full lesson range',async()=>{
  const {calendar,container,click}=fixture('single');
  await flush();
  click({date:'2030-01-07'});click({hour:'10'});
  assert.deepEqual(calendar.getVisits(),[]);
  assert.match(container.innerHTML,/Add lesson · 10:00/);
  click({add:'1'});await flush();
  assert.deepEqual(calendar.getVisits(),[{date:'2030-01-07',hour:10}]);
  assert.equal(calendar.isValid(),true);
  assert.match(container.innerHTML,/10:00 – 11:00/);
  assert.match(container.innerHTML,/60 min · UK time/);
  click({edit:'0'});await flush();click({hour:'11'});click({add:'1'});await flush();
  assert.match(container.innerHTML,/11:00 – 12:00/);
  click({remove:'0'});await flush();assert.equal(calendar.isValid(),false);
  calendar.destroy();
});

test('weekly repeats remain individually editable',async()=>{
  const {calendar,container,click,change}=fixture();
  await flush();click({date:'2030-01-07'});click({hour:'9'});
  change({id:'calendar-repeat',checked:true});
  change({id:'calendar-repeat-count',value:'3'});
  click({add:'1'});await flush();
  assert.equal(calendar.getVisits().length,3);
  assert.match(container.innerHTML,/09:00 – 10:00/);
  click({edit:'1'});await flush();click({hour:'10'});click({add:'1'});await flush();
  assert.equal(calendar.getVisits()[1].hour,10);
  calendar.destroy();
});
