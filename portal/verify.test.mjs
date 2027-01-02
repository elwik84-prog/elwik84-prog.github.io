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
