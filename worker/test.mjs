import { templateSpec, renderTemplate } from './src/telegram-templates.js';
import worker, { buildMessage, buildVisit, classifyReferrer, formatLocation } from './src/index.js';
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

// Visit alerts
globalThis.fetch = async (url, init) => { sent.push({ url, body: JSON.parse(init.body) }); return new Response('{}', { status: 200 }); };
const before = sent.length;
const visit = (path, ua = 'Mozilla/5.0', origin = 'https://elwira-kitala.co.uk', extras = {}) => {
  const request = new Request('https://w.example/', { method: 'POST', headers: { Origin: origin, 'User-Agent': ua, 'Content-Type': 'application/json' }, body: JSON.stringify({ visit: true, path, ...extras.body }) });
  if (extras.cf) Object.defineProperty(request, 'cf', { value: extras.cf });
  return worker.fetch(request, env);
};
r = await visit('/about/<x>', 'Mozilla/5.0', 'https://elwira-kitala.co.uk', {
  body: { device: 'Computer', referrerOrigin: 'https://www.google.co.uk' }, cf: { country: 'GB', region: 'England', ip: '203.0.113.7' },
}); assert.equal(r.status, 200); assert.equal(sent.length, before + 1);
const alertText = sent.at(-1).body.text;
assert.ok(alertText.includes('Page: /about/x'));
assert.ok(alertText.includes('Device: Computer'));
assert.ok(alertText.includes('Source: Google'));
assert.ok(alertText.includes('Location: England, United Kingdom'));
assert.ok(!alertText.includes('203.0.113.7') && !alertText.includes('google.co.uk') && !alertText.includes('?'), 'alert omits IP and full referrer URL');
assert.equal(classifyReferrer(''), 'Direct or not shared');
assert.equal(classifyReferrer('https://elwira-kitala.co.uk/lesson?secret=x'), 'Direct or not shared');
assert.equal(classifyReferrer('https://www.facebook.com/some/path'), 'Facebook');
assert.equal(classifyReferrer('https://notgoogle.example'), 'Website: notgoogle.example');
assert.equal(classifyReferrer('invalid'), 'Direct or not shared');
assert.equal(formatLocation({}), 'Unknown');
assert.equal(formatLocation({ country: 'GB' }), 'United Kingdom');
assert.equal(formatLocation({ country: 'GB', region: '<script>' }), 'script, United Kingdom');
await visit('/', 'Googlebot/2.1'); await visit('/', 'facebookexternalhit/1.1');
r = await visit('/', 'Mozilla/5.0', 'https://evil.example'); assert.equal(r.status, 403);
assert.equal(sent.length, before + 1, 'bots and other sites send nothing');
for (let i = 0; i < 30; i++) await visit('/');
assert.equal(sent.length, before + 20, 'capped at 20 an hour');
assert.equal(buildVisit('/', 'Phone', new Date('2026-12-16T23:00:00Z')).silent, true);
assert.equal(buildVisit('/', 'Phone', new Date('2026-12-16T12:00:00Z')).silent, false);
assert.ok(buildVisit('/', 'Phone', new Date('2027-07-01T12:00:00Z')).text.includes('13:00'), 'UK summer time');
assert.ok(buildVisit('/', 'Phone').text.includes('Device: Phone'));
assert.ok(buildVisit('/', 'Phone').text.startsWith('🔔 <b>ALERT</b> · website visit'));
assert.ok(buildMessage(good).startsWith('🔔 <b>ALERT</b> · new enquiry') && buildMessage(good).includes('<blockquote expandable>Hi &amp; hello</blockquote>'));
assert.ok(buildVisit('/', 'Computer', new Date('2026-12-16T12:00:00Z'), 'Direct or not shared', 'Unknown', true).text.includes('Returning visit · same browser'));
assert.ok(buildVisit('/', 'Computer').text.includes('First seen on this browser'));
assert.ok(buildVisit('/', '<b>x').text.includes('Device: not known'), 'only the three known devices are shown');
console.log('worker tests passed');

const postCard = renderTemplate(templateSpec('post', {
  title: 'Piano <advert>', group: 'Chelmsford', status: 'Awaiting approval', url: 'https://example.com/post',
}));
assert.ok(postCard.includes('⏳ Status: Awaiting approval'));
assert.ok(postCard.includes('Piano &lt;advert&gt;'));
assert.ok(postCard.includes('href="https://example.com/post"'));
assert.throws(() => templateSpec('missing'));
assert.ok(renderTemplate(templateSpec('message', { detail: '<'.repeat(5000) })).length <= 4000);
