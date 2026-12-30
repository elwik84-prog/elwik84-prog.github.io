// Add Elwira's confirmed recurring UK-time slots here, using ISO weekdays (Monday = 1).
// An empty list asks visitors for their preferences instead of advertising unconfirmed times.
export const weeklyAvailability = [];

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
