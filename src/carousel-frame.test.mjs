import test from 'node:test';
import assert from 'node:assert/strict';
import { carouselFrame } from './carousel-frame.js';

test('progress fills through the slides and stays in bounds', () => {
  assert.equal(Math.round(carouselFrame(0, 3).percent), 33);
  assert.equal(carouselFrame(1, 3).percent, 2 / 3 * 100);
  assert.equal(carouselFrame(9, 3).percent, 100);
  assert.equal(Math.round(carouselFrame(-1, 3).percent), 33);
});

test('crossfade occurs in the middle half of each scroll interval', () => {
  assert.deepEqual(carouselFrame(0.2, 3).opacities, [1, 0, 0]);
  assert.deepEqual(carouselFrame(0.5, 3).opacities, [1, 0.5, 0]);
  assert.deepEqual(carouselFrame(0.8, 3).opacities, [1, 1, 0]);
  assert.deepEqual(carouselFrame(1, 3).opacities, [0, 1, 0]);
});

test('reduced motion switches slides and progress without blending', () => {
  assert.deepEqual(carouselFrame(0.6, 3, true).opacities, [0, 1, 0]);
  assert.equal(carouselFrame(0.6, 3, true).percent, 2 / 3 * 100);
});
