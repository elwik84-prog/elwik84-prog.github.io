// Prices are in pence. Travel is calculated separately for each visit.
export const pricing = Object.freeze({
  version: 'time-volume-v7',
  individualHourly: 3000,
  siblingHourlyPerPupil: 2500,
  durations: [30, 45, 60],
  tiers: [{ visits: 16, percent: 25 }, { visits: 12, percent: 20 }, { visits: 8, percent: 15 }, { visits: 4, percent: 10 }, { visits: 3, percent: 5 }],
});

export function quoteLessons({ kind, minutes, visits, version = pricing.version }) {
  if (!['individual', 'siblings'].includes(kind) || !Number.isInteger(visits) || visits < 1 || visits > 48) return null;
  const pupils = kind === 'siblings' ? 2 : 1;
  if (version === 'legacy') {
    const basePerVisit = kind === 'siblings' ? 5000 : 4000;
    return { version, minutesPerPupil: kind === 'siblings' ? 30 : 60, duration: 60, pupils,
      standardPerVisit: basePerVisit, siblingSavingPerVisit: 0, basePerVisit, percent: 0,
      recurringSavingPerVisit: 0, perVisit: basePerVisit, total: basePerVisit * visits, visits };
  }
  if (![pricing.version, 'time-volume-v6', 'time-volume-v5', 'time-volume-v4', 'time-volume-v3', 'time-volume-v2'].includes(version) || !pricing.durations.includes(minutes)) return null;
  const individualHourly = [pricing.version, 'time-volume-v6', 'time-volume-v5'].includes(version) ? 3000 : 4000;
  const siblingHourly = version === 'time-volume-v2' ? 3500 : version === 'time-volume-v5' ? 2250 : version === 'time-volume-v6' ? 2500 : version === pricing.version ? pricing.siblingHourlyPerPupil : 3000;
  const standardPerVisit = individualHourly * minutes / 60 * pupils;
  const basePerVisit = (kind === 'siblings' ? siblingHourly : individualHourly) * minutes / 60 * pupils;
  const tiers = version === pricing.version ? pricing.tiers : [
    ...(['time-volume-v6', 'time-volume-v5', 'time-volume-v4'].includes(version)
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
export const formatHour = hour => String(Math.floor(hour)).padStart(2, '0') + ':' +
  String(Math.round((hour % 1) * 60)).padStart(2, '0');
