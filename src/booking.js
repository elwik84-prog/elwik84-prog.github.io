// Elwira's stated availability, 09:00–17:00 UK time Monday to Friday.
// Each slot is one hour. Requests still need confirmation for travel and existing bookings.
export const weeklyAvailability = Array.from({ length: 5 }, (_, day) =>
  Array.from({ length: 8 }, (_, hour) => ({ day: day + 1, time: `${String(hour + 9).padStart(2, '0')}:00` }))
).flat();

export const weekdays = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  pl: ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'],
};

export const lessonRates = {
  individual: 40,
  siblings: 50,
};

// Each visit is one hour, shared equally for the sibling option.
export function lessonEstimate(type, lessonsPerWeek, weeks) {
  const rate = Object.hasOwn(lessonRates, type) ? lessonRates[type] : null;
  if (!rate || !Number.isInteger(lessonsPerWeek) || lessonsPerWeek < 1 || lessonsPerWeek > 4
    || !Number.isInteger(weeks) || weeks < 1 || weeks > 12) {
    return null;
  }
  const visits = lessonsPerWeek * weeks;
  return { visits, total: rate * visits };
}
