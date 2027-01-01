import test from 'node:test';
import assert from 'node:assert/strict';
import { carouselFrame } from './carousel-frame.js';

test('progress fills through the slides and stays in bounds', () => {
  assert.equal(Math.round(carouselFrame(0, 3).percent), 33);
  assert.equal(carouselFrame(1, 3).percent, 2 / 3 * 100);
  assert.equal(carouselFrame(9, 3).percent, 100);
  assert.equal(Math.round(carouselFrame(-1, 3).percent), 33);
});

test('only ever one slide is visible', () => {
  for (const at of [0, 0.4, 0.5, 1, 1.6, 2]) {
    const { opacities, selected } = carouselFrame(at, 3);
    assert.equal(opacities.reduce((a, b) => a + b), 1);
    assert.equal(opacities[selected], 1);
  }
});
