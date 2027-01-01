import { randomBytes, createHash } from 'node:crypto';
import { pricing, quoteLessons, isEstimatedMiles } from './pricing.mjs';
import { pupilAges } from './pupil-ages.mjs';

const token = () => randomBytes(32).toString('hex');
const hash = value => createHash('sha256').update(value).digest('hex');
const text = (v, n=200) => typeof v === 'string' ? v.trim().slice(0,n) : '';
const fail = (message, status=400) => { throw Object.assign(new Error(message), {status}); };
const ukDate = date => {
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day;
};
// Calendar months use the last day of the target month when the anniversary is absent.
const nextMonth = date => {
  const [y,m,d]=date.split('-').map(Number);
  const last=new Date(Date.UTC(y,m+1,0)).getUTCDate();
  return new Date(Date.UTC(y,m,Math.min(d,last))).toISOString().slice(0,10);
};

export function initMemberships(db, clock=()=>new Date()) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS memberships (
      id TEXT PRIMARY KEY, customer TEXT NOT NULL, email TEXT NOT NULL, area TEXT NOT NULL,
      pupils TEXT NOT NULL, kind TEXT NOT NULL, minutes INTEGER NOT NULL, learner_type TEXT NOT NULL,
      language TEXT NOT NULL, pricing_version TEXT NOT NULL, status TEXT NOT NULL,
      token_hash TEXT UNIQUE, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS membership_periods (
      id TEXT PRIMARY KEY, membership_id TEXT NOT NULL REFERENCES memberships(id),
      starts TEXT NOT NULL, ends TEXT NOT NULL, credits INTEGER NOT NULL CHECK(credits=4),
      total_pence INTEGER NOT NULL, paid_at TEXT NOT NULL, UNIQUE(membership_id,starts)
    );
    CREATE TABLE IF NOT EXISTS membership_redemptions (
      booking_id TEXT PRIMARY KEY REFERENCES booking_requests(id),
      period_id TEXT NOT NULL REFERENCES membership_periods(id), restored_at TEXT
    );
  `);
  if (!db.prepare('PRAGMA table_info(memberships)').all().some(c => c.name === 'estimated_miles'))
    db.exec('ALTER TABLE memberships ADD COLUMN estimated_miles REAL');
  if (!db.prepare('PRAGMA table_info(memberships)').all().some(c => c.name === 'pupil_ages'))
    db.exec('ALTER TABLE memberships ADD COLUMN pupil_ages TEXT');
  const today=()=>ukDate(clock());
  const stamp=()=>clock().toISOString();
  const transaction=fn=>{ db.exec('BEGIN IMMEDIATE'); try {const r=fn(); db.exec('COMMIT');return r;} catch(e){db.exec('ROLLBACK');throw e;} };
  const get=id=>db.prepare('SELECT * FROM memberships WHERE id=?').get(text(id,64));
  const byToken=raw=>{
    if(typeof raw!=='string' || !/^[a-f0-9]{64}$/.test(raw)) fail('Membership link is invalid',404);
    const m=db.prepare("SELECT * FROM memberships WHERE token_hash=? AND status='active'").get(hash(raw));
    if(!m) fail('Membership link is invalid',404);
    return m;
  };
  const periods=id=>db.prepare(`SELECT p.*, (SELECT COUNT(*) FROM membership_redemptions r
    WHERE r.period_id=p.id AND r.restored_at IS NULL) AS used FROM membership_periods p
    WHERE membership_id=? ORDER BY starts`).all(id).map(p=>({...p, remaining:p.credits-p.used}));
  const summary=m=>({id:m.id,customer:m.customer,email:m.email,area:m.area,pupils:JSON.parse(m.pupils),
    kind:m.kind,minutes:m.minutes,learnerType:m.learner_type,language:m.language,
    pupilAges:m.pupil_ages?JSON.parse(m.pupil_ages):null,
    status:m.status,pricingVersion:m.pricing_version,estimatedMiles:m.estimated_miles,periods:periods(m.id),
    price:quoteLessons({kind:m.kind,minutes:m.minutes,pupilCount:JSON.parse(m.pupils).length,visits:4,version:m.pricing_version}).total});
  const periodFor=(m,date)=>{
    if(date<today()) fail('Choose a future membership date');
    const p=periods(m.id).find(p=>p.starts<=date && date<p.ends);
    if(!p || p.remaining<1) fail('No membership credit available for this date',409);
    return p;
  };
  const addPeriod=m=>{
    const ps=periods(m.id), date=today();
    if(ps.some(p=>p.starts>date)) fail('A renewal is already scheduled',409);
    const starts=ps.length && ps.at(-1).ends>date ? ps.at(-1).ends : date;
    const ends=nextMonth(starts);
    const total=quoteLessons({kind:m.kind,minutes:m.minutes,pupilCount:JSON.parse(m.pupils).length,visits:4,version:m.pricing_version}).total;
    db.prepare('INSERT INTO membership_periods VALUES (?,?,?,?,?,?,?)').run(token(),m.id,starts,ends,4,total,stamp());
  };
  const publicAction=(action,b)=>{
    if(action==='membership-request') {
      if (!isEstimatedMiles(b.estimatedMiles)) fail('Invalid estimated travel');
      const customer=text(b.customer), email=text(b.email), area=text(b.area,100), kind=text(b.kind),
        minutes=Number(b.minutes), learnerType=b.learnerType==='adult' && kind==='individual' ? 'adult' : 'guardian';
      const pupils=learnerType==='adult' ? [customer] : Array.isArray(b.pupils)?b.pupils.map(p=>text(p,80)):[];
      const ages=pupilAges(b.pupilAges,pupils.length,learnerType);
      if(!customer || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !area || b.consent!==true ||
        !['individual','siblings'].includes(kind) || (kind==='individual'?pupils.length!==1:pupils.length<2 || pupils.length>4) ||
        pupils.some(p=>!p) || new Set(pupils.map(p=>p.toLowerCase())).size!==pupils.length ||
        !quoteLessons({kind,minutes,pupilCount:pupils.length,visits:4})) fail('Complete the membership details');
      const id=token();
      db.prepare('INSERT INTO memberships (id,customer,email,area,pupils,kind,minutes,learner_type,language,pricing_version,status,token_hash,created_at,estimated_miles,pupil_ages) VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL,?,?,?)')
        .run(id,customer,email,area,JSON.stringify(pupils),kind,minutes,learnerType,
          b.language==='pl'?'pl':'en',pricing.version,'requested',stamp(),b.estimatedMiles??null,ages?JSON.stringify(ages):null);
      return {id,price:quoteLessons({kind,minutes,pupilCount:pupils.length,visits:4}).total/100};
    }
    if(action==='membership-read') return summary(byToken(b.token));
    return null;
  };
  const ownerAction=(action,b)=>{
    if(action==='membership-list') return {memberships:db.prepare('SELECT * FROM memberships ORDER BY created_at DESC').all().map(summary)};
    if(!['membership-activate','membership-renew','membership-link'].includes(action)) return null;
    return transaction(()=>{
      const m=get(b.id); if(!m) fail('Membership not found',404);
      if(action==='membership-link') {
        if(m.status!=='active') fail('Activate the membership first');
        const raw=token(); db.prepare('UPDATE memberships SET token_hash=? WHERE id=?').run(hash(raw),m.id);
        return {token:raw};
      }
      if(b.paid!==true) fail('Confirm payment was received');
      if(action==='membership-activate' && m.status!=='requested') fail('Membership already activated',409);
      if(action==='membership-renew' && m.status!=='active') fail('Membership is not active',409);
      addPeriod(m);
      if(action==='membership-activate') db.prepare("UPDATE memberships SET status='active' WHERE id=?").run(m.id);
      return {ok:true};
    });
  };
  const prepareRedemption=(raw,date)=>{
    const m=byToken(raw); const p=periodFor(m,date);
    return {member:m,period:p,details:summary(m)};
  };
  // Called inside the booking confirmation transaction.
  const consume=(membershipId,bookingId,date)=>{
    const m=get(membershipId); if(!m || m.status!=='active') fail('Membership is inactive',409);
    const p=periodFor(m,date);
    db.prepare('INSERT INTO membership_redemptions (booking_id,period_id) VALUES (?,?)').run(bookingId,p.id);
  };
  const restore=bookingId=>db.prepare('UPDATE membership_redemptions SET restored_at=? WHERE booking_id=? AND restored_at IS NULL').run(stamp(),bookingId);
  return {publicAction,ownerAction,prepareRedemption,consume,restore};
}
