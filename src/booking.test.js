import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonEstimate, weeklyAvailability } from './booking.js';

test('estimates visits and lesson costs for both rates', () => {
  assert.deepEqual(lessonEstimate('individual', 1, 4), { visits: 4, total: 160 });
  assert.deepEqual(lessonEstimate('siblings', 2, 6), { visits: 12, total: 600 });
});

test('rejects unsupported rates and quantities', () => {
  for (const args of [['unknown', 1, 1], ['toString', 1, 1], ['individual', 0, 1],
    ['individual', 5, 1], ['siblings', 1, 13], ['siblings', 1, 1.5]]) {
    assert.equal(lessonEstimate(...args), null);
  }
});

test('weekly slots cover only full hours on weekdays', () => {
  assert.equal(weeklyAvailability.length, 40);
  assert.equal(new Set(weeklyAvailability.map(slot => `${slot.day} ${slot.time}`)).size, 40);
  for (const { day, time } of weeklyAvailability) {
    assert.ok(day >= 1 && day <= 5);
    assert.match(time, /^(09|1[0-6]):00$/);
  }
});
