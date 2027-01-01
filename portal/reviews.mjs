import { randomBytes, createHash } from 'node:crypto';

const hash = s => createHash('sha256').update(s).digest('hex');
const token = () => randomBytes(32).toString('hex');
const text = (v,n) => typeof v==='string' ? v.trim().slice(0,n) : '';
const fail = (message,status=400) => {throw Object.assign(new Error(message),{status});};

export function initReviews(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS lesson_reviews (
    booking_id TEXT PRIMARY KEY REFERENCES booking_requests(id),
    invite_hash TEXT UNIQUE, expires_at TEXT, payment_checked_by TEXT NOT NULL,
    payment_checked_at TEXT NOT NULL, provider TEXT, subject TEXT, display_name TEXT,
    rating INTEGER CHECK(rating BETWEEN 1 AND 5), comment TEXT, submitted_at TEXT,
    status TEXT NOT NULL DEFAULT 'invited' CHECK(status IN ('invited','pending','published','rejected')),
    moderated_at TEXT, moderated_by TEXT
  )`);
  const now=()=>new Date().toISOString();
  const eligible = id => db.prepare(`SELECT b.id,b.customer FROM booking_requests b
    JOIN agreements a ON a.id=b.agreement_id
    WHERE b.id=? AND b.status='confirmed' AND a.signed_at IS NOT NULL AND a.revoked_at IS NULL
      AND EXISTS(SELECT 1 FROM teaching_visits v WHERE v.booking_id=b.id)`).get(id);
  const publicAction = (action,body,identity) => {
    if (action==='reviews-public') return {reviews:db.prepare(`SELECT display_name,rating,comment,submitted_at
      FROM lesson_reviews WHERE status='published' ORDER BY moderated_at DESC LIMIT 50`).all()};
    if (action!=='review-submit') return null;
    if (!identity) fail('Sign in to submit your review',401);
    const invite=text(body.invite,64), name=text(body.name,60), comment=text(body.comment,1500), rating=Number(body.rating);
    if (!/^[a-f0-9]{64}$/.test(invite) || !name || !comment || !Number.isInteger(rating) ||
      rating<1 || rating>5 || body.consent!==true) fail('Complete the review and consent to publication');
    const row=db.prepare('SELECT * FROM lesson_reviews WHERE invite_hash=? AND status=\'invited\'').get(hash(invite));
    if (!row || row.expires_at<=now() || !eligible(row.booking_id)) fail('Review invitation is invalid or expired',404);
    const result=db.prepare(`UPDATE lesson_reviews SET invite_hash=NULL,provider=?,subject=?,display_name=?,
      rating=?,comment=?,submitted_at=?,status='pending' WHERE booking_id=? AND status='invited'`)
      .run(identity.provider,identity.subject,name,rating,comment,now(),row.booking_id);
    if (!result.changes) fail('Invitation already used',409);
    return {ok:true};
  };
  const ownerAction = (action,body,owner) => {
    if (action==='review-owner-list') {
      const candidates=db.prepare(`SELECT b.id,b.customer,r.status FROM booking_requests b
        JOIN agreements a ON a.id=b.agreement_id LEFT JOIN lesson_reviews r ON r.booking_id=b.id
        WHERE b.status='confirmed' AND a.signed_at IS NOT NULL AND a.revoked_at IS NULL
          AND EXISTS(SELECT 1 FROM teaching_visits v WHERE v.booking_id=b.id)
        ORDER BY b.created_at DESC`).all();
      const reviews=db.prepare(`SELECT booking_id,display_name,rating,comment,status,submitted_at
        FROM lesson_reviews WHERE status!='invited' ORDER BY submitted_at DESC`).all();
      return {candidates,reviews};
    }
    if (action==='review-invite') {
      const id=text(body.id,64);
      if (body.paid!==true || !eligible(id)) fail('Confirm payment for a completed lesson first');
      const existing=db.prepare('SELECT status FROM lesson_reviews WHERE booking_id=?').get(id);
      if (existing && existing.status!=='invited') fail('A review has already been submitted',409);
      const raw=token(), expires=new Date(Date.now()+30*86400000).toISOString();
      db.prepare(`INSERT INTO lesson_reviews (booking_id,invite_hash,expires_at,payment_checked_by,payment_checked_at)
        VALUES (?,?,?,?,?) ON CONFLICT(booking_id) DO UPDATE SET invite_hash=excluded.invite_hash,
        expires_at=excluded.expires_at,payment_checked_by=excluded.payment_checked_by,payment_checked_at=excluded.payment_checked_at`)
        .run(id,hash(raw),expires,owner.email,now());
      return {invite:raw};
    }
    if (action==='review-moderate') {
      if (!['published','rejected'].includes(body.status)) fail('Choose a moderation action');
      const result=db.prepare(`UPDATE lesson_reviews SET status=?,moderated_at=?,moderated_by=?
        WHERE booking_id=? AND status='pending'`).run(body.status,now(),owner.email,text(body.id,64));
      if (!result.changes) fail('Review is not awaiting moderation',409);
      return {ok:true};
    }
    return null;
  };
  return {publicAction,ownerAction};
}
