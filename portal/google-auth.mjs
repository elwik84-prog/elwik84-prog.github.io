import { OAuth2Client } from 'google-auth-library';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';

const random = () => randomBytes(48).toString('base64url');
const digest = value => createHash('sha256').update(value).digest('base64url');
const same = (a, b) => typeof a === 'string' && typeof b === 'string' &&
  timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)));
const cookie = (req, name) => (req.headers.cookie || '').split(';').map(s => s.trim())
  .find(s => s.startsWith(name + '='))?.slice(name.length + 1);
const redirect = (res, target, cookies = []) => {
  res.writeHead(303, { Location: target, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
    ...(cookies.length ? { 'Set-Cookie': cookies } : {}) });
  res.end();
};

export function createGoogleAuth({ db, origin, config, sessions, googleClient }) {
  const secure = new URL(origin).protocol === 'https:' ? '; Secure' : '';
  const callback = origin + '/auth/google/callback';
  const owners = new Map((config?.owners || []).map(o => [o.email.toLowerCase(), o.name]));
  const enabled = Boolean(config?.clientId && config?.clientSecret && owners.size);
  const client = enabled ? (googleClient || new OAuth2Client(config.clientId, config.clientSecret, callback)) : null;
  const flows = new Map();
  const flowCookie = (value, age) => 'piano_google_flow=' + value + '; HttpOnly; SameSite=Lax; Path=/auth/google; Max-Age=' + age + secure;
  const sessionCookie = (value, age) => 'piano_session=' + value + '; HttpOnly; SameSite=Strict; Path=/portal; Max-Age=' + age + secure;
  db.exec(`CREATE TABLE IF NOT EXISTS google_owner_links (
    subject TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, linked_at TEXT NOT NULL
  )`);
  const prune = () => {
    const now = Date.now();
    for (const [k, v] of flows) if (v.expires <= now) flows.delete(k);
    for (const [k, v] of sessions) if (v.expires <= now) sessions.delete(k);
  };
  const ownerSession = req => {
    const sid = cookie(req, 'piano_session');
    const s = sid && sessions.get(digest(sid));
    if (!s || s.expires <= Date.now() || !owners.has(s.email)) return null;
    return { email: s.email, name: owners.get(s.email) };
  };
  const logout = req => {
    const sid = cookie(req, 'piano_session');
    if (sid) sessions.delete(digest(sid));
    return sessionCookie('', 0);
  };
  const handle = async (req, res, route) => {
    if (route !== '/auth/google' && route !== '/auth/google/callback') return false;
    if (req.method !== 'GET') { res.writeHead(405); res.end(); return true; }
    const fail = (reason, clear = false) => redirect(res, '/portal/owner?auth=' + reason, clear ? [flowCookie('', 0)] : []);
    if (!enabled) { fail('unavailable'); return true; }
    prune();
    if (route === '/auth/google') {
      if (flows.size >= 1000) { fail('unavailable'); return true; }
      const id = random(), state = random(), nonce = random(), verifier = random();
      flows.set(digest(id), { state, nonce, verifier, expires: Date.now() + 600000 });
      const url = client.generateAuthUrl({ scope: ['openid', 'email', 'profile'], state, nonce,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
        access_type: 'online' });
      redirect(res, url, [flowCookie(id, 600)]);
      return true;
    }
    const params = new URL(req.url, origin).searchParams;
    const id = cookie(req, 'piano_google_flow');
    const key = id && digest(id);
    const flow = key && flows.get(key);
    if (!flow || !same(params.get('state'), flow.state)) { fail('failed', true); return true; }
    flows.delete(key);
    if (params.has('error')) { fail('cancelled', true); return true; }
    if (!params.get('code')) { fail('failed', true); return true; }
    try {
      const { tokens } = await client.getToken({ code: params.get('code'), codeVerifier: flow.verifier, redirect_uri: callback });
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: config.clientId });
      const p = ticket.getPayload();
      const email = typeof p?.email === 'string' ? p.email.toLowerCase() : '';
      if (!p?.sub || p.email_verified !== true || !same(p.nonce, flow.nonce) || !owners.has(email)) {
        fail('denied', true); return true;
      }
      const linked = db.prepare('SELECT * FROM google_owner_links WHERE subject=? OR email=?').all(p.sub, email);
      if (linked.some(row => row.subject !== p.sub || row.email !== email)) { fail('denied', true); return true; }
      if (!linked.length) db.prepare('INSERT INTO google_owner_links VALUES (?,?,?)').run(p.sub, email, new Date().toISOString());
      const old = cookie(req, 'piano_session');
      if (old) sessions.delete(digest(old));
      const sid = random();
      sessions.set(digest(sid), { email, subject: p.sub, expires: Date.now() + 3600000 });
      redirect(res, '/portal/owner', [flowCookie('', 0), sessionCookie(sid, 3600)]);
    } catch { fail('failed', true); }
    return true;
  };
  return { handle, ownerSession, logout, enabled };
}
