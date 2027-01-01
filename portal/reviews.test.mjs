import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { initReviews } from './reviews.mjs';
import { createReviewerAuth } from './reviewer-auth.mjs';

test('only paid, completed signed bookings can receive one review invitation',()=>{
  const db=new DatabaseSync(':memory:');
  db.exec(`CREATE TABLE booking_requests(id TEXT PRIMARY KEY,customer TEXT,status TEXT,agreement_id TEXT);
    CREATE TABLE agreements(id TEXT PRIMARY KEY,signed_at TEXT,revoked_at TEXT);
    CREATE TABLE teaching_visits(booking_id TEXT);
    INSERT INTO booking_requests VALUES ('b','Customer','confirmed','a');
    INSERT INTO agreements VALUES ('a','signed',NULL);`);
  const reviews=initReviews(db), owner={email:'owner@example.invalid'};
  const invite=body=>reviews.ownerAction('review-invite',body,owner);
  assert.throws(()=>invite({id:'b',paid:true}));
  db.exec("INSERT INTO teaching_visits VALUES ('b')");
  assert.throws(()=>invite({id:'b',paid:false}));
  const {invite:raw}=invite({id:'b',paid:true});
  const payload={invite:raw,name:'Customer',rating:4,comment:'Helpful lessons',consent:true};
  assert.throws(()=>reviews.publicAction('review-submit',payload,null));
  assert.deepEqual(reviews.publicAction('reviews-public',{},null),{reviews:[]});
  assert.deepEqual(reviews.publicAction('review-submit',payload,{provider:'google',subject:'sub'}),{ok:true});
  assert.throws(()=>reviews.publicAction('review-submit',payload,{provider:'google',subject:'sub'}));
  assert.throws(()=>invite({id:'b',paid:true}));
  assert.deepEqual(reviews.publicAction('reviews-public',{},null),{reviews:[]});
  reviews.ownerAction('review-moderate',{id:'b',status:'published'},owner);
  assert.equal(reviews.publicAction('reviews-public',{},null).reviews[0].rating,4);
  db.close();
});

test('review sign-in enables configured providers only and rejects mismatched state',async()=>{
  const auth=createReviewerAuth({origin:'https://example.invalid',googleConfig:{clientId:'g',clientSecret:'s'},
    providers:{microsoft:{clientId:'m',clientSecret:'s'},facebook:{clientId:'f',clientSecret:'s',graphVersion:'v23.0'}}});
  assert.deepEqual(auth.enabledProviders(),['google','microsoft','facebook']);
  const call=async(route,url,cookie='')=>{
    const result={};
    const res={writeHead(status,headers){result.status=status;result.headers=headers;},end(){}};
    assert.equal(await auth.handle({method:'GET',url,headers:{cookie}},res,route),true);
    return result;
  };
  const start=await call('/auth/reviewer/microsoft','/auth/reviewer/microsoft');
  const location=new URL(start.headers.Location);
  assert.equal(location.searchParams.get('code_challenge_method'),'S256');
  const cookie=start.headers['Set-Cookie'][0].split(';')[0];
  const rejected=await call('/auth/reviewer/microsoft/callback','/auth/reviewer/microsoft/callback?state=wrong&code=x',cookie);
  assert.equal(rejected.headers.Location,'/portal/review?auth=failed');
});
