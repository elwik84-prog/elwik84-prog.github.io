import http from 'node:http';
import { initBookings } from './bookings.mjs';
import { createMailer } from './mail.mjs';
import { createPayments } from './payments.mjs';
import { createGoogleAuth } from './google-auth.mjs';
import { createReviewerAuth } from './reviewer-auth.mjs';
import { initReviews } from './reviews.mjs';
import { createTravel } from './travel.mjs';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';
import { readFile, stat, mkdir, chmod } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const hash = value => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('hex');
const clean = (value, max = 200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8',
  '.ico': 'image/x-icon', '.webm': 'video/webm' };
const page = name => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Piano lesson portal</title><link rel="stylesheet" href="/portal/styles.css">
<script type="module" src="/portal/workflow-client.js"></script></head><body data-page="${name}">
<header id="portal-header"></header>
<main id="app" aria-live="polite"></main></body></html>`;

export async function createPortal({ databasePath, googleConfig, googleClient, reviewerConfig, origin, staticRoot, bookingClock, travel = createTravel(), mailer, ownerEmail, payments = null }) {
  if (!databasePath || !origin) throw new Error('Database path and exact origin are required');
  const allowedOrigin = new URL(origin).origin;
  await mkdir(path.dirname(databasePath), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(databasePath);
  await chmod(databasePath, 0o600);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS agreements (
      id TEXT PRIMARY KEY, token_hash TEXT UNIQUE NOT NULL, expires_at TEXT NOT NULL,
      snapshot TEXT NOT NULL, snapshot_hash TEXT NOT NULL, created_at TEXT NOT NULL,
      signed_at TEXT, signer TEXT, guardian INTEGER, early_start INTEGER, revoked_at TEXT
    );
    CREATE TABLE IF NOT EXISTS enquiries (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, topic TEXT NOT NULL,
      message TEXT NOT NULL, created_at TEXT NOT NULL, handled_at TEXT
    );
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY, agreement_id TEXT NOT NULL REFERENCES agreements(id),
      visit_date TEXT NOT NULL, minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 480),
      progress TEXT NOT NULL, created_at TEXT NOT NULL
    );`);
  const sessions = new Map();
  const auth = createGoogleAuth({ db, origin: allowedOrigin, config: googleConfig, googleClient, sessions });
  const reviewerAuth = createReviewerAuth({ origin: allowedOrigin, googleConfig, providers: reviewerConfig });
  const attempts = new Map();
  const now = () => new Date().toISOString();
  const lookup = raw => {
    if (!/^[a-f0-9]{64}$/.test(raw || '')) return null;
    const row = db.prepare('SELECT * FROM agreements WHERE token_hash=?').get(hash(raw));
    return row && !row.revoked_at && row.expires_at > now() ? row : null;
  };
  const makeAgreement = input => {
    const snapshot = {
      version: 'lesson-agreement-2026-12-v1',
      customer: clean(input.customer), email: clean(input.email), guardian: input.guardian === true,
      tutor: clean(input.tutor), businessAddress: clean(input.businessAddress, 500),
      businessEmail: clean(input.businessEmail), location: clean(input.location, 500),
      firstDate: clean(input.firstDate, 10), schedule: clean(input.schedule, 5000),
      duration: Number(input.duration), fee: Number(input.fee), travel: Number(input.travel),
      total: Number(input.total), payment: clean(input.payment, 500), cancellation: clean(input.cancellation, 500),
      supervision: clean(input.supervision, 500),
      language: input.language === 'pl' ? 'pl' : 'en', kind: input.kind || 'individual',
      pupils: Array.isArray(input.pupils) ? input.pupils : [], dates: Array.isArray(input.dates) ? input.dates : [],
      billableMiles: input.billableMiles ?? null, pricing: input.pricing || null, minutesPerPupil: input.minutesPerPupil || null,
      terms: input.language === 'pl' ? [
        'Lekcje będą prowadzone z należytą starannością. Zmiany terminów, miejsca i ceny wymagają pisemnej zgody.',
        'Rodzic lub opiekun organizuje lekcje dziecka. Uzgodniona osoba dorosła pozostaje na miejscu i jest dostępna. Lekcja odbywa się w widocznym miejscu. Kontakt odbywa się przez opiekuna. W razie zagrożenia lekcję należy przerwać.',
        'Nauczyciel może opuścić niebezpieczne miejsce. Pomoc fizyczna wymaga wyjaśnienia i swobodnej zgody. Nauczyciel nie przewozi uczniów ani nie zapewnia opieki poza lekcją.',
        'Nauczyciel zapisuje obecność i krótkie notatki o postępach. Zdjęcia i nagrania wymagają osobnej zgody. W nagłym zagrożeniu dzwoń pod 999.',
        'Jeśli mają zastosowanie ustawowe prawa odstąpienia, klient ma zwykle 14 dni od dnia po zawarciu umowy na zgłoszenie odstąpienia na adres kontaktowy firmy. Wyraźnie zamówiona wcześniejsza realizacja może wiązać się z proporcjonalną opłatą, gdy prawo na to pozwala. Po pełnym wykonaniu prawo może wygasnąć po spełnieniu warunków prawnych.',
        'Odwołanie jest bezpłatne do 24 godzin przed lekcją; późniejsze odwołanie lub nieobecność jest płatne w całości. Gdy klient odwołuje opłaconą kartą lekcję, opłata Stripe za kartę nie jest zwracana.',
        'Przy spóźnieniu lekcja kończy się później, jeśli grafik pozwala; w przeciwnym razie nauczyciel postara się odrobić do 15 minut. Po przerwaniu serii odbyte i płatne lekcje są wyceniane według stawki dla ich liczby.',
        'Jeśli nauczyciel odwoła lekcję, zaproponuje termin zastępczy lub zwrot za niewykonane usługi. Prawa ustawowe pozostają bez zmian.'
      ] : [
        'Piano tuition will be provided with reasonable care and skill. Dates, location and price changes must be agreed in writing.',
        'For children, a parent or guardian arranges lessons and an agreed adult remains on the premises and available. Use a visible teaching space and communicate through the parent or guardian. Pause if arrangements are unsafe.',
        'The tutor may leave an unsafe environment. Physical guidance must be explained and freely agreed to. No pupil transport or childcare outside the lesson.',
        'The tutor keeps brief attendance and progress notes. Photos and recordings require separate permission. Concerns can be raised with the tutor. Call 999 for immediate danger.',
        'Where statutory distance or off-premises cancellation rights apply, the customer generally has 14 days from the day after agreement to cancel by a clear statement to the business contact. An expressly requested early start may incur a proportionate charge for services supplied where lawful. The right may end after full performance only if the legal conditions are met.',
        'Cancelling is free up to 24 hours before a lesson; a later cancellation or a missed lesson is charged in full. When the customer cancels a lesson paid by card, the Stripe card fee is not refunded.',
        'A late lesson finishes later where the diary allows; otherwise the tutor will try to make up to 15 minutes back. If a multi-lesson booking stops early, lessons taken or charged are priced at the rate for that number.',
        'If the tutor cancels, offer a replacement or refund for services not provided. Statutory rights remain unaffected.'
      ],
    };
    if (!snapshot.customer || !validEmail(snapshot.email) || !snapshot.tutor || !snapshot.businessAddress ||
      !validEmail(snapshot.businessEmail) || !snapshot.location || !/^\d{4}-\d{2}-\d{2}$/.test(snapshot.firstDate) ||
      !Number.isFinite(Date.parse(snapshot.firstDate)) || !snapshot.schedule || !snapshot.payment ||
      !snapshot.cancellation || !snapshot.supervision || !Number.isInteger(snapshot.duration) ||
      snapshot.duration < 1 || snapshot.duration > 480 ||
      ![snapshot.fee, snapshot.travel, snapshot.total].every(n => Number.isFinite(n) && n >= 0)) {
      throw Object.assign(new Error('Complete all agreement details'), { status: 400 });
    }
    const id = token(); const invite = token(); const created = now();
    const expires = new Date(Date.now() + 7 * 86400000).toISOString();
    const json = JSON.stringify(snapshot);
    db.prepare('INSERT INTO agreements (id,token_hash,expires_at,snapshot,snapshot_hash,created_at) VALUES (?,?,?,?,?,?)')
      .run(id, hash(invite), expires, json, hash(json), created);
    return { id, invite, expires };
  };
  const bookings = initBookings(db, makeAgreement, bookingClock, { verify: Boolean(mailer), origin: allowedOrigin, online: Boolean(payments) });
  // Ask Stripe about checkouts not yet marked paid; only its answer marks a booking paid.
  // The fee is kept from a customer's refund. If Stripe cannot say yet, Elwira checks it by hand.
  const cardFee = async session => { try { return await payments.fee(session); } catch { return null; } };
  const settle = async link => {
    if (!payments?.paid) return;
    for (const p of bookings.unpaid().filter(p => !link || p.link === link))
      try { if (await payments.paid(p.session, p.amount)) bookings.markPaid(p.id, await cardFee(p.session)); }
      catch (e) { console.error('Payment check failed:', e.message); }
  };
  // Sends the email a booking step produced. The preview shows it on screen instead.
  const deliver = async result => {
    const { mail, ...rest } = result;
    if (!mail) return rest;
    try { await mailer.send(mail); } catch (e) { console.error('Booking email failed:', e.message); return { ...rest, mailFailed: true }; }
    return { ...rest, mailed: mail.to, ...(mailer.preview ? { previewMail: mail } : {}) };
  };
  const reviews = initReviews(db);
  const send = (res, status, body, type = 'application/json; charset=utf-8', staticFile = false) => {
    res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
      ...(!staticFile ? { 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" } : {}) });
    res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
  };
  const limited = (key, max, interval) => {
    const time = Date.now();
    for (const [k, v] of attempts) if (v.until <= time) attempts.delete(k);
    const entry = attempts.get(key) || { count: 0, until: time + interval };
    entry.count++; attempts.set(key, entry);
    return entry.count > max;
  };
  const readBody = async req => {
    let body = '';
    for await (const chunk of req) {
      body += chunk;
      if (Buffer.byteLength(body) > 32768) throw Object.assign(new Error('Request too large'), { status: 413 });
    }
    try { return JSON.parse(body || '{}'); }
    catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
  };
  const handler = async (req, res) => {
    try {
      const url = new URL(req.url, allowedOrigin);
      const route = url.pathname;
      if (await reviewerAuth.handle(req, res, route) || await auth.handle(req, res, route)) return;
      if (route.startsWith('/portal/api/')) {
        if (req.method !== 'POST') return send(res, 405, { error: 'POST required' });
        if (req.headers.origin !== allowedOrigin || !String(req.headers['content-type'] || '').startsWith('application/json')) {
          return send(res, 403, { error: 'Origin rejected' });
        }
        const body = await readBody(req);
        const remote = req.socket.remoteAddress || 'local';
        const action = route.slice('/portal/api/'.length);
        if (action === 'review-info') return send(res, 200, {
          providers: reviewerAuth.enabledProviders(), signedIn: Boolean(reviewerAuth.session(req))
        });
        if (action === 'review-logout') {
          res.setHeader('Set-Cookie', reviewerAuth.logout(req));
          return send(res, 200, { ok: true });
        }
        if (['reviews-public','review-submit'].includes(action)) {
          if (limited('review:' + action + ':' + remote, 120, 3600000)) return send(res, 429, { error: 'Try again later' });
          return send(res, 200, reviews.publicAction(action, body, reviewerAuth.session(req)));
        }
        if (action === 'travel-ready') return send(res, 200, { ready: travel.ready });
        if (action === 'pay-options') return send(res, 200, { online: Boolean(payments), preview: Boolean(payments?.preview) });
        if (action === 'pay') {
          if (limited('pay:' + remote, 30, 3600000)) return send(res, 429, { error: 'Try again later' });
          const due = bookings.payable(clean(body.token, 64));
          if (!payments) return send(res, 409, { error: 'Online payment is not available' });
          if (payments.preview) return send(res, 200, { preview: true });
          // Do not open a second checkout if the first one was already paid.
          if (due.session && await payments.paid(due.session, due.amount)) { bookings.markPaid(due.id, await cardFee(due.session)); return send(res, 200, { paid: true }); }
          const session = await payments.create(due);
          bookings.setSession(due.id, session.id);
          return send(res, 200, { url: session.url });
        }
        if (['travel-places', 'travel-distance'].includes(action)) {
          // Each lookup can cost money, so cap one visitor and the whole site.
          if (limited('travel:' + remote, 200, 3600000) || limited('travel-day', 1000, 86400000)) return send(res, 429, { error: 'Try again later' });
          return send(res, 200, action === 'travel-places' ? await travel.suggest(body.input, body.lang) : await travel.distance(body.id));
        }
        if (action === 'enquiry-request') {
          if (limited('enquiry:' + remote, 30, 3600000)) return send(res, 429, {error:'Try again later'});
          const name=clean(body.name), email=clean(body.email), topic=clean(body.topic,30), message=clean(body.message,2000);
          if (!name || !validEmail(email) || !['lessons','accompaniment','other','privacy'].includes(topic) || !message)
            return send(res, 400, {error:'Complete the enquiry details'});
          const id=token();
          db.prepare('INSERT INTO enquiries (id,name,email,topic,message,created_at) VALUES (?,?,?,?,?,?)')
            .run(id,name,email,topic,message,now());
          return send(res, 201, {ok:true});
        }
        if (['availability','request','request-status','answer-proposal','verify','cancel-request','move-visit'].includes(action)) {
          if (limited('booking:' + action + ':' + remote, action === 'request' ? 30 : 300, 3600000)) return send(res, 429, { error: 'Try again later' });
          if (['request-status','cancel-request'].includes(action) && /^[a-f0-9]{48}$/.test(body.token || '')) await settle(body.token);
          const result = await deliver(bookings.publicAction(action, body));
          if (action === 'request' && result.mailFailed) {
            bookings.abandon(result.id);
            return send(res, 503, { error: 'We could not send the email. Please try again later.' });
          }
          if (action === 'verify' && result.first && ownerEmail)
            await deliver({ mail: { to: ownerEmail, subject: 'New piano lesson request', text: allowedOrigin + '/portal/owner' } });
          if (action === 'cancel-request' && ownerEmail)
            await deliver({ mail: { to: ownerEmail, subject: 'A piano booking was cancelled', text: allowedOrigin + '/portal/owner' } });
          if (action === 'move-visit' && ownerEmail)
            await deliver({ mail: { to: ownerEmail, subject: 'A piano lesson was moved', text: allowedOrigin + '/portal/owner' } });
          return send(res, action === 'request' ? 201 : 200, result);
        }
        if (action === 'demo-invite') {
          if (limited('demo:' + remote, 30, 3600000)) return send(res, 429, { error: 'Try again later' });
          return send(res, 201, makeAgreement({ customer: 'Demo Parent', email: 'parent@example.invalid',
            guardian: true, tutor: 'Demo Piano Tutor', businessAddress: 'Demo address',
            businessEmail: 'tutor@example.invalid', location: 'Demo teaching room', firstDate: '2099-01-05',
            schedule: 'Four weekly visits, Mondays at 10:00', duration: 60, fee: 40, travel: 0, total: 160,
            payment: 'Demo payment on each visit', cancellation: 'Contact the tutor as soon as possible. No late fee.',
            supervision: 'Parent remains on the premises.' }));
        }
        if (action === 'read' || action === 'sign') {
          if (limited('invite:' + remote, 120, 60000)) return send(res, 429, { error: 'Try again later' });
          const row = lookup(clean(body.token, 64));
          if (!row) return send(res, 404, { error: 'Invitation is invalid or expired' });
          if (action === 'sign') {
            if (row.signed_at) return send(res, 409, { error: 'Already signed' });
            const snapshot = JSON.parse(row.snapshot);
            const signer = clean(body.signer);
            if (body.accept !== true || signer.toLocaleLowerCase() !== snapshot.customer.toLocaleLowerCase() ||
              (snapshot.guardian && body.authority !== true)) return send(res, 400, { error: 'Confirm your name, acceptance and authority' });
            const early = Date.parse(snapshot.firstDate + 'T00:00:00Z') < Date.now() + 14 * 86400000;
            if (early && body.earlyStart !== true) return send(res, 400, { error: 'An express early-start request is required for this date' });
            const result = db.prepare('UPDATE agreements SET signed_at=?,signer=?,guardian=?,early_start=? WHERE id=? AND signed_at IS NULL AND revoked_at IS NULL')
              .run(now(), signer, snapshot.guardian ? 1 : 0, body.earlyStart === true ? 1 : 0, row.id);
            if (!result.changes) return send(res, 409, { error: 'Agreement already signed or revoked' });
            row.signed_at = now(); row.signer = signer; row.guardian = snapshot.guardian ? 1 : 0; row.early_start = body.earlyStart === true ? 1 : 0;
          }
          return send(res, 200, { snapshot: JSON.parse(row.snapshot), hash: row.snapshot_hash,
            signedAt: row.signed_at, signer: row.signer, earlyStart: Boolean(row.early_start),
            requiresEarlyStart: Date.parse(JSON.parse(row.snapshot).firstDate + 'T00:00:00Z') < Date.now() + 14 * 86400000 });
        }
        const owner = auth.ownerSession(req);
        if (!owner) return send(res, 401, { error: 'Owner sign-in required' });
        if (action === 'whoami') return send(res, 200, owner);
        if (['review-owner-list','review-invite','review-moderate'].includes(action))
          return send(res, 200, reviews.ownerAction(action, body, owner));
        if (action === 'enquiry-list') return send(res, 200, {enquiries:db.prepare('SELECT * FROM enquiries ORDER BY created_at DESC').all()});
        if (action === 'enquiry-handle') {
          const result=db.prepare('UPDATE enquiries SET handled_at=? WHERE id=? AND handled_at IS NULL').run(now(),clean(body.id,64));
          return send(res,result.changes ? 200 : 404,{ok:Boolean(result.changes)});
        }
        if (action === 'booking-list') await settle();
        const bookingResult = bookings.ownerAction(action, body);
        if (bookingResult !== null) return send(res, 200, await deliver(bookingResult));
        if (action === 'logout') {
          res.setHeader('Set-Cookie', auth.logout(req));
          return send(res, 200, { ok: true });
        }
        if (action === 'create') return send(res, 201, makeAgreement(body));
        if (action === 'detail') {
          const row = db.prepare('SELECT * FROM agreements WHERE id=?').get(clean(body.id, 64));
          if (!row) return send(res, 404, { error: 'Agreement not found' });
          return send(res, 200, { snapshot: JSON.parse(row.snapshot), hash: row.snapshot_hash,
            signedAt: row.signed_at, signer: row.signer, earlyStart: Boolean(row.early_start) });
        }
        if (action === 'business') {
          // The last agreement already holds these, so the tutor types them once.
          const row = db.prepare('SELECT snapshot FROM agreements ORDER BY rowid DESC').all()
            .map(r => JSON.parse(r.snapshot)).find(s => s.tutor && s.tutor !== 'Demo Piano Tutor');
          const { tutor = '', businessAddress = '', businessEmail = '' } = row || {};
          return send(res, 200, { business: { tutor, businessAddress, businessEmail } });
        }
        if (action === 'list') {
          const agreements = db.prepare('SELECT id,snapshot,created_at,signed_at,revoked_at FROM agreements ORDER BY created_at DESC').all()
            .map(row => ({ id: row.id, customer: JSON.parse(row.snapshot).customer, createdAt: row.created_at,
              signedAt: row.signed_at, revokedAt: row.revoked_at }));
          const visits = db.prepare('SELECT * FROM visits ORDER BY visit_date DESC').all();
          return send(res, 200, { agreements, visits });
        }
        if (action === 'revoke') {
          const result = db.prepare('UPDATE agreements SET revoked_at=? WHERE id=? AND signed_at IS NULL AND revoked_at IS NULL')
            .run(now(), clean(body.id, 64));
          return send(res, result.changes ? 200 : 409, { ok: Boolean(result.changes) });
        }
        if (action === 'visit') {
          const id = clean(body.id, 64), date = clean(body.date, 10), minutes = Number(body.minutes), progress = clean(body.progress, 1000);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
            !Number.isInteger(minutes) || minutes < 1 || minutes > 480 || !progress) return send(res, 400, { error: 'Invalid visit' });
          const agreement = db.prepare('SELECT signed_at FROM agreements WHERE id=?').get(id);
          if (!agreement?.signed_at) return send(res, 400, { error: 'A signed agreement is required' });
          db.prepare('INSERT INTO visits (id,agreement_id,visit_date,minutes,progress,created_at) VALUES (?,?,?,?,?,?)')
            .run(token(), id, date, minutes, progress, now());
          return send(res, 201, { ok: true });
        }
        return send(res, 404, { error: 'Not found' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Method not allowed' });
      if (route === '/portal' || route === '/portal/' || route === '/portal/sign' || route === '/portal/owner' || route === '/portal/book' || route === '/portal/legacy' || route === '/portal/review' || route === '/portal/request') {
        const name = route.endsWith('/sign') ? 'sign' : route.endsWith('/owner') ? 'owner' : route.endsWith('/book') ? 'book' : route.endsWith('/legacy') ? 'legacy' : route.endsWith('/review') ? 'review' : route.endsWith('/request') ? 'request' : 'home';
        return send(res, 200, page(name), 'text/html; charset=utf-8');
      }
      if (['/portal/client.js', '/portal/workflow-client.js', '/portal/calendar.mjs', '/portal/pricing.mjs', '/portal/place-picker.mjs', '/portal/styles.css'].includes(route)) {
        return send(res, 200, await readFile(path.join(here, path.basename(route))), types[path.extname(route)]);
      }
      if (route === '/book/' || route === '/book' || route === '/pl/book/' || route === '/pl/book') {
        const query = new URLSearchParams(url.search);
        query.set('lang', route.startsWith('/pl/') ? 'pl' : 'en');
        res.writeHead(302, { Location: '/portal/book?' + query });
        return res.end();
      }
      if (staticRoot && !route.startsWith('/portal/')) {
        const root = path.resolve(staticRoot);
        let file = path.resolve(root, '.' + decodeURIComponent(route));
        if (file !== root && !file.startsWith(root + path.sep)) return send(res, 404, { error: 'Not found' });
        try {
          if ((await stat(file)).isDirectory()) file = path.join(file, 'index.html');
          const size = (await stat(file)).size;
          const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream',
            'Content-Length': size, 'X-Content-Type-Options': 'nosniff', 'Accept-Ranges': 'bytes' };
          const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || '');
          if (range) {
            const start = Number(range[1]), end = range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
            if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': 'bytes */' + size }); return res.end(); }
            res.writeHead(206, { ...headers, 'Content-Length': end - start + 1, 'Content-Range': 'bytes ' + start + '-' + end + '/' + size });
            if (req.method === 'HEAD') return res.end();
            return createReadStream(file, { start, end }).pipe(res);
          }
          res.writeHead(200, headers);
          if (req.method === 'HEAD') return res.end();
          return createReadStream(file).pipe(res);
        } catch { return send(res, 404, { error: 'Not found' }); }
      }
      return send(res, 404, { error: 'Not found' });
    } catch (error) {
      return send(res, error.status || 500, { error: error.status ? error.message : 'Request failed' });
    }
  };
  return { server: http.createServer(handler), close: () => db.close() };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const googleConfig = process.env.PIANO_GOOGLE_CONFIG_FILE
    ? JSON.parse(await readFile(process.env.PIANO_GOOGLE_CONFIG_FILE, 'utf8')) : null;
  const reviewerConfig = process.env.PIANO_REVIEWER_CONFIG_FILE
    ? JSON.parse(await readFile(process.env.PIANO_REVIEWER_CONFIG_FILE, 'utf8')) : undefined;
  const portal = await createPortal({ databasePath: process.env.PIANO_PORTAL_DB, googleConfig, reviewerConfig,
    origin: process.env.PIANO_PORTAL_ORIGIN, staticRoot: process.env.PIANO_PORTAL_STATIC,
    mailer: await createMailer(), ownerEmail: process.env.PIANO_OWNER_EMAIL, payments: createPayments(),
    travel: createTravel({ key: process.env.PIANO_MAPS_KEY, from: process.env.PIANO_TRAVEL_FROM || undefined }) });
  portal.server.listen(Number(process.env.PIANO_PORTAL_PORT || 8132), '127.0.0.1');
}
