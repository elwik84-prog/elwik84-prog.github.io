// Relays a website enquiry to Elwira's Telegram bot. Email is sent separately by the browser through Web3Forms.
// Secrets (wrangler secret put): BOT_TOKEN, CHAT_ID. Variable: ALLOWED_ORIGINS, comma separated.
const MAX = { name: 120, email: 200, topic: 80, message: 4000 };

// Visit counting: the page sends {visit: true, path}. Only a per-day total and per-page counts are kept (Workers KV,
// expires after 3 days): no IP address, user agent, cookie or other visitor data. A daily cron sends Elwira the digest.
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|headless/i;
const dayKey = (d = new Date()) => `visits:${d.toISOString().slice(0, 10)}`;

export const buildDigest = ({ total, pages }) => {
  const top = Object.entries(pages || {}).sort((a, b) => b[1] - a[1]).slice(0, 6)
    .map(([path, n]) => `${esc(path)}: ${n}`).join('\n');
  return `👀 <b>Website visits today: ${total}</b>${top ? `\n\n${top}` : ''}\n\nCounted anonymously: no names or contact details are kept.`;
};

async function countVisit(env, request, data) {
  if (!env.VISITS || BOT_UA.test(request.headers.get('User-Agent') || '')) return;
  const path = String(data.path || '/').slice(0, 60).replace(/[^\w/.\-]/g, '') || '/';
  const key = dayKey();
  const day = JSON.parse((await env.VISITS.get(key)) || '{"total":0,"pages":{}}');
  day.total += 1;
  if (day.pages[path] !== undefined || Object.keys(day.pages).length < 20) day.pages[path] = (day.pages[path] || 0) + 1;
  await env.VISITS.put(key, JSON.stringify(day), { expirationTtl: 3 * 86400 });
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

export const buildMessage = ({ name, email, topic, message }) =>
  `📩 <b>New enquiry from your website</b>\n\n<b>${esc(name)}</b>\n${esc(email)}\nInterested in: ${esc(topic || 'not said')}\n\n${esc(message)}\n\nReply to this person by email, they are waiting to hear from you.`;

const cors = (origin) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
});
const json = (body, status, origin) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...(origin ? cors(origin) : {}) } });

export default {
  async fetch(request, env) {
    const allowed = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
    const origin = request.headers.get('Origin') || '';
    const ok = allowed.includes(origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: ok ? 204 : 403, headers: ok ? cors(origin) : {} });
    if (request.method !== 'POST') return json({ success: false }, 405, ok ? origin : '');
    if (!ok) return json({ success: false }, 403, '');

    let data;
    try { data = await request.json(); } catch { return json({ success: false, error: 'bad json' }, 400, origin); }
    if (data.visit === true) { await countVisit(env, request, data); return json({ success: true }, 200, origin); }
    if (data.botcheck) return json({ success: true }, 200, origin); // a bot filled the hidden field: say yes, send nothing
    const enquiry = {
      name: clip(data.name, MAX.name), email: clip(data.email, MAX.email),
      topic: clip(data.topic, MAX.topic), message: clip(data.message, MAX.message),
    };
    if (!enquiry.name || !enquiry.message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(enquiry.email)) {
      return json({ success: false, error: 'missing fields' }, 400, origin);
    }
    if (!env.BOT_TOKEN || !env.CHAT_ID) return json({ success: false, error: 'not configured' }, 500, origin);

    const res = await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.CHAT_ID, text: buildMessage(enquiry), parse_mode: 'HTML', disable_web_page_preview: true }),
    });
    return res.ok ? json({ success: true }, 200, origin) : json({ success: false, error: 'telegram' }, 502, origin);
  },
  // Daily digest (cron in wrangler.toml). Sends nothing on a day with no visits.
  async scheduled(_event, env) {
    if (!env.VISITS || !env.BOT_TOKEN || !env.CHAT_ID) return;
    const day = JSON.parse((await env.VISITS.get(dayKey())) || 'null');
    if (!day || !day.total) return;
    await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: env.CHAT_ID, text: buildDigest(day), parse_mode: 'HTML', disable_web_page_preview: true }),
    });
  },
};
