import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPortal } from './server.mjs';
import { fakeGoogle, testConfig, testLogin } from './test-google.mjs';

test('private invitations, signing and teaching records', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'piano-portal-test-'));
  const google = fakeGoogle();
  const origin = 'https://preview.example';
  const portal = await createPortal({ databasePath: path.join(dir, 'test.sqlite'), googleConfig: testConfig, googleClient: google, origin });
  await new Promise(resolve => portal.server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + portal.server.address().port;
  const post = (action, body = {}, cookie = '', from = origin) => fetch(base + '/portal/api/' + action, {
    method: 'POST', headers: { Origin: from, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });
  try {
    assert.equal((await post('list')).status, 401);
    assert.equal((await post('login', {key:'old-key'})).status, 401);
    const login = await testLogin(base, google);
    assert.equal(login.location, '/portal/owner');
    assert.match(login.cookies.find(c => c.startsWith('piano_session=')), /HttpOnly.*SameSite=Strict.*Secure/);
    const cookie = login.session;
    const enquiry={name:'Demo Customer',email:'customer@example.invalid',topic:'accompaniment',message:'Demo enquiry'};
    assert.equal((await post('enquiry-request',{...enquiry,email:'invalid'})).status,400);
    assert.equal((await post('enquiry-request',enquiry,'','https://other.example')).status,403);
    assert.equal((await post('enquiry-request',enquiry)).status,201);
    assert.equal((await post('enquiry-list')).status,401);
    const inbox=await (await post('enquiry-list',{},cookie)).json();
    assert.equal(inbox.enquiries[0].message,enquiry.message);
    assert.equal((await post('enquiry-handle',{id:inbox.enquiries[0].id},cookie)).status,200);
    const data = { customer: 'Demo Parent', email: 'parent@example.invalid', guardian: true,
      tutor: 'Demo Tutor', businessAddress: 'Demo address', businessEmail: 'tutor@example.invalid',
      location: 'Demo room', firstDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0,10),
      schedule: 'Four weekly visits', duration: 60, fee: 40, travel: 0, total: 160,
      payment: 'Per visit', cancellation: 'No late fee', supervision: 'Parent present' };
    const created = await post('create', data, cookie);
    assert.equal(created.status, 201);
    const { id, invite } = await created.json();
    assert.equal((await post('read', { token: 'invalid' })).status, 404);
    const read = await (await post('read', { token: invite })).json();
    assert.equal(read.snapshot.customer, 'Demo Parent');
    assert.match(read.hash, /^[a-f0-9]{64}$/);
    assert.equal((await post('sign', { token: invite, signer: 'Demo Parent', accept: true })).status, 400);
    assert.equal((await post('sign', { token: invite, signer: 'Demo Parent', accept: true, authority: true })).status, 200);
    assert.equal((await post('sign', { token: invite, signer: 'Demo Parent', accept: true, authority: true })).status, 409);
    assert.equal((await post('visit', { id, date: '2026-12-30', minutes: 60, progress: 'Demo progress' })).status, 401);
    assert.equal((await post('visit', { id, date: '2026-12-30', minutes: 60, progress: 'Demo progress' }, cookie)).status, 201);
    const list = await (await post('list', {}, cookie)).json();
    assert.equal(list.visits[0].minutes, 60);
    assert.ok(list.agreements[0].signedAt);
    const detail = await (await post('detail', { id }, cookie)).json();
    assert.equal(detail.signer, 'Demo Parent');
    const saved = await (await post('business', {}, cookie)).json();
    assert.deepEqual(saved.business, { tutor: 'Demo Tutor', businessAddress: 'Demo address', businessEmail: 'tutor@example.invalid' });
    assert.equal((await post('business')).status, 401);
    const moved = await fetch(base + '/pl/book/?plan=bundle', { redirect: 'manual' });
    assert.equal(moved.headers.get('location'), '/portal/book?plan=bundle&lang=pl');
    const soon = await (await post('create', { ...data, firstDate: new Date().toISOString().slice(0,10) }, cookie)).json();
    assert.equal((await post('sign', { token: soon.invite, signer: 'Demo Parent', accept: true, authority: true })).status, 400);
    assert.equal((await post('revoke', { id: soon.id }, cookie)).status, 200);
    assert.equal((await post('read', { token: soon.invite })).status, 404);
    await post('logout', {}, cookie);
    assert.equal((await post('list', {}, cookie)).status, 401);
  } finally {
    await new Promise(resolve => portal.server.close(resolve));
    portal.close();
    await rm(dir, { recursive: true, force: true });
  }
});
