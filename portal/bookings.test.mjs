import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPortal } from './server.mjs';
import { fakeGoogle, testConfig, testLogin } from './test-google.mjs';

test('booking series, sibling signing, conflicts and per-pupil teaching records persist', async () => {
  const dir=await mkdtemp(path.join(tmpdir(),'piano-bookings-'));
  const google=fakeGoogle(), origin='https://preview.example';
  let clock=new Date('2030-01-01T08:00:00Z');
  const options={databasePath:path.join(dir,'test.sqlite'),googleConfig:testConfig,googleClient:google,origin,bookingClock:()=>clock};
  let portal=await createPortal(options);
  const listen=async()=>{await new Promise(r=>portal.server.listen(0,'127.0.0.1',r));};
  const stop=async()=>{await new Promise(r=>portal.server.close(r));portal.close();};
  await listen();
  const post=async(action,body={},cookie='')=>{
    const r=await fetch('http://127.0.0.1:'+portal.server.address().port+'/portal/api/'+action,{
      method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)
    });
    return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};
  };
  const base=()=> 'http://127.0.0.1:'+portal.server.address().port;
  try {
    const login=await testLogin(base(),google); const cookie=login.session;
    assert.equal((await post('booking-list')).status,401);
    const req={customer:'Demo Parent',email:'parent@example.invalid',area:'Demo town',pupils:['A'],kind:'individual',
      language:'en',start:'2030-01-07',weeks:4,slots:[{day:0,hour:10}],consent:true};
    assert.equal((await post('request',{...req,start:'2030-01-08'})).status,400);
    assert.equal((await post('request',{...req,slots:[{day:0,hour:10},{day:0,hour:10}]})).status,400);
    assert.equal((await post('request',{...req,minutes:15})).status,400);
    const a=await post('request',req);
    assert.equal((await post('request',req)).status,409); // the first booking holds its times
    const b=await post('request',{...req,customer:'Demo Guardian',pupils:['B','C'],pupilAges:[8,11],kind:'siblings',
      language:'pl',slots:[{day:1,hour:11}]});
    assert.equal((await post('request',{...req,pupilAges:[18]})).status,400);
    assert.equal((await post('request',{...req,pupilAges:[-1]})).status,400);
    assert.equal(a.body.lessonTotal,126); assert.equal(b.body.lessonTotal,108);
    const long=await post('request',{...req,kind:'siblings',pupils:['D','E','F'],minutes:40,
      slots:[{day:2,hour:10}],weeks:1});
    assert.equal(long.status,201); assert.equal(long.body.lessonTotal,60);
    assert.equal((await post('request',{...req,kind:'siblings',pupils:['D','E','F','G','H'],minutes:30})).status,400);
    const longSlots=await post('availability',{start:req.start,weeks:1,kind:'siblings',pupilCount:3,minutes:40});
    assert.ok(!longSlots.body.available.some(s=>s.hour<10 || s.hour>17));
    const series=await post('request',{...req,weeks:16,visitCount:16,slots:[{day:4,hour:14}]});
    assert.equal(series.status,201); assert.equal(series.body.visits,16); assert.equal(series.body.lessonTotal,420);
    assert.equal((await post('availability',{start:req.start,weeks:48,kind:'individual',minutes:60})).status,200);
    assert.equal((await post('availability',{start:req.start,weeks:49})).status,400);
    const details={guardian:true,tutor:'Demo Tutor',businessAddress:'Demo address',businessEmail:'tutor@example.invalid',
      location:'Demo room',miles:2,payment:'Per visit',cancellation:'Contact tutor',supervision:'Parent present'};
    const dates=[{date:'2030-01-10',hour:13},{date:'2030-01-18',hour:10.5},{date:'2030-02-04',hour:14}];
    const calendar=await post('request',{...req,visits:dates});
    assert.equal(calendar.status,201); assert.equal(calendar.body.visits,3); assert.equal(calendar.body.lessonTotal,99.75);
    assert.equal((await post('request',{...req,visits:[{date:'2030-01-12',hour:10}]})).status,400);
    assert.equal((await post('request',{...req,visits:[{date:'2030-01-10',hour:13},{date:'2030-01-10',hour:13.5}]})).status,400);
    assert.equal((await post('request',{...req,visits:[]})).status,400);
    assert.equal((await post('request',{...req,visits:[{date:'2031-01-07',hour:10}]})).status,400);
    const one=await post('request',{...req,visits:[{date:'2030-01-11',hour:15}]});
    assert.equal(one.status,201); assert.equal(one.body.lessonTotal,35);
    const confirmedCalendar=await post('confirm-booking',{...details,id:calendar.body.id},cookie);
    assert.equal(confirmedCalendar.status,200); assert.equal(confirmedCalendar.body.total,102.75);
    const calendarRead=await post('read',{token:confirmedCalendar.body.invite});
    assert.deepEqual(calendarRead.body.snapshot.dates,dates);
    const month=await post('availability',{from:'2030-01-01',to:'2030-01-31',kind:'individual',minutes:60});
    assert.equal(month.status,200); assert.ok(month.body.days['2030-01-10'].every(h=>h>=10 && h<=18));
    assert.ok(month.body.days['2030-01-10'].includes(18));
    assert.equal((await post('request',{...req,visits:[{date:'2030-01-10',hour:9.75}]})).status,400);
    assert.equal((await post('request',{...req,visits:[{date:'2030-01-10',hour:18.25}]})).status,400); assert.ok(!month.body.days['2030-01-10'].includes(13));
    assert.ok(!month.body.days['2030-01-18'].includes(10.5)); assert.ok(!month.body.days['2030-01-12']);
    assert.equal((await post('availability',{from:'2030-01-01',to:'2030-03-01'})).status,400);
    assert.equal((await post('request',{...req,visits:[dates[0]]})).status,409);
    const calendarList=await post('booking-list',{},cookie);
    assert.deepEqual(calendarList.body.bookings.find(v=>v.id===calendar.body.id).visits,dates);
    assert.equal((await post('confirm-booking',{...details,id:a.body.id})).status,401);
    const confirmed=await post('confirm-booking',{...details,id:a.body.id},cookie);
    assert.equal(confirmed.body.total,130);
    const available=await post('availability',{start:'2030-01-07',weeks:4});
    assert.ok(!available.body.available.some(s=>s.day===0&&s.hour===10));
    const replacement=await post('replace-invite',{id:a.body.id},cookie);
    assert.equal((await post('read',{token:confirmed.body.invite})).status,404);
    const sign=async invite=>post('sign',{token:invite,signer:'Demo Parent',accept:true,authority:true,earlyStart:true});
    assert.equal((await sign(replacement.body.invite)).status,200);
    assert.equal((await sign(replacement.body.invite)).status,409);
    assert.equal((await post('replace-invite',{id:a.body.id},cookie)).status,409);
    const sibling=await post('confirm-booking',{...details,id:b.body.id,miles:0},cookie);
    assert.equal(sibling.body.total,108);
    const read=await post('read',{token:sibling.body.invite});
    assert.equal(read.body.snapshot.language,'pl'); assert.equal(read.body.snapshot.pupils.length,2);
    assert.equal((await post('sign',{token:sibling.body.invite,signer:'Demo Guardian',accept:true,authority:true,earlyStart:true})).status,200);
    clock=new Date('2030-01-09T16:00:00Z');
    const visit={id:b.body.id,date:'2030-01-08',hour:11,pupils:[{minutes:30,progress:'Scales'},{minutes:30,progress:'Rhythm'}]};
    assert.equal((await post('record-visit',{...visit,pupils:[{minutes:60,progress:'A'},{minutes:30,progress:'B'}]},cookie)).status,400);
    assert.equal((await post('record-visit',visit,cookie)).status,200);
    assert.equal((await post('record-visit',visit,cookie)).status,409);
    const list=await post('booking-list',{},cookie);
    assert.equal(list.body.visits[0].minutes,60);
    assert.equal(list.body.visits[0].pupils.length,2);
    assert.equal((await post('cancel-booking',{id:a.body.id},cookie)).status,200);

    // Suggesting another time moves the hold, and the customer answers from their private link.
    const at=d=>({...req,visits:[{date:d,hour:12}]}), free=async d=>(await post('availability',{from:d,to:d,kind:'individual',minutes:60})).body.days[d].includes(12);
    const h=await post('request',at('2030-03-04'));
    assert.equal(h.status,201); assert.equal(await free('2030-03-04'),false);
    assert.equal((await post('propose-booking',{id:h.body.id,visits:[{date:'2030-03-05',hour:12}]})).status,401);
    assert.equal((await post('propose-booking',{id:h.body.id,visits:[{date:'2030-03-05',hour:12},{date:'2030-03-12',hour:12}]},cookie)).status,400);
    const p=await post('propose-booking',{id:h.body.id,note:'Tuesday?',visits:[{date:'2030-03-05',hour:12}]},cookie);
    assert.equal(p.body.link,h.body.link);
    assert.equal(await free('2030-03-04'),true); assert.equal(await free('2030-03-05'),false);
    assert.equal((await post('confirm-booking',{...details,id:h.body.id},cookie)).status,409);
    const seen=await post('request-status',{token:h.body.link});
    assert.deepEqual([seen.body.status,seen.body.note,seen.body.proposed[0].date,seen.body.customer,seen.body.email],['proposed','Tuesday?','2030-03-05',undefined,undefined]);
    assert.equal((await post('request-status',{token:'0'.repeat(48)})).status,404);
    assert.equal((await post('answer-proposal',{token:h.body.link,accept:true})).body.status,'requested');
    assert.equal((await post('answer-proposal',{token:h.body.link,accept:false})).status,409);
    assert.equal((await post('confirm-booking',{...details,id:h.body.id},cookie)).status,200);
    const no=await post('request',at('2030-03-11'));
    await post('propose-booking',{id:no.body.id,visits:[{date:'2030-03-12',hour:12}]},cookie);
    assert.equal((await post('answer-proposal',{token:no.body.link,accept:false})).body.status,'declined');
    assert.equal(await free('2030-03-12'),true);
    const out=await post('request',at('2030-03-18'));
    assert.equal((await post('decline-booking',{id:out.body.id},cookie)).status,200);
    assert.equal(await free('2030-03-18'),true);
    await stop(); portal=await createPortal(options); await listen();
    const again=await testLogin(base(),google);
    const persisted=await post('booking-list',{},again.session);
    assert.deepEqual(persisted.body.bookings.find(x=>x.id===b.body.id).pupilAges,[8,11]);
    assert.equal(persisted.body.visits[0].minutes,60);
    assert.equal(persisted.body.bookings.find(x=>x.id===a.body.id).status,'cancelled');
    assert.ok(persisted.body.bookings.find(x=>x.id===a.body.id).signed_at);
  } finally {await stop(); await rm(dir,{recursive:true,force:true});}
});
