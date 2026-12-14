import test from 'node:test';
import assert from 'node:assert/strict';
import { proportionSampleSize, meanSampleSize, roundUpSampleSize, marginCurve } from '../src/utils/sampleSize.js';

const near = (actual, expected, tolerance) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} vs ${expected}`);

test('sample size for a mean reproduces the study-guide example (sigma 10, E 2, 95%)', () => {
  const result = meanSampleSize({ standardDeviation: 10, marginOfError: 2, confidenceLevel: 0.95 });
  near(result.rawSize, 96.0365, 1e-3);
  assert.equal(result.sampleSize, 97);
  near(result.achievedMargin, 1.99, 0.01);
  assert.ok(result.achievedMargin <= 2);
});

test('sample size for a proportion uses 0.5 when there is no prior estimate', () => {
  const result = proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.95 });
  assert.equal(result.proportionUsed, 0.5);
  assert.equal(result.usedPriorEstimate, false);
  near(result.rawSize, 1067.07, 0.01);
  assert.equal(result.sampleSize, 1068);
  assert.ok(result.achievedMargin <= 0.03);
});

test('a prior estimate away from 0.5 needs a smaller sample', () => {
  const withEstimate = proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.95, estimatedProportion: 0.2 });
  assert.equal(withEstimate.usedPriorEstimate, true);
  assert.equal(withEstimate.sampleSize, 683);
  assert.ok(withEstimate.sampleSize < proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.95 }).sampleSize);
  // p and 1 - p give the same answer because p(1 - p) is symmetric.
  assert.equal(proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.95, estimatedProportion: 0.8 }).sampleSize, 683);
});

test('halving the margin of error needs about four times the sample', () => {
  const wide = meanSampleSize({ standardDeviation: 15, marginOfError: 4, confidenceLevel: 0.95 });
  const narrow = meanSampleSize({ standardDeviation: 15, marginOfError: 2, confidenceLevel: 0.95 });
  near(narrow.rawSize / wide.rawSize, 4, 1e-9);
  assert.ok(meanSampleSize({ standardDeviation: 15, marginOfError: 2, confidenceLevel: 0.99 }).sampleSize > narrow.sampleSize);
});

test('rounded textbook z values are reported only when they change the answer', () => {
  const at99 = proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.99 });
  assert.equal(at99.sampleSize, 1844);
  assert.deepEqual(at99.textbookAlternatives, [{ criticalValue: 2.58, sampleSize: 1849 }, { criticalValue: 2.575, sampleSize: 1842 }]);
  assert.deepEqual(proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.95 }).textbookAlternatives, []);
  assert.deepEqual(meanSampleSize({ standardDeviation: 10, marginOfError: 2, confidenceLevel: 0.95 }).textbookAlternatives, []);
});

test('sample sizes always round up, without being pushed up by floating-point noise', () => {
  assert.equal(roundUpSampleSize(96.04), 97);
  assert.equal(roundUpSampleSize(96.0000001), 97);
  assert.equal(roundUpSampleSize(100), 100);
  assert.equal(roundUpSampleSize(100.00000000000001), 100);
  assert.equal(roundUpSampleSize(0.2), 1);
});

test('sample size explains invalid input', () => {
  assert.throws(() => proportionSampleSize({ marginOfError: 3, confidenceLevel: 0.95 }), /0\.03/);
  assert.throws(() => proportionSampleSize({ marginOfError: 0, confidenceLevel: 0.95 }), /Margin of error/);
  assert.throws(() => proportionSampleSize({ marginOfError: NaN, confidenceLevel: 0.95 }), /valid number/);
  assert.throws(() => proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.95, estimatedProportion: 0 }), /between 0 and 1/);
  assert.throws(() => proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 0.95, estimatedProportion: 60 }), /between 0 and 1/);
  assert.throws(() => proportionSampleSize({ marginOfError: 0.03, confidenceLevel: 95 }), /Confidence level/);
  assert.throws(() => meanSampleSize({ standardDeviation: 0, marginOfError: 2, confidenceLevel: 0.95 }), /greater than 0/);
  assert.throws(() => meanSampleSize({ standardDeviation: 10, marginOfError: -2, confidenceLevel: 0.95 }), /greater than 0/);
  assert.throws(() => meanSampleSize({ standardDeviation: 10, marginOfError: 1e-160, confidenceLevel: 0.95 }), /too large/);
  assert.throws(() => meanSampleSize({ standardDeviation: NaN, marginOfError: 2, confidenceLevel: 0.95 }), { field: 'standardDeviation' });
  assert.throws(() => proportionSampleSize({ marginOfError: 5, confidenceLevel: 0.95 }), { field: 'marginOfError' });
  assert.throws(() => proportionSampleSize({ marginOfError: 0.05, confidenceLevel: 0.95, estimatedProportion: 1 }), { field: 'estimatedProportion' });
});

test('margin curve falls as the sample grows and passes through the required size', () => {
  const result = meanSampleSize({ standardDeviation: 10, marginOfError: 2, confidenceLevel: 0.95 });
  const curve = marginCurve(result);
  assert.ok(curve.length >= 20 && curve.length <= 80);
  assert.ok(curve.every(point => Number.isInteger(point.n) && point.n >= 1));
  assert.ok(curve.some(point => point.n === result.sampleSize));
  for (let i = 1; i < curve.length; i++) {
    assert.ok(curve[i].n > curve[i - 1].n);
    assert.ok(curve[i].margin < curve[i - 1].margin);
  }
  assert.ok(curve[0].margin > 2 && curve.at(-1).margin < 2);
  const tiny = marginCurve(meanSampleSize({ standardDeviation: 1, marginOfError: 5, confidenceLevel: 0.95 }));
  assert.ok(tiny.length >= 2 && tiny[0].n === 1);
  const huge = marginCurve(proportionSampleSize({ marginOfError: 0.0001, confidenceLevel: 0.99 }));
  assert.ok(huge.length <= 80 && huge.some(point => point.margin <= 0.0001));
});

test('very large sample sizes still round up, never down', () => {
  assert.equal(roundUpSampleSize(1e12 + 0.5), 1e12 + 1);
  assert.equal(roundUpSampleSize(960364705173.5319), 960364705174);
  for (const marginOfError of [1e-4, 1e-5, 1e-6, 1e-7]) {
    const result = proportionSampleSize({ marginOfError, confidenceLevel: 0.95 });
    assert.ok(result.sampleSize >= result.rawSize, `E = ${marginOfError}: ${result.sampleSize} vs ${result.rawSize}`);
    assert.ok(result.sampleSize - result.rawSize < 1);
    assert.ok(result.achievedMargin <= marginOfError);
  }
  assert.throws(() => meanSampleSize({ standardDeviation: 30, marginOfError: 1e-7, confidenceLevel: 0.95 }), /too small/);
});
