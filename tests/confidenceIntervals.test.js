import test from 'node:test';
import assert from 'node:assert/strict';
import { zCritical, tCritical, textbookZValues } from '../src/utils/criticalValues.js';
import { proportionInterval, meanInterval, intervalCurve } from '../src/utils/confidenceIntervals.js';
import { confidenceLevelFromPercent, parseNumber } from '../src/utils/numberChecks.js';

const near = (actual, expected, tolerance, label) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${label ?? 'value'}: ${actual} vs ${expected}`);

test('z critical values match the standard normal table', () => {
  near(zCritical(0.90), 1.644854, 1e-6);
  near(zCritical(0.95), 1.959964, 1e-6);
  near(zCritical(0.98), 2.326348, 1e-6);
  near(zCritical(0.99), 2.575829, 1e-6);
});

test('t critical values match the Student t table and approach z for large samples', () => {
  // Two-sided critical values from a standard t table.
  for (const [level, df, expected] of [
    [0.95, 1, 12.706], [0.99, 2, 9.925], [0.90, 14, 1.761], [0.95, 9, 2.262],
    [0.95, 24, 2.064], [0.99, 29, 2.756], [0.98, 60, 2.390], [0.95, 120, 1.980],
  ]) near(tCritical(level, df), expected, 0.0006, `t(${level}, ${df})`);
  near(tCritical(0.95, 1e6), zCritical(0.95), 1e-5);
  assert.ok(tCritical(0.95, 5) > tCritical(0.95, 50));
});

test('critical values reject confidence levels outside 0 to 1 and bad degrees of freedom', () => {
  for (const level of [0, 1, -0.5, 1.2, NaN, Infinity]) {
    assert.throws(() => zCritical(level), RangeError);
    assert.throws(() => tCritical(level, 10), RangeError);
  }
  for (const df of [0, -1, NaN]) assert.throws(() => tCritical(0.95, df), RangeError);
});

test('textbook z values list the rounded table entries that differ from the exact value', () => {
  assert.deepEqual(textbookZValues(0.95), [1.96]);
  assert.deepEqual(textbookZValues(0.90), [1.645, 1.64]);
  assert.deepEqual(textbookZValues(0.99), [2.576, 2.58, 2.575]);
});

test('proportion interval reproduces the study-guide example (120 of 200 at 95%)', () => {
  const result = proportionInterval({ successes: 120, sampleSize: 200, confidenceLevel: 0.95 });
  near(result.estimate, 0.6, 1e-12);
  near(result.standardError, 0.034641, 1e-6);
  near(result.marginOfError, 0.067895, 1e-6);
  near(result.lower, 0.532105, 1e-6);
  near(result.upper, 0.667895, 1e-6);
  assert.equal(result.distribution, 'z');
  assert.equal(result.successes, 120);
  assert.equal(result.failures, 80);
  assert.ok(result.conditions.every(condition => condition.pass !== false));
});

test('proportion interval accepts a sample proportion instead of a count (lesson: 0.87 of 400)', () => {
  const byProportion = proportionInterval({ proportion: 0.87, sampleSize: 400, confidenceLevel: 0.95 });
  const byCount = proportionInterval({ successes: 348, sampleSize: 400, confidenceLevel: 0.95 });
  near(byProportion.lower, 0.8370, 5e-5);
  near(byProportion.upper, 0.9030, 5e-5);
  near(byProportion.lower, byCount.lower, 1e-12);
  near(proportionInterval({ proportion: 0.87, sampleSize: 400, confidenceLevel: 0.90 }).lower, 0.8423, 5e-5);
  near(proportionInterval({ proportion: 0.87, sampleSize: 400, confidenceLevel: 0.99 }).upper, 0.9133, 5e-5);
});

test('higher confidence widens a proportion interval and a larger sample narrows it', () => {
  const width = (sampleSize, confidenceLevel) => {
    const { lower, upper } = proportionInterval({ proportion: 0.4, sampleSize, confidenceLevel });
    return upper - lower;
  };
  assert.ok(width(100, 0.99) > width(100, 0.95));
  assert.ok(width(100, 0.95) > width(100, 0.90));
  near(width(400, 0.95), width(100, 0.95) / 2, 1e-12);
});

test('proportion interval stays inside 0 to 1 and flags small samples', () => {
  const result = proportionInterval({ successes: 1, sampleSize: 20, confidenceLevel: 0.95 });
  assert.equal(result.lower, 0);
  assert.ok(result.upper <= 1);
  assert.equal(result.clipped, true);
  assert.equal(result.conditions.some(condition => condition.pass === false), true);
  const all = proportionInterval({ successes: 20, sampleSize: 20, confidenceLevel: 0.95 });
  assert.equal(all.upper, 1);
  assert.equal(all.marginOfError, 0);
});

test('proportion interval explains invalid input', () => {
  const bad = (input, pattern) => assert.throws(() => proportionInterval({ confidenceLevel: 0.95, ...input }), pattern);
  bad({ successes: 12, sampleSize: 0 }, /Sample size/);
  bad({ successes: 12, sampleSize: 10.5 }, /whole number/);
  bad({ successes: 12, sampleSize: 10 }, /cannot be larger/);
  bad({ successes: -1, sampleSize: 10 }, /Successes/);
  bad({ successes: 2.5, sampleSize: 10 }, /whole number/);
  bad({ proportion: 58, sampleSize: 100 }, /between 0 and 1/);
  bad({ proportion: NaN, sampleSize: 100 }, /valid number/);
  bad({ successes: NaN, sampleSize: 100 }, /valid number/);
  assert.throws(() => proportionInterval({ successes: 5, sampleSize: 10, confidenceLevel: 95 }), /Confidence level/);
});

test('invalid input names the field at fault so the page can point to it', () => {
  const fieldOf = (run) => {
    try { run(); } catch (error) { return error.field; }
    return 'no error';
  };
  assert.equal(fieldOf(() => proportionInterval({ successes: 12, sampleSize: 10, confidenceLevel: 0.95 })), 'successes');
  assert.equal(fieldOf(() => proportionInterval({ successes: 5, sampleSize: NaN, confidenceLevel: 0.95 })), 'sampleSize');
  assert.equal(fieldOf(() => proportionInterval({ proportion: 2, sampleSize: 10, confidenceLevel: 0.95 })), 'proportion');
  assert.equal(fieldOf(() => proportionInterval({ successes: 5, sampleSize: 10, confidenceLevel: 2 })), 'confidenceLevel');
  assert.equal(fieldOf(() => meanInterval({ mean: 1, standardDeviation: 0, sampleSize: 10, confidenceLevel: 0.95 })), 'standardDeviation');
  assert.equal(fieldOf(() => meanInterval({ mean: NaN, standardDeviation: 1, sampleSize: 10, confidenceLevel: 0.95 })), 'mean');
});

test('mean interval with sigma known uses z (study guide: n=50, mean 100, sigma 15, 95%)', () => {
  const result = meanInterval({ mean: 100, standardDeviation: 15, sampleSize: 50, confidenceLevel: 0.95, sigmaKnown: true });
  assert.equal(result.distribution, 'z');
  assert.equal(result.degreesOfFreedom, null);
  near(result.standardError, 2.121320, 1e-6);
  near(result.marginOfError, 4.157710, 1e-5);
  near(result.lower, 95.842290, 1e-5);
  near(result.upper, 104.157710, 1e-5);
});

test('mean interval with sigma unknown uses t (study guide: n=15, mean 72, s 8, 90%)', () => {
  const result = meanInterval({ mean: 72, standardDeviation: 8, sampleSize: 15, confidenceLevel: 0.90, sigmaKnown: false });
  assert.equal(result.distribution, 't');
  assert.equal(result.degreesOfFreedom, 14);
  near(result.criticalValue, 1.76131, 1e-5);
  near(result.marginOfError, 3.63816, 1e-4);
  near(result.lower, 68.36184, 1e-4);
  near(result.upper, 75.63816, 1e-4);
});

test('t intervals are wider than z intervals for the same numbers, and negative means work', () => {
  const input = { mean: -2, standardDeviation: 1.8257, sampleSize: 10, confidenceLevel: 0.95 };
  const t = meanInterval({ ...input, sigmaKnown: false });
  const z = meanInterval({ ...input, sigmaKnown: true });
  assert.ok(t.marginOfError > z.marginOfError);
  assert.ok(t.lower < -2 && t.upper > -2);
  near((t.lower + t.upper) / 2, -2, 1e-12);
});

test('mean interval reports the sample-size condition', () => {
  const small = meanInterval({ mean: 10, standardDeviation: 2, sampleSize: 12, confidenceLevel: 0.95, sigmaKnown: false });
  const large = meanInterval({ mean: 10, standardDeviation: 2, sampleSize: 40, confidenceLevel: 0.95, sigmaKnown: false });
  assert.equal(small.conditions.some(condition => condition.pass === null), true);
  assert.equal(large.conditions.some(condition => condition.pass === true), true);
});

test('mean interval explains invalid input', () => {
  const base = { mean: 50, standardDeviation: 10, sampleSize: 30, confidenceLevel: 0.95, sigmaKnown: false };
  assert.throws(() => meanInterval({ ...base, standardDeviation: 0 }), /greater than 0/);
  assert.throws(() => meanInterval({ ...base, standardDeviation: -3 }), /greater than 0/);
  assert.throws(() => meanInterval({ ...base, sampleSize: 1 }), /at least 2/);
  assert.throws(() => meanInterval({ ...base, sampleSize: 12.5 }), /whole number/);
  assert.throws(() => meanInterval({ ...base, mean: NaN }), /valid number/);
  assert.throws(() => meanInterval({ ...base, confidenceLevel: 1 }), /Confidence level/);
  assert.doesNotThrow(() => meanInterval({ ...base, sampleSize: 1, sigmaKnown: true }));
});

test('interval curve is centred on the estimate and marks the points inside the interval', () => {
  const result = meanInterval({ mean: 72, standardDeviation: 8, sampleSize: 15, confidenceLevel: 0.90, sigmaKnown: false });
  const curve = intervalCurve(result, 120);
  assert.equal(curve.length, 123);
  assert.ok(curve.some(point => point.x === result.lower) && curve.some(point => point.x === result.upper));
  assert.ok(curve[0].x < result.lower && curve.at(-1).x > result.upper);
  const peak = curve.reduce((best, point) => (point.density > best.density ? point : best));
  near(peak.x, 72, (curve[1].x - curve[0].x));
  for (const point of curve) {
    assert.equal(point.inside, point.x >= result.lower && point.x <= result.upper);
    assert.ok(point.density >= 0);
  }
  assert.deepEqual(intervalCurve(proportionInterval({ successes: 20, sampleSize: 20, confidenceLevel: 0.95 })), []);
});

test('confidence level is read as a percentage and a decimal such as 0.95 is caught', () => {
  assert.equal(confidenceLevelFromPercent('95'), 0.95);
  assert.equal(confidenceLevelFromPercent('99'), 0.99);
  assert.equal(confidenceLevelFromPercent(' 99.5 '), 0.995);
  assert.throws(() => confidenceLevelFromPercent('0.95'), /type 95, not 0\.95/);
  for (const text of ['', '0', '100', '150', '-5', 'abc']) {
    assert.throws(() => confidenceLevelFromPercent(text), { field: 'confidenceLevel' });
  }
});

test('a blank field is not a number, never zero', () => {
  assert.ok(Number.isNaN(parseNumber('')));
  assert.ok(Number.isNaN(parseNumber('   ')));
  assert.ok(Number.isNaN(parseNumber(undefined)));
  assert.equal(parseNumber('0'), 0);
  assert.equal(parseNumber('-2.5'), -2.5);
});

test('t critical values stay correct for very large samples', () => {
  // Reference values from the Student t quantile function (z* plus a small correction).
  near(tCritical(0.95, 9999), 1.960201, 1e-5);
  near(tCritical(0.95, 1e4), 1.960201, 1e-5);
  near(tCritical(0.95, 1e8), zCritical(0.95), 1e-6);
  near(tCritical(0.99, 1e9), zCritical(0.99), 1e-6);
  near(tCritical(0.9999, 1e9), zCritical(0.9999), 1e-6);
  // t* is always a little above z* and shrinks towards it as the sample grows.
  for (const df of [1e4, 1e6, 1e8]) {
    assert.ok(tCritical(0.99, df) > zCritical(0.99));
    assert.ok(tCritical(0.99, df) > tCritical(0.99, df * 10));
  }
  const huge = meanInterval({ mean: 50, standardDeviation: 10, sampleSize: 1e9, confidenceLevel: 0.99, sigmaKnown: false });
  near(huge.criticalValue, 2.575829, 1e-5);
  assert.ok(intervalCurve(huge).every(point => Number.isFinite(point.density)));
});

test('confidence levels too close to 100% are rejected instead of giving a meaningless value', () => {
  assert.equal(confidenceLevelFromPercent('99.9999'), 0.999999);
  near(zCritical(0.999999), 4.891638, 1e-5);
  for (const percent of ['99.99999', '99.99999999999999']) {
    assert.throws(() => confidenceLevelFromPercent(percent), /99\.9999% or lower/);
  }
  assert.throws(() => zCritical(0.9999999), RangeError);
});

test('condition labels never print a failing count as the minimum itself', () => {
  // A student who rounds 10/90 to 0.111 has np̂ = 9.99, which is under 10.
  const low = proportionInterval({ proportion: 0.111, sampleSize: 90, confidenceLevel: 0.95 });
  assert.equal(low.conditions[0].pass, false);
  assert.equal(low.conditions[0].label, 'Successes np̂ = 9.99 ≥ 10');
  const high = proportionInterval({ proportion: 0.889, sampleSize: 90, confidenceLevel: 0.95 });
  assert.equal(high.conditions[1].pass, false);
  assert.equal(high.conditions[1].label, 'Failures n(1 − p̂) = 9.99 ≥ 10');
  // Floating-point noise in p̂ × n must not fail a count that is exactly at the minimum.
  for (const [proportion, sampleSize] of [[0.9, 100], [0.1, 100], [0.29, 100], [0.95, 200], [0.07, 200]]) {
    const result = proportionInterval({ proportion, sampleSize, confidenceLevel: 0.95 });
    assert.ok(Number.isInteger(result.successes), `${proportion} × ${sampleSize} = ${result.successes}`);
    assert.equal(result.successes + result.failures, sampleSize);
  }
  assert.equal(proportionInterval({ proportion: 0.9, sampleSize: 100, confidenceLevel: 0.95 }).conditions[1].pass, true);
});

test('a sample that is all successes or all failures is flagged as degenerate', () => {
  for (const successes of [0, 20]) {
    const result = proportionInterval({ successes, sampleSize: 20, confidenceLevel: 0.95 });
    assert.equal(result.degenerate, true);
    assert.equal(result.standardError, 0);
    assert.deepEqual(intervalCurve(result), []);
  }
  assert.equal(proportionInterval({ successes: 12, sampleSize: 20, confidenceLevel: 0.95 }).degenerate, false);
  assert.equal(meanInterval({ mean: 5, standardDeviation: 2, sampleSize: 10, confidenceLevel: 0.95, sigmaKnown: false }).degenerate, false);
});
