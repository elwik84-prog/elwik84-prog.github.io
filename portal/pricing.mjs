// Prices are in pence. Travel is calculated separately for each visit.
export const pricing = Object.freeze({
  version: 'time-volume-v10',
  individualHourly: 3500,
  siblingHourlyPerPupil: 3000,
  durations: [30, 45, 60, 90, 120],
  // Elwira teaches nothing shorter. Older saved quotes may still be shorter, so quoteLessons accepts them.
  minMinutes: 30,
  tiers: [{ visits: 16, percent: 25 }, { visits: 12, percent: 20 }, { visits: 8, percent: 15 }, { visits: 4, percent: 10 }, { visits: 3, percent: 5 }],
});

export function quoteLessons({ kind, minutes, visits, pupilCount, version = pricing.version }) {
  if (!['individual', 'siblings'].includes(kind) || !Number.isInteger(visits) || visits < 1 || visits > 48) return null;
  const pupils = pupilCount ?? (kind === 'siblings' ? 2 : 1);
  if (!Number.isInteger(pupils) || (kind === 'individual' ? pupils !== 1 : pupils < 2 || pupils > 4) ||
    (![pricing.version, 'time-volume-v9', 'time-volume-v8'].includes(version) && pupils > 2)) return null;
  if (version === 'legacy') {
    const basePerVisit = kind === 'siblings' ? 5000 : 4000;
    return { version, minutesPerPupil: kind === 'siblings' ? 30 : 60, duration: 60, pupils,
      standardPerVisit: basePerVisit, siblingSavingPerVisit: 0, basePerVisit, percent: 0,
      recurringSavingPerVisit: 0, perVisit: basePerVisit, total: basePerVisit * visits, visits };
  }
  const validMinutes=[pricing.version, 'time-volume-v9', 'time-volume-v8'].includes(version)
    ? Number.isInteger(minutes) && minutes>=15 && minutes<=120 && minutes%5===0 && (minutes*pupils)%15===0
    : [30,45,60].includes(minutes);
  if (![pricing.version, 'time-volume-v9', 'time-volume-v8', 'time-volume-v7', 'time-volume-v6', 'time-volume-v5', 'time-volume-v4', 'time-volume-v3', 'time-volume-v2'].includes(version) || !validMinutes) return null;
  const individualHourly = [pricing.version, 'time-volume-v9'].includes(version) ? pricing.individualHourly :
    ['time-volume-v8', 'time-volume-v7', 'time-volume-v6', 'time-volume-v5'].includes(version) ? 3000 : 4000;
  const siblingHourly = version === pricing.version ? pricing.siblingHourlyPerPupil :
    ['time-volume-v9', 'time-volume-v8', 'time-volume-v7', 'time-volume-v6'].includes(version) ? 2500 :
    version === 'time-volume-v5' ? 2250 : version === 'time-volume-v2' ? 3500 : 3000;
  const standardPerVisit = Math.round(individualHourly * minutes * pupils / 60);
  const basePerVisit = Math.round((kind === 'siblings' ? siblingHourly : individualHourly) * minutes * pupils / 60);
  const tiers = [pricing.version, 'time-volume-v9', 'time-volume-v8', 'time-volume-v7'].includes(version) ? pricing.tiers : [
    ...(['time-volume-v7', 'time-volume-v6', 'time-volume-v5', 'time-volume-v4'].includes(version)
      ? [{visits:16,percent:25},{visits:12,percent:20},{visits:8,percent:15},{visits:4,percent:10}]
      : [{visits:8,percent:10},{visits:4,percent:5}])
  ];
  const percent = tiers.find(t => visits >= t.visits)?.percent || 0;
  const perVisit = Math.round(basePerVisit * (100 - percent) / 100);
  return { version, minutesPerPupil: minutes, duration: minutes * pupils, pupils, standardPerVisit,
    siblingSavingPerVisit: standardPerVisit - basePerVisit, basePerVisit, percent,
    recurringSavingPerVisit: basePerVisit - perVisit, perVisit, total: perVisit * visits, visits };
}
export const money = pence => '£' + (pence / 100).toFixed(2);
// Keep the review concise when a discount does not apply.
export function reviewPriceRows(quote) {
  if (!quote || !(quote.siblingSavingPerVisit > 0 || quote.recurringSavingPerVisit > 0)) return [];
  return [
    ['base', quote.standardPerVisit],
    ...(quote.siblingSavingPerVisit > 0 ? [['siblingSaving', -quote.siblingSavingPerVisit]] : []),
    ...(quote.recurringSavingPerVisit > 0 ? [['recurring', -quote.recurringSavingPerVisit]] : []),
    ['perVisit', quote.perVisit],
  ];
}
export const formatHour = hour => String(Math.floor(hour)).padStart(2, '0') + ':' +
  String(Math.round((hour % 1) * 60)).padStart(2, '0');

// Only these public selections may cross from the calculator to the portal.
export function calculatorSelection(params) {
  const get = key => params instanceof URLSearchParams ? params.get(key) : params?.[key];
  const number = (key, fallback) => {
    const raw = get(key);
    return raw == null || raw === '' || !/^\d+(\.\d+)?$/.test(String(raw)) ? fallback : Number(raw);
  };
  const plan = ['single', 'bundle'].includes(get('plan')) ? get('plan') : 'single';
  const pupils = number('pupils', 1);
  const count = number('visits', plan === 'bundle' ? 3 : 1);
  const minutes = number('minutes', 60);
  const miles = number('miles', null);
  const validPupils = Number.isInteger(pupils) && pupils >= 1 && pupils <= 4 ? pupils : 1;
  const kind = validPupils === 1 ? 'individual' : 'siblings';
  const validMinutes = minutes >= pricing.minMinutes && quoteLessons({kind, pupilCount:validPupils, minutes, visits:1}) ? minutes : 60;
  const visits = plan === 'single' ? 1 :
    Number.isInteger(count) && count >= 3 && count <= 48 ? count : 3;
  return {plan, pupils:validPupils, minutes:validMinutes, visits,
    miles:isEstimatedMiles(miles) ? miles : null};
}

export function isEstimatedMiles(value) {
  return value == null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 30 &&
    Math.abs(value * 100 - Math.round(value * 100)) < 0.00001);
}

export function calculatorQuote(selection) {
  const s = calculatorSelection(selection);
  const quote = quoteLessons({kind:s.pupils === 1 ? 'individual' : 'siblings',
    pupilCount:s.pupils, minutes:s.minutes, visits:s.visits});
  const travelPerVisit = s.miles == null ? 0 : Math.round(s.miles * 50);
  return {...quote, travelPerVisit, travelTotal:travelPerVisit * s.visits,
    totalWithTravel:quote.total + travelPerVisit * s.visits};
}

export function calculatorParams(selection) {
  const s = calculatorSelection(selection);
  const params = new URLSearchParams({plan:s.plan, pupils:String(s.pupils), minutes:String(s.minutes), visits:String(s.visits)});
  if (s.miles != null) params.set('miles', String(s.miles));
  return params;
}
