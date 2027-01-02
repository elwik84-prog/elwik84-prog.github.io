import { randomBytes } from 'node:crypto';
import { pricing, quoteLessons, formatHour, isEstimatedMiles } from './pricing.mjs';
import { pupilAges } from './pupil-ages.mjs';

const id = () => randomBytes(24).toString('hex');
const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
const text = (v, max = 200) => typeof v === 'string' ? v.trim().slice(0, max) : '';
const email = v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') &&
  Number.isFinite(Date.parse(s + 'T00:00:00Z')) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
const plusDays = (date, n) => new Date(Date.parse(date + 'T00:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const ukParts = (date = new Date()) => Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
}).formatToParts(date).map(p => [p.type, p.value]));
const ukNow = clock => { const p = ukParts(clock()); return { date: p.year + '-' + p.month + '-' + p.day, hour: Number(p.hour) + Number(p.minute || 0) / 60 }; };
const monday = date => new Date(date + 'T00:00:00Z').getUTCDay() === 1;
const holdHours = 24;
// A customer who cancels with less than this notice still pays for that lesson.
export const noticeHours = 24;
const ukWall = date => { const p = ukParts(date); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
// Slots are UK clock times, so allow for summer time when measuring notice.
const startsAt = s => { const wall = Date.parse(s.date + 'T00:00:00Z') + s.hour * 3600000; return wall - (ukWall(new Date(wall)) - wall); };
const emails = {
  en: {
    verify: ['Confirm your piano lesson request', 'Tap this link to confirm your email and send your request to Elwira. Your time is held for 24 hours.'],
    proposed: ['Elwira suggests another lesson time', 'See the suggested time and accept or decline it here.'],
    declined: ['Your piano lesson request', 'Sorry, Elwira cannot take this booking. The time has been released.'],
    cancelled: ['Your piano lesson booking is cancelled', 'This booking has been cancelled.'],
    confirmed: ['Your piano lesson is confirmed', 'Please read and sign your lesson agreement here. The link works for 7 days.']
  },
  pl: {
    verify: ['Potwierdź prośbę o lekcję fortepianu', 'Kliknij link, aby potwierdzić e-mail i wysłać prośbę do Elwiry. Termin jest zarezerwowany przez 24 godziny.'],
    proposed: ['Elwira proponuje inny termin lekcji', 'Zobacz propozycję i zaakceptuj ją lub odrzuć.'],
    declined: ['Twoja prośba o lekcję fortepianu', 'Niestety Elwira nie może przyjąć tej rezerwacji. Termin został zwolniony.'],
    cancelled: ['Rezerwacja lekcji została anulowana', 'Ta rezerwacja została anulowana.'],
    confirmed: ['Lekcja fortepianu potwierdzona', 'Przeczytaj i podpisz umowę. Link działa przez 7 dni.']
  }
};
export function initBookings(db, makeAgreement, clock = () => new Date(), { verify = false, origin = '', online = false } = {}) {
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
  const columns = db.prepare('PRAGMA table_info(booking_requests)').all().map(c => c.name);
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!columns.includes('duration_per_pupil')) {
      db.exec("ALTER TABLE booking_requests ADD COLUMN duration_per_pupil INTEGER NOT NULL DEFAULT 60");
      db.exec("UPDATE booking_requests SET duration_per_pupil=30 WHERE kind='siblings'");
    }
    if (!columns.includes('estimated_miles')) db.exec('ALTER TABLE booking_requests ADD COLUMN estimated_miles REAL');
    if (!columns.includes('selected_visits')) db.exec('ALTER TABLE booking_requests ADD COLUMN selected_visits TEXT');
    if (!columns.includes('visit_count')) db.exec('ALTER TABLE booking_requests ADD COLUMN visit_count INTEGER');
    if (!columns.includes('learner_type')) db.exec("ALTER TABLE booking_requests ADD COLUMN learner_type TEXT NOT NULL DEFAULT 'guardian'");
    if (!columns.includes('pupil_ages')) db.exec('ALTER TABLE booking_requests ADD COLUMN pupil_ages TEXT');
    if (!columns.includes('pricing_version'))
      db.exec("ALTER TABLE booking_requests ADD COLUMN pricing_version TEXT NOT NULL DEFAULT 'legacy'");
    for (const column of ['link_token', 'proposed_visits', 'proposal_note', 'customer_answer', 'terms_accepted', 'payment', 'paid_at', 'pay_session', 'moved_visits'])
      if (!columns.includes(column)) db.exec('ALTER TABLE booking_requests ADD COLUMN ' + column + ' TEXT');
    if (!columns.includes('cancelled_by')) db.exec('ALTER TABLE booking_requests ADD COLUMN cancelled_by TEXT');
    for (const column of ['card_fee', 'refund_due', 'late_charge'])
      if (!columns.includes(column)) db.exec('ALTER TABLE booking_requests ADD COLUMN ' + column + ' INTEGER');
    db.exec('CREATE TABLE IF NOT EXISTS portal_migrations (name TEXT PRIMARY KEY)');
    if (!db.prepare("SELECT 1 FROM portal_migrations WHERE name='quarter-hour-reservations'").get()) {
      for (const offset of [0.25, 0.5, 0.75])
        db.prepare('INSERT OR IGNORE INTO reserved_slots SELECT visit_date,hour+?,booking_id FROM reserved_slots WHERE hour=CAST(hour AS INTEGER)').run(offset);
      db.prepare('INSERT INTO portal_migrations VALUES (?)').run('quarter-hour-reservations');
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  const request = key => db.prepare('SELECT * FROM booking_requests WHERE id=?').get(text(key, 64));
  const decode = r => ({ ...r, pupils: JSON.parse(r.pupils), slots: JSON.parse(r.slots),
    pupilAges: r.pupil_ages ? JSON.parse(r.pupil_ages) : null });
  const slotsFor = (start, weeks, slots, duration = 60, visitCount = null, minHour = 9) => {
    if (!validDate(start) || !monday(start) || !Number.isInteger(weeks) || weeks < 1 || weeks > 48 ||
      !Array.isArray(slots) || slots.length < 1 || slots.length > 4) fail('Invalid schedule');
    const seen = new Set();
    for (const s of slots) {
      if (!s || !Number.isInteger(s.day) || s.day < 0 || s.day > 4 ||
        typeof s.hour !== 'number' || !Number.isInteger(s.hour * 4) || s.hour < minHour ||
        s.hour + duration / 60 > 19) fail('Invalid weekly slots');
      for (let q = 0; q < duration / 15; q++) {
        const key = s.day + ':' + (s.hour + q / 4);
        if (seen.has(key)) fail('Overlapping weekly slots');
        seen.add(key);
      }
    }
    const result = [];
    for (let w = 0; w < weeks; w++) for (const s of slots)
      result.push({ date: plusDays(start, w * 7 + s.day), hour: s.hour });
    result.sort((a, b) => a.date.localeCompare(b.date) || a.hour - b.hour);
    if (visitCount != null) {
      if (!Number.isInteger(visitCount) || visitCount > 48 || visitCount < 1 || visitCount <= (weeks-1)*slots.length || visitCount > result.length)
        fail('Invalid number of visits');
      return result.slice(0,visitCount);
    }
    if (result.length > 48) fail('Too many visits');
    return result;
  };
  const selectedDates = (values, duration, checkHorizon = false) => {
    if (!Array.isArray(values) || values.length < 1 || values.length > 48) fail('Choose 1 to 48 lessons');
    const seen = new Set(), today = now().date;
    const result = values.map(s => {
      if (!s || !validDate(s.date) || !Number.isFinite(s.hour) || !Number.isInteger(s.hour * 4) ||
        s.hour < (checkHorizon?10:9) || s.hour + duration / 60 > 19 ||
        [0,6].includes(new Date(s.date+'T00:00:00Z').getUTCDay())) fail('Invalid lesson date or time');
      if (checkHorizon && (s.date < today || s.date > plusDays(today,365))) fail('Choose dates within the next year');
      for (let q=0; q<duration/15; q++) {
        const key=s.date+'|'+(s.hour+q/4);
        if (seen.has(key)) fail('Selected lessons overlap');
        seen.add(key);
      }
      return {date:s.date,hour:s.hour};
    });
    return result.sort((a,b)=>a.date.localeCompare(b.date) || a.hour-b.hour);
  };
  const datesFor = (r, item=decode(r)) => r.selected_visits
    ? selectedDates(JSON.parse(r.selected_visits), Number(r.duration_per_pupil)*item.pupils.length)
    : slotsFor(r.start_week,r.weeks,item.slots,Number(r.duration_per_pupil)*item.pupils.length,r.visit_count);
  const future = s => { const n = now(); return s.date > n.date || (s.date === n.date && s.hour > n.hour); };
  const quarters = (s, duration) => Array.from({length:duration / 15}, (_, q) => ({ date:s.date, hour:s.hour + q / 4 }));
  const occupied = (s, duration, own = '') => quarters(s, duration).some(q =>
    Boolean(db.prepare('SELECT 1 FROM reserved_slots WHERE visit_date=? AND hour=? AND booking_id<>?').get(q.date, q.hour, own)));
  const release = key => db.prepare('DELETE FROM reserved_slots WHERE booking_id=?').run(key);
  // A booking holds its times from the moment it is made until it is declined or cancelled.
  const hold = (key, dates, duration) => {
    release(key);
    for (const s of dates) for (const q of quarters(s, duration)) db.prepare('INSERT INTO reserved_slots VALUES (?,?,?)').run(q.date, q.hour, key);
  };
  const byLink = token => /^[a-f0-9]{48}$/.test(token || '') && db.prepare('SELECT * FROM booking_requests WHERE link_token=?').get(token) || fail('Booking not found', 404);
  const visitDuration = (kind, minutes, pupilCount) => {
    const quote = quoteLessons({kind, minutes, pupilCount, visits:1});
    if (!quote || minutes < pricing.minMinutes) fail('Choose a lesson of at least 30 minutes');
    return quote.duration;
  };
  const pageLink = (r, token = r.link_token) => origin + '/portal/request?lang=' + r.language + '#token=' + token;
  const mailFor = (r, kind, link, extra = '') => {
    const [subject, line] = emails[r.language === 'pl' ? 'pl' : 'en'][kind];
    return { to: r.email, subject, text: line + (link ? '\n\n' + link : '') + extra + '\n\nElwira Kitala · piano', link };
  };
  const cancelLine = r => r.link_token ? '\n\n' + (r.language === 'pl'
    ? 'Bezpłatne odwołanie do 24 godzin przed lekcją:' : 'Cancel free up to 24 hours before a lesson:') + '\n' + pageLink(r) : '';
  // Lessons plus estimated travel, in pence. Moving a lesson keeps the number of lessons, so the sum does not change.
  const amountDue = (r, visits) => quoteLessons({kind:r.kind, minutes:r.duration_per_pupil, pupilCount:JSON.parse(r.pupils).length,
    visits, version:r.pricing_version}).total + Math.round((r.estimated_miles || 0) * 50) * visits;
  const money = r => ({ payment: r.payment === 'online' ? 'online' : 'person', paid: Boolean(r.paid_at), amount: amountDue(r, datesFor(r).length) });
  // What cancelling now would mean. Only lessons with enough notice are free or refundable; the customer
  // loses Stripe's card fee, which is not returned to Elwira. When Elwira cancels, nothing is kept back.
  const cancellation = (r, byElwira = false) => {
    const dates = datesFor(r), ahead = dates.filter(future), amount = amountDue(r, dates.length);
    const late = byElwira ? 0 : ahead.filter(s => startsAt(s) - clock().getTime() < noticeHours * 3600000).length;
    const free = ahead.length - late, share = n => Math.round(amount * n / dates.length);
    const kept = dates.length - free, owed = byElwira ? share(kept) : kept ? amountDue(r, kept) : 0;
    const fee = byElwira || !r.paid_at ? 0 : r.card_fee;
    // Pay in person: lessons already taken were paid at the booked rate.
    return { free, late, upcoming: ahead.length, charge: r.paid_at || !free && !late ? 0 : Math.max(0, owed - share(dates.length - ahead.length)),
      refund: r.paid_at && free ? Math.max(0, amount - owed - (fee || 0)) : 0, fee: free ? fee : 0 };
  };
  const cancellable = r => ['requested', 'proposed', 'confirmed'].includes(r.status) && datesFor(r).some(future);
  const payable = token => {
    const r = byLink(token);
    if (r.payment !== 'online' || r.paid_at || !['requested', 'proposed', 'confirmed'].includes(r.status)) fail('There is nothing to pay online', 409);
    return { id: r.id, amount: money(r).amount, email: r.email, language: r.language, back: pageLink(r), session: r.pay_session };
  };
  const setSession = (key, session) => db.prepare('UPDATE booking_requests SET pay_session=? WHERE id=?').run(session, key);
  const markPaid = (key, fee = null) => db.prepare('UPDATE booking_requests SET paid_at=?, card_fee=? WHERE id=? AND paid_at IS NULL').run(clock().toISOString(), fee, key);
  const unpaid = () => db.prepare('SELECT * FROM booking_requests WHERE pay_session IS NOT NULL AND paid_at IS NULL').all()
    .map(r => ({ id: r.id, session: r.pay_session, amount: money(r).amount, link: r.link_token }));
  // A request nobody confirmed by email gives its time back.
  const expire = () => {
    const before = new Date(clock().getTime() - holdHours * 3600000).toISOString();
    for (const r of db.prepare("SELECT id FROM booking_requests WHERE status='unverified' AND created_at<?").all(before)) {
      release(r.id);
      db.prepare("UPDATE booking_requests SET status='expired' WHERE id=?").run(r.id);
    }
  };
  const durationFor = r => Number(r.duration_per_pupil) * JSON.parse(r.pupils).length;
  const transaction = fn => {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (e) { db.exec('ROLLBACK'); throw e; }
  };
  // Each lesson can be moved once by the customer, and only with the same notice as a free cancellation.
  const slotKey = s => s.date + '|' + s.hour;
  const notice = s => startsAt(s) - clock().getTime() >= noticeHours * 3600000;
  const movable = (r, s) => ['requested', 'confirmed'].includes(r.status) && notice(s) && !JSON.parse(r.moved_visits || '[]').includes(slotKey(s));
  const moveVisit = b => transaction(() => {
    const r = byLink(b.token), dates = datesFor(r), duration = durationFor(r);
    const at = dates.findIndex(s => s.date === b.from?.date && s.hour === b.from?.hour);
    if (at < 0 || !movable(r, dates[at])) fail('This lesson can no longer be moved here. Please contact Elwira.', 409);
    const to = selectedDates([b.to], duration, true)[0];
    if (slotKey(to) === slotKey(dates[at])) fail('Choose a different time');
    if (!notice(to) || occupied(to, duration, r.id)) fail('A selected time is no longer available', 409);
    // Checked as a set so the new time cannot overlap the customer's other lessons.
    const next = selectedDates(dates.map((s, i) => i === at ? to : s), duration);
    const startWeek = plusDays(next[0].date, -((new Date(next[0].date + 'T00:00:00Z').getUTCDay() + 6) % 7));
    const span = Math.floor((Date.parse(next.at(-1).date) - Date.parse(startWeek)) / 86400000 / 7) + 1;
    db.prepare("UPDATE booking_requests SET selected_visits=?, visit_count=?, start_week=?, weeks=?, slots='[]', moved_visits=? WHERE id=?")
      .run(JSON.stringify(next), next.length, startWeek, span, JSON.stringify([...JSON.parse(r.moved_visits || '[]'), slotKey(to)]), r.id);
    hold(r.id, next, duration);
    let invite = null;
    if (r.agreement_input) {
      const input = { ...JSON.parse(r.agreement_input), dates: next, firstDate: next[0].date,
        schedule: next.map(s => s.date + ' ' + formatHour(s.hour) + ' UK').join('\n') };
      db.prepare('UPDATE booking_requests SET agreement_input=? WHERE id=?').run(JSON.stringify(input), r.id);
      // An unsigned agreement still shows the old time, so it is replaced.
      if (!db.prepare('SELECT signed_at FROM agreements WHERE id=?').get(r.agreement_id)?.signed_at) {
        db.prepare('UPDATE agreements SET revoked_at=? WHERE id=?').run(clock().toISOString(), r.agreement_id);
        const agreement = makeAgreement(input);
        db.prepare('UPDATE booking_requests SET agreement_id=? WHERE id=?').run(agreement.id, r.id);
        invite = agreement.invite;
      }
    }
    const pl = r.language === 'pl';
    const text = (pl ? 'Lekcja przeniesiona z ' : 'Your lesson has moved from ') + b.from.date + ' ' + formatHour(b.from.hour) +
      (pl ? ' na ' : ' to ') + to.date + ' ' + formatHour(to.hour) + '.' +
      (invite ? '\n\n' + (pl ? 'Podpisz zaktualizowaną umowę:' : 'Please sign the updated agreement:') + '\n' + origin + '/portal/sign#token=' + invite : '');
    return { moved: true, ...(verify ? { mail: { to: r.email, subject: pl ? 'Nowy termin lekcji' : 'Your lesson time has changed',
      text: text + '\n\n' + pageLink(r) + '\n\nElwira Kitala · piano', link: pageLink(r) } } : {}) };
  });
  const publicAction = (action, b) => {
    expire();
    if (action === 'verify') {
      const r = byLink(b.token);
      if (r.status === 'unverified') db.prepare("UPDATE booking_requests SET status='requested' WHERE id=?").run(r.id);
      return { status: r.status === 'unverified' ? 'requested' : r.status, email: r.email, first: r.status === 'unverified' };
    }
    if (action === 'availability') {
      if (b.from != null || b.to != null) {
        if (!validDate(b.from) || !validDate(b.to) || b.to < b.from ||
          (Date.parse(b.to)-Date.parse(b.from))/86400000 > 41) fail('Choose a date range of up to 42 days');
        const duration=visitDuration(b.kind || 'individual',Number(b.minutes || 60),b.pupilCount == null ? undefined : Number(b.pupilCount));
        const today=now().date, last=plusDays(today,365);
        const reserved=new Set(db.prepare('SELECT visit_date,hour FROM reserved_slots WHERE visit_date>=? AND visit_date<=?')
          .all(b.from,b.to).map(r=>r.visit_date+'|'+r.hour));
        const days={};
        for(let date=b.from; date<=b.to; date=plusDays(date,1)) {
          if(date<today || date>last || [0,6].includes(new Date(date+'T00:00:00Z').getUTCDay())) continue;
          const times=[];
          for(let q=40;q<76;q++) {
            const hour=q/4, slot={date,hour};
            if(hour+duration/60<=19 && future(slot) &&
              quarters(slot,duration).every(v=>!reserved.has(v.date+'|'+v.hour))) times.push(hour);
          }
          if(times.length) days[date]=times;
        }
        return {days};
      }
      if (!validDate(b.start) || !monday(b.start)) fail('Choose a Monday');
      const weeks = b.weeks == null ? 1 : Number(b.weeks);
      if (!Number.isInteger(weeks) || weeks < 1 || weeks > 48) fail('Invalid number of weeks');
      const duration = visitDuration(b.kind || 'individual', Number(b.minutes || 60), b.pupilCount == null ? undefined : Number(b.pupilCount));
      const available = [];
      const end=plusDays(b.start,weeks*7);
      const reserved=new Set(db.prepare('SELECT visit_date,hour FROM reserved_slots WHERE visit_date>=? AND visit_date<?')
        .all(b.start,end).map(r=>r.visit_date+'|'+r.hour));
      const free=s=>quarters(s,duration).every(q=>!reserved.has(q.date+'|'+q.hour));
      for (let day = 0; day < 5; day++) for (let quarter = 40; quarter < 76; quarter++) {
        const hour = quarter / 4;
        if (hour + duration / 60 > 19) continue;
        const s = { date: plusDays(b.start, day), hour };
        if (Array.from({length: weeks}, (_, w) => ({date: plusDays(s.date, w * 7), hour}))
          .every(v => future(v) && free(v))) available.push({ day, hour });
      }
      return { available };
    }
    if (action === 'request-status') {
      const r = byLink(b.token);
      return { status: r.status, language: r.language, visits: datesFor(r), answer: r.customer_answer, ...money(r),
        cancel: cancellable(r) ? cancellation(r) : null, refund: r.refund_due, charge: r.late_charge,
        movable: datesFor(r).map(s => movable(r, s)), kind: r.kind, minutes: r.duration_per_pupil,
        // For "Book again": the holder of this private link gets their own details back.
        again: { recipient: r.learner_type === 'adult' ? 'adult' : 'guardian', pupils: JSON.parse(r.pupils),
          ages: r.pupil_ages ? JSON.parse(r.pupil_ages) : [], customer: r.customer, email: r.email, area: r.area, miles: r.estimated_miles },
        proposed: r.status === 'proposed' ? JSON.parse(r.proposed_visits) : null, note: r.status === 'proposed' ? r.proposal_note : null };
    }
    if (action === 'move-visit') return moveVisit(b);
    if (action === 'cancel-request') {
      return transaction(() => {
        const r = byLink(b.token);
        if (!cancellable(r)) fail('This booking can no longer be cancelled here', 409);
        const due = cancellation(r);
        release(r.id);
        db.prepare("UPDATE booking_requests SET status='cancelled', cancelled_by='customer', refund_due=?, late_charge=? WHERE id=?")
          .run(due.refund, due.charge, r.id);
        if (r.agreement_id) db.prepare('UPDATE agreements SET revoked_at=? WHERE id=? AND signed_at IS NULL').run(clock().toISOString(), r.agreement_id);
        return { status: 'cancelled', refund: due.refund, charge: due.charge, ...(verify ? { mail: mailFor(r, 'cancelled') } : {}) };
      });
    }
    if (action === 'answer-proposal') {
      return transaction(() => {
        const r = byLink(b.token);
        if (r.status !== 'proposed') fail('There is no new time to answer', 409);
        if (b.accept !== true) {
          release(r.id);
          db.prepare("UPDATE booking_requests SET status='declined', customer_answer='declined' WHERE id=?").run(r.id);
          return { status: 'declined' };
        }
        const dates = JSON.parse(r.proposed_visits), duration = durationFor(r);
        if (dates.some(s => !future(s) || occupied(s, duration, r.id))) fail('A suggested time has passed', 409);
        const first = dates[0].date, startWeek = plusDays(first, -((new Date(first + 'T00:00:00Z').getUTCDay() + 6) % 7));
        const span = Math.floor((Date.parse(dates.at(-1).date) - Date.parse(startWeek)) / 86400000 / 7) + 1;
        db.prepare("UPDATE booking_requests SET status='requested', customer_answer='accepted', selected_visits=?, visit_count=?, start_week=?, weeks=?, slots='[]' WHERE id=?")
          .run(r.proposed_visits, dates.length, startWeek, span, r.id);
        return { status: 'requested' };
      });
    }
    if (action !== 'request') return null;
    const customer = text(b.customer), contact = text(b.email), area = text(b.area, 100);
    if (!isEstimatedMiles(b.estimatedMiles)) fail('Invalid estimated travel');
    const kind = text(b.kind), language = b.language === 'pl' ? 'pl' : 'en';
    const learnerType = b.learnerType === 'adult' && kind === 'individual' ? 'adult' : 'guardian';
    const pupils = learnerType === 'adult' ? [customer] : Array.isArray(b.pupils) ? b.pupils.map(p => text(p, 80)) : [];
    const ages = pupilAges(b.pupilAges, pupils.length, learnerType);
    const weeks = Number(b.weeks), slots = b.slots;
    if (!customer || !email(contact) || !area || !['individual', 'siblings'].includes(kind) ||
      (kind === 'individual' ? pupils.length !== 1 : pupils.length < 2 || pupils.length > 4) || pupils.some(p => !p) ||
      new Set(pupils.map(p => p.toLowerCase())).size !== pupils.length || b.consent !== true) fail('Complete the request details');
    if (verify && db.prepare("SELECT COUNT(*) n FROM booking_requests WHERE status='unverified' AND lower(email)=lower(?)").get(contact).n >= 3)
      fail('Check your email first: you already have requests waiting to be confirmed', 429);
    const minutes = Number(b.minutes ?? (kind === 'siblings' ? 30 : 60));
    const payment = b.payment === 'online' ? 'online' : 'person';
    if (payment === 'online' && !online) fail('Online payment is not available. Choose payment in person.');
    const duration = visitDuration(kind, minutes, pupils.length);
    const explicit=b.visits != null;
    const visitCount=b.visitCount == null ? null : Number(b.visitCount);
    const visits = explicit ? selectedDates(b.visits,duration,true) : slotsFor(b.start, weeks, slots, duration, visitCount, 10);
    if (visits.some(s => !future(s) || occupied(s, duration))) fail('A selected time is no longer available', 409);
    if (!explicit && b.start > plusDays(now().date, 365)) fail('Choose a start within one year');
    const key = id(), link = id();
    const first=visits[0].date, firstDay=new Date(first+'T00:00:00Z').getUTCDay();
    const startWeek=explicit ? plusDays(first,-((firstDay+6)%7)) : b.start;
    const span=explicit ? Math.floor((Date.parse(visits.at(-1).date)-Date.parse(startWeek))/86400000/7)+1 : weeks;
    transaction(() => {
    if (visits.some(s => occupied(s, duration))) fail('A selected time is no longer available', 409);
    db.prepare('INSERT INTO booking_requests (id,customer,email,area,pupils,kind,language,start_week,weeks,slots,status,created_at,duration_per_pupil,pricing_version,learner_type,visit_count,selected_visits,estimated_miles,pupil_ages) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(key, customer, contact, area, JSON.stringify(pupils), kind, language, startWeek, span, JSON.stringify(explicit?[]:slots), verify ? 'unverified' : 'requested', clock().toISOString(), minutes, pricing.version, learnerType, explicit?visits.length:visitCount, explicit?JSON.stringify(visits):null, b.estimatedMiles??null, ages?JSON.stringify(ages):null);
    db.prepare('UPDATE booking_requests SET link_token=?, terms_accepted=?, payment=? WHERE id=?').run(link, clock().toISOString(), payment, key);
    hold(key, visits, duration);
    });
    const done = { id: key, visits: visits.length, lessonTotal: quoteLessons({kind, minutes, pupilCount:pupils.length, visits:visits.length}).total / 100 };
    if (!verify) return { ...done, link };
    return { ...done, mail: mailFor({ email: contact, language }, 'verify', pageLink({ language }, link)) };
  };
  // A request whose email could not be sent must not keep its time.
  const abandon = key => { release(key); db.prepare("DELETE FROM booking_requests WHERE id=? AND status='unverified'").run(text(key, 64)); };
  const ownerAction = (action, b) => {
    expire();
    if (action === 'booking-list') {
      const bookings = db.prepare("SELECT b.*, a.signed_at FROM booking_requests b LEFT JOIN agreements a ON a.id=b.agreement_id WHERE b.status NOT IN ('unverified','expired') ORDER BY b.created_at DESC").all().map(r => {
        const item = decode(r); return { ...item, visits: datesFor(r,item), ...money(r) };
      });
      const visits = db.prepare('SELECT * FROM teaching_visits ORDER BY visit_date DESC').all().map(v => ({
        ...v, pupils: db.prepare('SELECT * FROM pupil_progress WHERE visit_id=? ORDER BY pupil_index').all(v.id)
      }));
      return { bookings, visits };
    }
    if (!['confirm-booking', 'propose-booking', 'decline-booking', 'cancel-booking', 'replace-invite', 'record-visit'].includes(action)) return null;
    return transaction(() => {
      const r = request(b.id);
      if (!r) fail('Booking not found', 404);
      const item = decode(r), duration = durationFor(r), dates = datesFor(r,item);
      if (action === 'decline-booking') {
        if (!['requested', 'proposed'].includes(r.status)) fail('Request is no longer pending', 409);
        release(r.id);
        db.prepare("UPDATE booking_requests SET status='declined', refund_due=? WHERE id=?").run(r.paid_at ? amountDue(r, dates.length) : 0, r.id);
        return { ok: true, ...(verify ? { mail: mailFor(r, 'declined') } : {}) };
      }
      if (action === 'propose-booking') {
        if (!['requested', 'proposed'].includes(r.status)) fail('Request is no longer pending', 409);
        const proposed = selectedDates(b.visits, duration, true);
        if (proposed.length !== dates.length) fail('Suggest the same number of lessons');
        if (proposed.some(s => !future(s) || occupied(s, duration, r.id))) fail('A suggested time is already taken or has passed', 409);
        const link = r.link_token || id();
        hold(r.id, proposed, duration);
        db.prepare("UPDATE booking_requests SET status='proposed', customer_answer=NULL, proposed_visits=?, proposal_note=?, link_token=? WHERE id=?")
          .run(JSON.stringify(proposed), text(b.note, 500), link, r.id);
        return { link, ...(verify ? { mail: mailFor(r, 'proposed', pageLink(r, link)) } : {}) };
      }
      if (action === 'cancel-booking') {
        if (r.status !== 'confirmed') fail('Booking is not confirmed', 409);
        db.prepare("UPDATE booking_requests SET status='cancelled', cancelled_by='tutor', refund_due=?, late_charge=0 WHERE id=?")
          .run(cancellation(r, true).refund, r.id);
        release(r.id);
        db.prepare('UPDATE agreements SET revoked_at=? WHERE id=? AND signed_at IS NULL').run(new Date().toISOString(), r.agreement_id);
        return { ok: true, ...(verify ? { mail: mailFor(r, 'cancelled') } : {}) };
      }
      if (action === 'confirm-booking') {
        if (r.status !== 'requested' || dates.some(s => !future(s) || occupied(s, duration, r.id))) fail('Booking conflicts with a reserved or past time', 409);
        const miles = Number(b.miles);
        if (b.miles == null || b.miles === '' || !Number.isFinite(miles) || miles < 0 || miles > 30 || Math.abs(miles * 100 - Math.round(miles * 100)) > 0.00001)
          fail('Enter billable miles from 0 to 30');
        const quote = quoteLessons({kind:r.kind, minutes:r.duration_per_pupil, pupilCount:item.pupils.length, visits:dates.length, version:r.pricing_version});
        if (!quote) fail('Invalid saved pricing');
        const travelPence = Math.round(miles * 50), feePence = quote.perVisit;
        const schedule = dates.map(s => s.date + ' ' + formatHour(s.hour) + ' UK').join('\n');
        const input = {
          customer: r.customer, email: r.email, guardian: r.learner_type !== 'adult', tutor: text(b.tutor),
          businessAddress: text(b.businessAddress, 500), businessEmail: text(b.businessEmail),
          location: text(b.location, 500), firstDate: dates[0].date, schedule,
          duration, pricing: quote, minutesPerPupil:r.duration_per_pupil, fee: feePence / 100, travel: travelPence / 100,
          total: (feePence + travelPence) * dates.length / 100,
          payment: text(b.payment, 500), cancellation: text(b.cancellation, 500), supervision: text(b.supervision, 500),
          language: r.language, kind: r.kind, pupils: item.pupils, dates, billableMiles: miles,
        };
        if (input.guardian && b.guardian !== true) fail('Confirm the parent or guardian arrangement');
        const agreement = makeAgreement(input);
        hold(r.id, dates, duration);
        db.prepare("UPDATE booking_requests SET status='confirmed', agreement_id=?, agreement_input=? WHERE id=?")
          .run(agreement.id, JSON.stringify(input), r.id);
        return { ...agreement, total: input.total, ...(verify ? { mail: mailFor(r, 'confirmed', origin + '/portal/sign#token=' + agreement.invite, cancelLine(r)) } : {}) };
      }
      if (action === 'replace-invite') {
        if (r.status !== 'confirmed') fail('Booking is not confirmed', 409);
        const old = db.prepare('SELECT signed_at FROM agreements WHERE id=?').get(r.agreement_id);
        if (!old || old.signed_at) fail('Signed agreements cannot be replaced', 409);
        db.prepare('UPDATE agreements SET revoked_at=? WHERE id=?').run(new Date().toISOString(), r.agreement_id);
        const agreement = makeAgreement(JSON.parse(r.agreement_input));
        db.prepare('UPDATE booking_requests SET agreement_id=? WHERE id=?').run(agreement.id, r.id);
        return { ...agreement, ...(verify ? { mail: mailFor(r, 'confirmed', origin + '/portal/sign#token=' + agreement.invite, cancelLine(r)) } : {}) };
      }
      if (r.status !== 'confirmed' || !db.prepare('SELECT signed_at FROM agreements WHERE id=?').get(r.agreement_id)?.signed_at)
        fail('A confirmed, signed booking is required');
      const date = text(b.date, 10), hour = Number(b.hour);
      if (!validDate(date) || date > now().date || !dates.some(s => s.date === date && s.hour === hour) ||
        (date === now().date && hour + duration / 60 > now().hour)) fail('Choose a scheduled date that has taken place');
      if (db.prepare('SELECT 1 FROM teaching_visits WHERE booking_id=? AND visit_date=? AND hour=?').get(r.id, date, hour)) fail('Visit already recorded', 409);
      if (!Array.isArray(b.pupils) || b.pupils.length !== item.pupils.length) fail('Enter each pupil’s attendance');
      const entries = b.pupils.map(p => ({ minutes: Number(p.minutes), progress: text(p.progress, 1000) }));
      if (entries.some(p => !Number.isInteger(p.minutes) || p.minutes < 0 || p.minutes > r.duration_per_pupil || (p.minutes > 0 && !p.progress)))
        fail('Enter valid minutes and progress');
      const minutes = entries.reduce((n, p) => n + p.minutes, 0);
      if (minutes < 1 || minutes > duration) fail('Teaching time exceeds the booked duration');
      const key = id();
      db.prepare('INSERT INTO teaching_visits VALUES (?,?,?,?,?,?)').run(key, r.id, date, hour, minutes, new Date().toISOString());
      entries.forEach((p, i) => db.prepare('INSERT INTO pupil_progress VALUES (?,?,?,?)').run(key, i, p.minutes, p.progress));
      return { ok: true };
    });
  };
  return { publicAction, ownerAction, abandon, payable, setSession, markPaid, unpaid };
}
