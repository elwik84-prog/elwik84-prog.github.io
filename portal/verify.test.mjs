import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPortal } from './server.mjs';
import { fakeGoogle, testConfig, testLogin } from './test-google.mjs';
import { createPayments } from './payments.mjs';

test('a booking needs its emailed link, expires without it, and replies go by email', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'piano-verify-'));
  const google = fakeGoogle(), origin = 'https://preview.example', sent = [];
  let clock = new Date('2030-01-01T08:00:00Z'), broken = false;
  const portal = await createPortal({ databasePath: path.join(dir, 'test.sqlite'), googleConfig: testConfig, googleClient: google, origin,
    bookingClock: () => clock, mailer: { send: async m => { if (broken) throw new Error('down'); sent.push(m); } } });
  await new Promise(r => portal.server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + portal.server.address().port;
  const post = async (action, body = {}, cookie = '') => {
    const r = await fetch(base + '/portal/api/' + action, { method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  const tokenIn = mail => mail.link.split('#token=')[1];
  try {
    const cookie = (await testLogin(base, google)).session;
    const req = { customer: 'Demo Parent', email: 'parent@example.invalid', area: 'Demo town', pupils: ['A'], kind: 'individual',
      language: 'en', visits: [{ date: '2030-01-10', hour: 13 }], consent: true };
    assert.equal((await post('request', { ...req, consent: false })).status, 400);

    broken = true;
    assert.equal((await post('request', req)).status, 503);
    broken = false;

    const made = await post('request', req);
    assert.equal(made.status, 201);
    assert.equal(made.body.link, undefined); // the link only travels by email
    assert.equal(made.body.previewMail, undefined);
    assert.equal(sent.at(-1).to, req.email);
    assert.equal((await post('booking-list', {}, cookie)).body.bookings.length, 0);
    assert.equal((await post('request', req)).status, 409); // held while waiting

    assert.equal((await post('verify', { token: tokenIn(sent.at(-1)) })).body.status, 'requested');
    assert.equal((await post('booking-list', {}, cookie)).body.bookings.length, 1);
    const proposed = await post('propose-booking', { id: made.body.id, visits: [{ date: '2030-01-11', hour: 13 }] }, cookie);
    assert.equal(proposed.body.mailed, req.email);
    assert.match(sent.at(-1).subject, /another lesson time/);
    await post('decline-booking', { id: made.body.id }, cookie);
    assert.match(sent.at(-1).text, /released/);

    const late = await post('request', req);
    assert.equal(late.status, 201);
    const lateToken = tokenIn(sent.at(-1));
    clock = new Date('2030-01-02T09:00:00Z');
    assert.equal((await post('verify', { token: lateToken })).body.status, 'expired');
    assert.equal((await post('request', req)).status, 201); // the time is free again
  } finally {
    await new Promise(r => portal.server.close(r)); portal.close(); await rm(dir, { recursive: true, force: true });
  }
});

test('paying now goes through Stripe and only Stripe’s answer marks it paid', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'piano-pay-'));
  const google = fakeGoogle(), origin = 'https://preview.example', made = [];
  let status = 'unpaid';
  const stripe = async (url, init) => {
    if (init.method === 'POST') { made.push(new URLSearchParams(init.body)); return { ok: true, json: async () => ({ id: 'cs_1', url: 'https://checkout.example/cs_1' }) }; }
    return { ok: true, json: async () => ({ payment_status: status, amount_total: 3600 }) };
  };
  const portal = await createPortal({ databasePath: path.join(dir, 'test.sqlite'), googleConfig: testConfig, googleClient: google, origin,
    bookingClock: () => new Date('2030-01-01T08:00:00Z'), payments: createPayments({ PIANO_STRIPE_KEY: 'test-key' }, stripe) });
  await new Promise(r => portal.server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + portal.server.address().port;
  const post = async (action, body = {}, cookie = '') => {
    const r = await fetch(base + '/portal/api/' + action, { method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  try {
    assert.equal((await post('pay-options')).body.online, true);
    const req = { customer: 'Demo Parent', email: 'parent@example.invalid', area: 'Demo town', pupils: ['A'], kind: 'individual',
      language: 'en', estimatedMiles: 2, visits: [{ date: '2030-01-10', hour: 13 }], consent: true, payment: 'online' };
    const token = (await post('request', req)).body.link;
    assert.equal((await post('pay', { token })).body.url, 'https://checkout.example/cs_1');
    assert.equal(made[0].get('line_items[0][price_data][unit_amount]'), '3600'); // £35 lesson and £1 travel
    assert.equal((await post('request-status', { token })).body.paid, false);
    status = 'paid';
    assert.equal((await post('request-status', { token })).body.paid, true);
    assert.equal((await post('pay', { token })).status, 409);
    const cookie = (await testLogin(base, google)).session;
    assert.equal((await post('booking-list', {}, cookie)).body.bookings[0].paid, true);
    const cash = (await post('request', { ...req, payment: 'person', visits: [{ date: '2030-01-11', hour: 13 }] })).body.link;
    assert.equal((await post('pay', { token: cash })).status, 409);
  } finally {
    await new Promise(r => portal.server.close(r)); portal.close(); await rm(dir, { recursive: true, force: true });
  }
});

test('cancelling is free with 24 hours’ notice, and the card fee stays with Stripe', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'piano-cancel-'));
  const google = fakeGoogle(), origin = 'https://preview.example', sent = [];
  let clock = new Date('2030-01-01T08:00:00Z');
  const payments = { create: async () => ({ id: 'cs_1', url: 'https://checkout.example' }), paid: async () => true, fee: async () => 73 };
  const portal = await createPortal({ databasePath: path.join(dir, 'test.sqlite'), googleConfig: testConfig, googleClient: google, origin,
    bookingClock: () => clock, payments, ownerEmail: 'owner@example.invalid', mailer: { send: async m => sent.push(m) } });
  await new Promise(r => portal.server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + portal.server.address().port;
  const post = async (action, body = {}, cookie = '') => {
    const r = await fetch(base + '/portal/api/' + action, { method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  const book = async visits => {
    await post('request', { customer: 'Demo Parent', email: 'parent@example.invalid', area: 'Demo town', pupils: ['A'], kind: 'individual',
      language: 'en', visits, consent: true, payment: 'online' });
    const token = sent.at(-1).link.split('#token=')[1];
    await post('verify', { token });
    return token;
  };
  try {
    const early = await book([{ date: '2030-01-10', hour: 13 }]);
    await post('pay', { token: early });
    const before = (await post('request-status', { token: early })).body;
    assert.deepEqual([before.cancel.refund, before.cancel.fee, before.cancel.late], [3427, 73, 0]);
    assert.equal((await post('cancel-request', { token: early })).body.refund, 3427);
    assert.equal(sent.at(-1).to, 'owner@example.invalid');
    assert.equal((await post('cancel-request', { token: early })).status, 409);

    // One lesson tomorrow inside 24 hours, one the week after: only the later one is free.
    const late = await book([{ date: '2030-01-10', hour: 13 }, { date: '2030-01-17', hour: 13 }]);
    clock = new Date('2030-01-09T14:00:00Z');
    const done = (await post('cancel-request', { token: late })).body;
    assert.deepEqual([done.refund, done.charge], [0, 3500]);
    const cookie = (await testLogin(base, google)).session;
    const row = (await post('booking-list', {}, cookie)).body.bookings.find(b => b.late_charge);
    assert.equal(row.cancelled_by, 'customer');

    // Four lessons earn 10% off; stopping after one reprices that one at the full £35.
    const block = await book([14, 21, 28].map(d => ({ date: '2030-01-' + d, hour: 15 })).concat({ date: '2030-02-04', hour: 15 }));
    await post('pay', { token: block });
    clock = new Date('2030-01-15T08:00:00Z');
    assert.equal((await post('cancel-request', { token: block })).body.refund, 12600 - 3500 - 73);
  } finally {
    await new Promise(r => portal.server.close(r)); portal.close(); await rm(dir, { recursive: true, force: true });
  }
});

test('a customer moves a lesson once, and not at short notice', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'piano-move-'));
  const google = fakeGoogle(), origin = 'https://preview.example', sent = [];
  let clock = new Date('2030-01-01T08:00:00Z');
  const portal = await createPortal({ databasePath: path.join(dir, 'test.sqlite'), googleConfig: testConfig, googleClient: google, origin,
    bookingClock: () => clock, mailer: { send: async m => sent.push(m) } });
  await new Promise(r => portal.server.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + portal.server.address().port;
  const post = async (action, body = {}, cookie = '') => {
    const r = await fetch(base + '/portal/api/' + action, { method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  };
  const first = { date: '2030-01-10', hour: 13 }, second = { date: '2030-01-17', hour: 13 }, later = { date: '2030-01-11', hour: 15 };
  const req = { customer: 'Demo Parent', email: 'parent@example.invalid', area: 'Demo town', pupils: ['A'], kind: 'individual',
    language: 'en', visits: [first, second], consent: true };
  try {
    await post('request', req);
    const token = sent.at(-1).link.split('#token=')[1];
    await post('verify', { token });
    assert.equal((await post('move-visit', { token, from: first, to: second })).status, 400); // its own other lesson
    assert.equal((await post('move-visit', { token, from: first, to: later })).status, 200);
    assert.match(sent.at(-1).text, /moved from 2030-01-10 13:00 to 2030-01-11 15:00/);
    const now = (await post('request-status', { token })).body;
    assert.deepEqual(now.visits, [later, second]);
    assert.deepEqual(now.movable, [false, true]); // once each
    assert.equal((await post('request', { ...req, visits: [first] })).status, 201); // the old time is free again
    clock = new Date('2030-01-16T14:00:00Z');
    assert.equal((await post('move-visit', { token, from: second, to: { date: '2030-01-22', hour: 13 } })).status, 409);
  } finally {
    await new Promise(r => portal.server.close(r)); portal.close(); await rm(dir, { recursive: true, force: true });
  }
});
