import { quoteLessons } from '../portal/pricing.mjs';
// Elwira's stated availability, 10:00–19:00 UK time Monday to Friday.
// Each slot is one hour. Requests still need confirmation for travel and existing bookings.
export const weeklyAvailability = Array.from({ length: 5 }, (_, day) =>
  Array.from({ length: 9 }, (_, hour) => ({ day: day + 1, time: `${String(hour + 10).padStart(2, '0')}:00` }))
).flat();

export const weekdays = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  pl: ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'],
};

// The enquiry form uses 60-minute individual or 30-minute sibling lessons.
export function lessonEstimate(type, lessonsPerWeek, weeks) {
  if (!Number.isInteger(lessonsPerWeek) || lessonsPerWeek < 1 || lessonsPerWeek > 4
    || !Number.isInteger(weeks) || weeks < 1 || weeks > 12) return null;
  const visits = lessonsPerWeek * weeks;
  const quote = quoteLessons({kind:type, minutes:type === 'siblings' ? 30 : 60, visits});
  return quote ? {visits, total:quote.total / 100} : null;
}
