import { templateSpec, renderTemplate } from './telegram-templates.js';
// Relays a website enquiry to Elwira's Telegram bot. Email is sent separately by the browser through Web3Forms.
// Secrets (wrangler secret put): BOT_TOKEN, CHAT_ID. Variable: ALLOWED_ORIGINS, comma separated.
const MAX = { name: 120, email: 200, topic: 80, message: 4000 };

// Visit alerts: the page sends anonymous page, device, source, and browser-return state once per session.
// Location is broad Cloudflare country/region. We don't store IP addresses or a visitor identifier.
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|curl|wget|headless/i;
const PER_HOUR = 20; // flood guard, per running copy of the Worker
let recent = [];

const ukTime = (d) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);

const DEVICES = ['Phone', 'Tablet', 'Computer'];

/** @type {Array<[RegExp, string]>} */
const SOURCE_LABELS = [
  [/(^|\.)google\./i, 'Google'], [/(^|\.)bing\./i, 'Bing'], [/(^|\.)yahoo\./i, 'Yahoo'], [/(^|\.)duckduckgo\./i, 'DuckDuckGo'],
  [/(^|\.)facebook\.com$/i, 'Facebook'], [/(^|\.)instagram\.com$/i, 'Instagram'],
  [/(^|\.)tiktok\.com$/i, 'TikTok'], [/(^|\.)youtube\.com$/i, 'YouTube'],
  [/(^|\.)linkedin\.com$/i, 'LinkedIn'], [/(^|\.)pinterest\.[a-z.]+$/i, 'Pinterest'],
];

export const classifyReferrer = (referrerOrigin) => {
  if (!referrerOrigin) return 'Direct or not shared';
  try {
    const host = new URL(referrerOrigin).hostname.toLowerCase().replace(/^www\./, '');
    if (!host || host === 'elwira-kitala.co.uk' || host === 'www.elwira-kitala.co.uk' || host === 'elwik84-prog.github.io') {
      return 'Direct or not shared';
    }
    const known = SOURCE_LABELS.find(([pattern]) => pattern.test(host));
    if (known) return known[1];
    return `Website: ${host.replace(/[^a-z0-9.-]/g, '').slice(0, 80)}`;
  } catch {
    return 'Direct or not shared';
  }
};

const countryName = (code) => {
  if (!/^[A-Z]{2}$/.test(code || '')) return '';
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; }
  catch { return code; }
};

export const formatLocation = (geo = {}) => {
  const country = countryName(String(geo.country || '').toUpperCase());
  const region = String(geo.region || '').trim().replace(/[<>\r\n]/g, '').slice(0, 80);
  if (country && region && region.toLowerCase() !== country.toLowerCase()) return `${region}, ${country}`;
  return country || 'Unknown';
};

export const buildVisit = (path, device, now = new Date(), source = 'Direct or not shared', location = 'Unknown', returning = false) => {
  const time = ukTime(now);
  const hour = Number(time.slice(0, 2));
  const title = returning ? 'Returning visit · same browser' : 'First seen on this browser';
  const deviceIcon = device === 'Computer' ? '💻' : '📱';
  // Card layout shared by every Telegram bot: header, bold title, one emoji line per fact.
  return { text: `🔔 <b>ALERT</b> · website visit\n<b>${title}</b>\n📄 Page: ${esc(path)}\n${deviceIcon} Device: ${DEVICES.includes(device) ? device : 'not known'}\n🔗 Source: ${esc(source)}\n📍 Location: ${esc(location)}\n🕒 ${time} UK`, silent: hour >= 22 || hour < 8 };
};

async function alertVisit(env, request, data) {
  if (!env.BOT_TOKEN || !env.CHAT_ID || BOT_UA.test(request.headers.get('User-Agent') || '')) return;
  const now = Date.now();
  recent = recent.filter((t) => now - t < 3600_000);
  if (recent.length >= PER_HOUR) return;
  recent.push(now);
  const path = String(data.path || '/').slice(0, 60).replace(/[^\w/.\-]/g, '') || '/';
  const source = classifyReferrer(data.referrerOrigin);
  const location = formatLocation(request.cf || {});
  const { text, silent } = buildVisit(path, data.device, new Date(), source, location, data.returning === true);
  await sendTelegram(env, text, silent);
}

const sendTelegram = (env, text, silent = false) =>
  fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true, disable_notification: silent }),
  });

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const clip = (s, n) => String(s ?? '').trim().slice(0, n);

export const buildMessage = ({ name, email, topic, message }) => {
  const card = templateSpec('message', {
    title: 'Lesson enquiry from your website', sender: name, detail: message,
  });
  card.note = 'new enquiry';
  card.facts.push(['✉️', email], ['🎹', topic || 'not said']);
  card.footer = 'Do this: reply by email, they are waiting to hear from you.';
  return renderTemplate(card);
};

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
    if (data.visit === true) { await alertVisit(env, request, data); return json({ success: true }, 200, origin); }
    if (data.botcheck) return json({ success: true }, 200, origin); // a bot filled the hidden field: say yes, send nothing
    const enquiry = {
      name: clip(data.name, MAX.name), email: clip(data.email, MAX.email),
      topic: clip(data.topic, MAX.topic), message: clip(data.message, MAX.message),
    };
    if (!enquiry.name || !enquiry.message || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(enquiry.email)) {
      return json({ success: false, error: 'missing fields' }, 400, origin);
    }
    if (!env.BOT_TOKEN || !env.CHAT_ID) return json({ success: false, error: 'not configured' }, 500, origin);

    const res = await sendTelegram(env, buildMessage(enquiry));
    return res.ok ? json({ success: true }, 200, origin) : json({ success: false, error: 'telegram' }, 502, origin);
  },
};
