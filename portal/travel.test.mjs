import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createPortal } from './server.mjs';
import { createTravel } from './travel.mjs';
import { calculatorQuote } from './pricing.mjs';

const google = (metres, seen = []) => async (url, options) => {
  seen.push({ url, options });
  return Response.json(url.includes('autocomplete')
    ? { suggestions: [{ placePrediction: { placeId: 'place_12345', text: { text: 'Writtle, Chelmsford' } } }] }
    : { routes: metres == null ? [] : [{ distanceMeters: metres }] });
};

test('distance becomes one-way miles that price at 50p', async () => {
  const travel = createTravel({ key: 'test', request: google(16093.44) });
  const { miles, tooFar } = await travel.distance('place_12345');
  assert.deepEqual({ miles, tooFar }, { miles: 10, tooFar: false });
  assert.equal(calculatorQuote({ plan: 'single', pupils: 1, minutes: 60, miles }).travelTotal, 500);
  assert.equal((await createTravel({ key: 'test', request: google(60000) }).distance('place_12345')).tooFar, true);
  await assert.rejects(createTravel({ key: 'test', request: google(null) }).distance('place_12345'), { status: 404 });
  await assert.rejects(travel.distance('bad id!'), { status: 400 });
  await assert.rejects(createTravel({ key: 'test', request: async () => new Response('', { status: 403 }) }).distance('place_12345'), { status: 502 });
});

test('portal serves suggestions without exposing the key', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'piano-travel-')), origin = 'https://preview.example', seen = [];
  const open = async travel => {
    const portal = await createPortal({ databasePath: path.join(dir, Math.random() + '.sqlite'), origin, travel });
    await new Promise(r => portal.server.listen(0, '127.0.0.1', r));
    return { portal, post: (action, body = {}) => fetch('http://127.0.0.1:' + portal.server.address().port + '/portal/api/' + action,
      { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) };
  };
  const on = await open(createTravel({ key: 'private-key', request: google(8046.72, seen) })), off = await open(createTravel());
  try {
    assert.deepEqual(await (await on.post('travel-ready')).json(), { ready: true });
    const found = await (await on.post('travel-places', { input: 'Writtle' })).text();
    assert.match(found, /Writtle, Chelmsford/); assert.doesNotMatch(found, /private-key/);
    assert.deepEqual(await (await on.post('travel-distance', { id: 'place_12345' })).json(), { miles: 5, tooFar: false });
    const calls = seen.length; assert.deepEqual(await (await on.post('travel-places', { input: 'Wr' })).json(), { places: [] }); assert.equal(seen.length, calls);
    assert.deepEqual(await (await off.post('travel-ready')).json(), { ready: false });
    assert.equal((await off.post('travel-places', { input: 'Writtle' })).status, 503);
  } finally { for (const s of [on, off]) { await new Promise(r => s.portal.server.close(r)); s.portal.close(); } await rm(dir, { recursive: true }); }
});
