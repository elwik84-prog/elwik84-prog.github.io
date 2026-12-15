import worker, { buildMessage } from './src/index.js';
import assert from 'node:assert/strict';
const env = { ALLOWED_ORIGINS: 'https://elwik84-prog.github.io', BOT_TOKEN: 'T', CHAT_ID: '42' };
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
console.log('worker tests passed');
