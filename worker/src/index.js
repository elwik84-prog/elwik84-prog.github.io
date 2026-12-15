// Relays a website enquiry to Elwira's Telegram bot. Email is sent separately by the browser through Web3Forms.
// Secrets (wrangler secret put): BOT_TOKEN, CHAT_ID. Variable: ALLOWED_ORIGINS, comma separated.
const MAX = { name: 120, email: 200, topic: 80, message: 4000 };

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
};
