import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { poissonPmf, poissonCdf, poissonAtLeast, validPoissonInput, formatPoissonNumber, poissonChartValues } from '../src/utils/poisson.js';

// Independent scipy.stats.poisson 1.17.1 reference values, including sf(k - 1).
const references = JSON.parse(readFileSync(new URL('./fixtures/poisson-reference.json', import.meta.url)));
test('Poisson probabilities agree with independent references across the supported range', () => {
  for (const { lambda_: lambda, k, pmf, cdf, atLeast } of references) {
    for (const [name, actual, expected] of [
      ['pmf', poissonPmf(k, lambda), pmf],
      ['cdf', poissonCdf(k, lambda), cdf],
      ['atLeast', poissonAtLeast(k, lambda), atLeast],
    ]) {
      assert.ok(Number.isFinite(actual) && actual >= 0 && actual <= 1);
      // SciPy's log-PMF also loses a few digits at million-scale counts.
      assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 5e-9,
        `${name}(${k}, ${lambda}): ${actual} vs ${expected}`);
    }
  }
});

test('tails complement each other and preserve tiny upper probabilities', () => {
  for (const lambda of [0.125, 5, 30.123456, 1000, 1e6]) {
    const k = Math.floor(lambda);
    assert.ok(Math.abs(poissonCdf(k, lambda) + poissonAtLeast(k + 1, lambda) - 1) < 1e-14);
    assert.ok(Math.abs(poissonCdf(k, lambda) + poissonAtLeast(k, lambda) - 1 - poissonPmf(k, lambda)) < 1e-12);
    assert.equal(poissonAtLeast(0, lambda), 1);
  }
  assert.ok(poissonAtLeast(50, 5) > 0);
  assert.equal(poissonCdf(49, 5), 1);
});

test('validation accepts decimal averages and large independent whole targets', () => {
  for (const input of ['30.123456789', '0.00000125', '1000000']) assert.ok(validPoissonInput(input));
  for (const input of ['', ' ', '0', '-1', '1000001', 'Infinity', 'NaN', 'abc']) assert.equal(validPoissonInput(input), false);
  for (const input of ['0', '999999', '1000000']) assert.ok(validPoissonInput(input, true));
  for (const input of ['', '-1', '2.5', '1000001']) assert.equal(validPoissonInput(input, true), false);
});

test('formatting retains useful decimals and nonzero small probabilities', () => {
  assert.equal(formatPoissonNumber(30.123456789), '30.123456789');
  assert.equal(formatPoissonNumber(0.000000123456789), '1.234567890e-7');
  assert.ok(Number(formatPoissonNumber(poissonAtLeast(50, 5))) > 0);
});

test('chart work stays bounded for large rates and includes the central region', () => {
  assert.ok(poissonChartValues(1000000, 999999).values.includes(999999));
  for (const lambda of [0.1, 5, 1000, 1000000]) {
    const { values, step } = poissonChartValues(lambda);
    assert.ok(values.length <= 400);
    assert.ok(values[0] <= lambda && values.at(-1) >= lambda);
    assert.ok(values.every(k => Number.isInteger(k) && k >= 0));
    assert.ok(step >= 1);
  }
});
