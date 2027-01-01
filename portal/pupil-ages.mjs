// Ages are optional for older records and clients. New child bookings collect years.
export function pupilAges(value, count, learnerType) {
  if (value == null) return null;
  if (learnerType !== 'guardian' || !Array.isArray(value) || value.length !== count ||
    value.some(age => !Number.isInteger(age) || age < 0 || age > 17)) {
    throw Object.assign(new Error('Enter a valid age in years for each child'), { status: 400 });
  }
  return value;
}
