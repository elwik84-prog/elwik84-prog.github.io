import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatorSelection, calculatorQuote, calculatorParams, quoteLessons, isEstimatedMiles } from '../portal/pricing.mjs';

test('calculator uses portal pricing and adds travel per visit', () => {
  const selection = calculatorSelection(new URLSearchParams('plan=bundle&visits=4&pupils=2&minutes=60&miles=10'));
  const quote = calculatorQuote(selection);
  assert.equal(quote.total, quoteLessons({kind:'siblings', pupilCount:2, minutes:60, visits:4}).total);
  assert.equal(quote.total, 21600);
  assert.equal(quote.travelPerVisit, 500);
  assert.equal(quote.totalWithTravel, 23600);
});

test('public selections round trip without unrelated parameters', () => {
  const selection = calculatorSelection(new URLSearchParams('plan=bundle&pupils=3&minutes=45&visits=12&miles=2.5&email=ignored'));
  assert.deepEqual(calculatorSelection(calculatorParams(selection)), selection);
  assert.equal(calculatorParams(selection).has('email'), false);
  assert.equal(calculatorQuote(selection).percent, 20);
});

test('invalid selections fall back safely and travel remains optional', () => {
  assert.deepEqual(calculatorSelection(new URLSearchParams('plan=bad&pupils=99&minutes=1&visits=-1&miles=31')),
    {plan:'single', pupils:1, minutes:60, visits:1, miles:null});
  assert.equal(calculatorSelection(new URLSearchParams('plan=bundle&visits=2')).visits, 3);
  // Old links to the withdrawn membership open as a single lesson.
  assert.equal(calculatorSelection(new URLSearchParams('plan=membership&visits=20&miles=0')).plan, 'single');
  assert.equal(isEstimatedMiles(30), true);
  assert.equal(isEstimatedMiles(30.01), false);
  assert.equal(isEstimatedMiles('5'), false);
});
