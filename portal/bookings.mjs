import { randomBytes } from 'node:crypto';

const id = () => randomBytes(24).toString('hex');
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const text = (v, max = 200) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const email = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') &&
  Number.isFinite(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const plusDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const ukParts = (date = new Date()) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23'
}).formatToParts(date).map(p => [p.type, p.value]));
const ukNow = clock => { const p = ukParts(clock()); return { date: p.year + '-' + p.month + '-' + p.day, hour: Number(p.hour) }; };
const monday = date => new Date(date + 'T00:00:00Z').getUTCDay() === 1;
const rates = { individual: 4000, siblings: 5000 };
export function initBookings(db, makeAgreement, clock = () => new Date()) {
  const now = () => ukNow(clock);
  db.exec(`
    CREATE TABLE IF NOT EXISTS booking_requests (
      id TEXT PRIMARY KEY, customer TEXT NOT NULL, email TEXT NOT NULL, area TEXT NOT NULL,
      pupils TEXT NOT NULL, kind TEXT NOT NULL, language TEXT NOT NULL, start_week TEXT NOT NULL,
      weeks INTEGER NOT NULL, slots TEXT NOT NULL, status TEXT NOT NULL, agreement_id TEXT REFERENCES agreements(id),
      agreement_input TEXT, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS reserved_slots (
      visit_date TEXT NOT NULL, hour INTEGER NOT NULL, booking_id TEXT NOT NULL REFERENCES booking_requests(id),
      PRIMARY KEY (visit_date, hour)
    );
    CREATE TABLE IF NOT EXISTS teaching_visits (
      id TEXT PRIMARY KEY, booking_id TEXT NOT NULL REFERENCES booking_requests(id), visit_date TEXT NOT NULL,
      hour INTEGER NOT NULL, minutes INTEGER NOT NULL, created_at TEXT NOT NULL, UNIQUE(booking_id, visit_date, hour)
    );
    CREATE TABLE IF NOT EXISTS pupil_progress (
      visit_id TEXT NOT NULL REFERENCES teaching_visits(id), pupil_index INTEGER NOT NULL,
      minutes INTEGER NOT NULL, progress TEXT NOT NULL, PRIMARY KEY(visit_id, pupil_index)
    );
  `);
  const request = key => db.prepare('SELECT * FROM booking_requests WHERE id=?').get(text(key, 64));
  const decode = r => ({ ...r, pupils: JSON.parse(r.pupils), slots: JSON.parse(r.slots) });
  const slotsFor = (start, weeks, slots) => {
    if (!validDate(start) || !monday(start) || !Number.isInteger(weeks) || weeks < 1 || weeks > 12 ||
      !Array.isArray(slots) || slots.length < 1 || slots.length > 4) fail('Invalid schedule');
    const seen = new Set();
    for (const s of slots) {
      if (!s || !Number.isInteger(s.day) || s.day < 0 || s.day > 4 ||
        !Number.isInteger(s.hour) || s.hour < 9 || s.hour > 16 || seen.has(s.day + ':' + s.hour)) fail('Invalid weekly slots');
      seen.add(s.day + ':' + s.hour);
    }
    const result = [];
    for (let w = 0; w < weeks; w++) for (const s of slots)
      result.push({ date: plusDays(start, w * 7 + s.day), hour: s.hour });
    return result.sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
  };
  const future = s => { const n = now(); return s.date > n.date || (s.date === n.date && s.hour > n.hour); };
  const occupied = s => Boolean(db.prepare('SELECT 1 FROM reserved_slots WHERE visit_date=? AND hour=?').get(s.date, s.hour));
  const transaction = fn => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  const publicAction = (action, b) => {
    if (action === 'availability') {
      if (!validDate(b.start) || !monday(b.start)) fail('Choose a Monday');
      const weeks = b.weeks == null ? 1 : Number(b.weeks);
      if (!Number.isInteger(weeks) || weeks < 1 || weeks > 12) fail('Invalid number of weeks');
      const available = [];
      for (let day = 0; day < 5; day++) for (let hour = 9; hour <= 16; hour++) {
        const s = { date: plusDays(b.start, day), hour };
        if (Array.from({length: weeks}, (_, w) => ({date: plusDays(s.date, w * 7), hour})).every(v => future(v) && !occupied(v))) available.push({ day, hour });
      }
      return { available };
    }
    if (action !== 'request') return null;
    const customer = text(b.customer), contact = text(b.email), area = text(b.area, 100);
    const kind = text(b.kind), language = b.language === 'pl' ? 'pl' : 'en';
    const pupils = Array.isArray(b.pupils) ? b.pupils.map(p => text(p, 80)) : [];
    const weeks = Number(b.weeks), slots = b.slots;
    if (!customer || !email(contact) || !area || !Object.hasOwn(rates, kind) ||
      pupils.length !== (kind === 'siblings' ? 2 : 1) || pupils.some(p => !p) ||
      new Set(pupils.map(p => p.toLowerCase())).size !== pupils.length || b.consent !== true) fail('Complete the request details');
    const visits = slotsFor(b.start, weeks, slots);
    if (visits.some(s => !future(s) || occupied(s))) fail('A selected time is no longer available', 409);
    if (b.start > plusDays(now().date, 365)) fail('Choose a start within one year');
    const key = id();
    db.prepare('INSERT INTO booking_requests (id,customer,email,area,pupils,kind,language,start_week,weeks,slots,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(key, customer, contact, area, JSON.stringify(pupils), kind, language, b.start, weeks, JSON.stringify(slots), 'requested', new Date().toISOString());
    return { id: key, visits: visits.length, lessonTotal: rates[kind] * visits.length / 100 };
  };
  const ownerAction = (action, b) => {
    if (action === 'booking-list') {
      const bookings = db.prepare('SELECT b.*, a.signed_at FROM booking_requests b LEFT JOIN agreements a ON a.id=b.agreement_id ORDER BY b.created_at DESC').all().map(r => {
        const item = decode(r); return { ...item, visits: slotsFor(r.start_week, r.weeks, item.slots) };
      });
      const visits = db.prepare('SELECT * FROM teaching_visits ORDER BY visit_date DESC').all().map(v => ({
        ...v, pupils: db.prepare('SELECT * FROM pupil_progress WHERE visit_id=? ORDER BY pupil_index').all(v.id)
      }));
      return { bookings, visits };
    }
    if (!['confirm-booking', 'decline-booking', 'cancel-booking', 'replace-invite', 'record-visit'].includes(action)) return null;
    return transaction(() => {
      const r = request(b.id);
      if (!r) fail('Booking not found', 404);
      const item = decode(r), dates = slotsFor(r.start_week, r.weeks, item.slots);
      if (action === 'decline-booking') {
        if (r.status !== 'requested') fail('Request is no longer pending', 409);
        db.prepare("UPDATE booking_requests SET status='declined' WHERE id=?").run(r.id);
        return { ok: true };
      }
      if (action === 'cancel-booking') {
        if (r.status !== 'confirmed') fail('Booking is not confirmed', 409);
        db.prepare("UPDATE booking_requests SET status='cancelled' WHERE id=?").run(r.id);
        db.prepare('DELETE FROM reserved_slots WHERE booking_id=?').run(r.id);
        db.prepare('UPDATE agreements SET revoked_at=? WHERE id=? AND signed_at IS NULL').run(new Date().toISOString(), r.agreement_id);
        return { ok: true };
      }
      if (action === 'confirm-booking') {
        if (r.status !== 'requested' || dates.some(s => !future(s) || occupied(s))) fail('Booking conflicts with a reserved or past time', 409);
        const miles = Number(b.miles);
        if (b.miles == null || b.miles === '' || !Number.isFinite(miles) || miles < 0 || miles > 30 || Math.abs(miles * 100 - Math.round(miles * 100)) > 0.00001)
          fail('Enter billable miles from 0 to 30');
        const travelPence = Math.round(miles * 50), feePence = rates[r.kind];
        const schedule = dates.map(s => s.date + ' ' + String(s.hour).padStart(2, '0') + ':00 UK').join('\n');
        const input = {
          customer: r.customer, email: r.email, guardian: b.guardian === true, tutor: text(b.tutor),
          businessAddress: text(b.businessAddress, 500), businessEmail: text(b.businessEmail),
          location: text(b.location, 500), firstDate: dates[0].date, schedule,
          duration: 60, fee: feePence / 100, travel: travelPence / 100,
          total: (feePence + travelPence) * dates.length / 100,
          payment: text(b.payment, 500), cancellation: text(b.cancellation, 500), supervision: text(b.supervision, 500),
          language: r.language, kind: r.kind, pupils: item.pupils, dates, billableMiles: miles,
        };
        if (!input.guardian) fail('Confirm the parent or guardian arrangement');
        const agreement = makeAgreement(input);
        for (const s of dates) db.prepare('INSERT INTO reserved_slots VALUES (?,?,?)').run(s.date, s.hour, r.id);
        db.prepare("UPDATE booking_requests SET status='confirmed', agreement_id=?, agreement_input=? WHERE id=?")
          .run(agreement.id, JSON.stringify(input), r.id);
        return { ...agreement, total: input.total };
      }
      if (action === 'replace-invite') {
        if (r.status !== 'confirmed') fail('Booking is not confirmed', 409);
        const old = db.prepare('SELECT signed_at FROM agreements WHERE id=?').get(r.agreement_id);
        if (!old || old.signed_at) fail('Signed agreements cannot be replaced', 409);
        db.prepare('UPDATE agreements SET revoked_at=? WHERE id=?').run(new Date().toISOString(), r.agreement_id);
        const agreement = makeAgreement(JSON.parse(r.agreement_input));
        db.prepare('UPDATE booking_requests SET agreement_id=? WHERE id=?').run(agreement.id, r.id);
        return agreement;
      }
      if (r.status !== 'confirmed' || !db.prepare('SELECT signed_at FROM agreements WHERE id=?').get(r.agreement_id)?.signed_at)
        fail('A confirmed, signed booking is required');
      const date = text(b.date, 10), hour = Number(b.hour);
      if (!validDate(date) || date > now().date || !dates.some(s => s.date === date && s.hour === hour) ||
        (date === now().date && hour + 1 > now().hour)) fail('Choose a scheduled date that has taken place');
      if (db.prepare('SELECT 1 FROM teaching_visits WHERE booking_id=? AND visit_date=? AND hour=?').get(r.id, date, hour)) fail('Visit already recorded', 409);
      if (!Array.isArray(b.pupils) || b.pupils.length !== item.pupils.length) fail('Enter each pupil’s attendance');
      const entries = b.pupils.map(p => ({ minutes: Number(p.minutes), progress: text(p.progress, 1000) }));
      if (entries.some(p => !Number.isInteger(p.minutes) || p.minutes < 0 || p.minutes > 60 || (p.minutes > 0 && !p.progress)))
        fail('Enter valid minutes and progress');
      const minutes = entries.reduce((n, p) => n + p.minutes, 0);
      if (minutes < 1 || minutes > 60) fail('Total teaching time must be between 1 and 60 minutes');
      const key = id();
      db.prepare('INSERT INTO teaching_visits VALUES (?,?,?,?,?,?)').run(key, r.id, date, hour, minutes, new Date().toISOString());
      entries.forEach((p, i) => db.prepare('INSERT INTO pupil_progress VALUES (?,?,?,?)').run(key, i, p.minutes, p.progress));
      return { ok: true };
    });
  };
  return { publicAction, ownerAction };
}
