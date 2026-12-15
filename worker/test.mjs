import worker, { buildMessage, buildDigest } from './src/index.js';
import assert from 'node:assert/strict';
const env = { ALLOWED_ORIGINS: 'https://elwik84-prog.github.io,https://elwira-kitala.co.uk', BOT_TOKEN: 'T', CHAT_ID: '42' };
const sent = [];
globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }); };
const post = (body, origin = 'https://elwik84-prog.github.io') =>
  worker.fetch(new Request('https://w.example/', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), env);
const good = { name: 'Ann <b>', email: 'ann@example.com', topic: 'Piano lessons', message: 'Hi & hello' };

let r = await post(good);
assert.equal(r.status, 200); assert.equal(sent.length, 1);
assert.equal(sent[0].url, 'https://api.telegram.org/botT/sendMessage'); assert.equal(sent[0].body.chat_id, '42');
assert.ok(sent[0].body.text.includes('Ann &lt;b&gt;') && sent[0].body.text.includes('Hi &amp; hello'));
assert.equal(r.headers.get('Access-Control-Allow-Origin'), 'https://elwik84-prog.github.io');

r = await post(good, 'https://evil.example'); assert.equal(r.status, 403); assert.equal(sent.length, 1);
r = await post({ ...good, botcheck: 'on' }); assert.equal(r.status, 200); assert.equal(sent.length, 1);
r = await post({ ...good, email: 'nope' }); assert.equal(r.status, 400);
r = await post({ ...good, message: '' }); assert.equal(r.status, 400);
r = await post({ ...good, message: 'x'.repeat(9000) }); assert.equal(r.status, 200); assert.ok(sent.at(-1).body.text.length < 4600);
r = await worker.fetch(new Request('https://w.example/', { method: 'OPTIONS', headers: { Origin: 'https://elwik84-prog.github.io' } }), env); assert.equal(r.status, 204);
r = await worker.fetch(new Request('https://w.example/', { method: 'GET', headers: { Origin: 'https://elwik84-prog.github.io' } }), env); assert.equal(r.status, 405);
globalThis.fetch = async () => new Response('{}', { status: 400 });
r = await post(good); assert.equal(r.status, 502);

// Visit counting and the daily digest
const store = new Map();
env.VISITS = { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } };
globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }); };
const before = sent.length;
const visit = (path, ua = 'Mozilla/5.0', origin = 'https://elwira-kitala.co.uk') => worker.fetch(new Request('https://w.example/', { method: 'POST', headers: { Origin: origin, 'User-Agent': ua, 'Content-Type': 'application/json' }, body: JSON.stringify({ visit: true, path }) }), env);
r = await visit('/'); assert.equal(r.status, 200);
await visit('/'); await visit('/about'); await visit('/', 'Googlebot/2.1'); await visit('/', 'facebookexternalhit/1.1');
r = await visit('/', 'Mozilla/5.0', 'https://evil.example'); assert.equal(r.status, 403);
assert.equal(sent.length, before, 'a visit never messages straight away');
const day = JSON.parse([...store.values()][0]); assert.equal(day.total, 3); assert.deepEqual(day.pages, { '/': 2, '/about': 1 });
await worker.scheduled({}, env);
assert.equal(sent.length, before + 1); assert.ok(sent.at(-1).body.text.includes('visits today: 3'));
assert.ok(!/ip|agent/i.test(JSON.stringify(day)));
store.clear(); await worker.scheduled({}, env); assert.equal(sent.length, before + 1, 'no visits, no message');
assert.ok(buildDigest({ total: 1, pages: { '/<x>': 1 } }).includes('&lt;x&gt;'));
delete env.VISITS; r = await visit('/'); assert.equal(r.status, 200);
console.log('worker tests passed');
