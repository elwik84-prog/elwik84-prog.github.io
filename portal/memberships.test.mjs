import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPortal } from './server.mjs';
import { fakeGoogle, testConfig, testLogin } from './test-google.mjs';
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

test('manual membership activation, credit redemption, cancellation and renewal', async () => {
  const dir=await mkdtemp(path.join(tmpdir(),'piano-member-'));
  const google=fakeGoogle(), origin='https://preview.example';
  let clock=new Date('2030-01-01T08:00:00Z');
  const portal=await createPortal({databasePath:path.join(dir,'test.sqlite'),googleConfig:testConfig,
    googleClient:google,origin,bookingClock:()=>clock});
  await new Promise(r=>portal.server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+portal.server.address().port;
  const post=async(action,body={},cookie='')=>{
    const r=await fetch(base+'/portal/api/'+action,{method:'POST',headers:{Origin:origin,
      'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(body)});
    return {status:r.status,body:await r.json()};
  };
  try {
    const {session}=await testLogin(base,google);
    const children={customer:'Demo Guardian',email:'guardian@example.invalid',area:'Demo town',
      kind:'siblings',minutes:30,learnerType:'guardian',pupils:['Demo A','Demo B'],pupilAges:[8,11],consent:true};
    assert.equal((await post('membership-request',{...children,pupilAges:[8,18]})).status,400);
    const childMember=await post('membership-request',children);
    assert.equal(childMember.status,201);
    await post('membership-activate',{id:childMember.body.id,paid:true},session);
    const childToken=(await post('membership-link',{id:childMember.body.id},session)).body.token;
    assert.deepEqual((await post('membership-read',{token:childToken})).body.pupilAges,[8,11]);
    assert.equal((await post('request',{...children,pupilAges:[8,12],membershipToken:childToken,
      visits:[{date:'2030-01-08',hour:15}]})).status,400);
    assert.equal((await post('request',{...children,membershipToken:childToken,
      visits:[{date:'2030-01-08',hour:15}]})).status,201);
    const person={customer:'Demo Adult',email:'adult@example.invalid',area:'Demo town',
      kind:'individual',minutes:60,learnerType:'adult',consent:true};
    const request=await post('membership-request',person);
    assert.equal(request.status,201); assert.equal(request.body.price,126);
    const id=request.body.id;
    assert.equal((await post('membership-activate',{id,paid:true})).status,401);
    assert.equal((await post('membership-activate',{id},session)).status,400);
    assert.equal((await post('membership-activate',{id,paid:true},session)).status,200);
    assert.equal((await post('membership-activate',{id,paid:true},session)).status,409);
    const token=(await post('membership-link',{id},session)).body.token;
    const read=()=>post('membership-read',{token});
    assert.equal((await read()).body.periods[0].remaining,4);
    assert.equal((await read()).body.periods[0].ends,'2030-02-01');
    const book=day=>post('request',{...person,start:'2030-01-07',weeks:1,visitCount:1,
      slots:[{day,hour:10}],membershipToken:token});
    const details={tutor:'Demo Tutor',businessAddress:'Demo address',businessEmail:'tutor@example.invalid',
      location:'Demo room',miles:2,payment:'Prepaid',cancellation:'Contact tutor',supervision:'Adult learner'};
    const ids=[];
    for(let day=0;day<4;day++) {
      const req=await book(day); assert.equal(req.status,201); ids.push(req.body.id);
      const confirmed=await post('confirm-booking',{...details,id:req.body.id},session);
      assert.equal(confirmed.status,200); assert.equal(confirmed.body.total,1);
      const snap=(await post('read',{token:confirmed.body.invite})).body.snapshot;
      assert.equal(snap.prepaid.amount,31.5); assert.equal(snap.guardian,false);
    }
    assert.equal((await read()).body.periods[0].remaining,0);
    assert.equal((await book(4)).status,409);
    assert.equal((await post('cancel-booking',{id:ids[0]},session)).status,200);
    assert.equal((await read()).body.periods[0].remaining,1);
    assert.equal((await post('cancel-booking',{id:ids[0]},session)).status,409);
    clock=new Date('2030-02-01T08:00:00Z');
    assert.equal((await post('membership-renew',{id,paid:true},session)).status,200);
    const periods=(await read()).body.periods;
    assert.equal(periods.length,2); assert.equal(periods[1].remaining,4);
    const rotated=(await post('membership-link',{id},session)).body.token;
    assert.notEqual(rotated,token); assert.equal((await read()).status,404);
  } finally {
    await new Promise(r=>portal.server.close(r)); portal.close(); await rm(dir,{recursive:true,force:true});
  }
});

test('the £30 sibling rate applies now; £25 stays on bookings priced before it', () => {
  assert.equal(quoteLessons({kind:'siblings',minutes:30,visits:1}).total,3000);
  assert.equal(quoteLessons({kind:'siblings',minutes:30,visits:1,version:'time-volume-v9'}).total,2500);
  assert.equal(quoteLessons({kind:'individual',minutes:60,visits:1,version:'time-volume-v9'}).total,3500);
});
