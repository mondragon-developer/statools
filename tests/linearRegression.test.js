import test from 'node:test';
import assert from 'node:assert/strict';
import { fitRegression, pairIssue, parseSeries, predict, predictionEntry, residualFor } from '../src/utils/linearRegression.js';

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} should be ${expected}`);
}

test('the study-hours fit includes both endpoints even when the fit exceeds the largest observation', () => {
  const fit = fitRegression([2, 4, 5, 6, 8, 10, 12, 15, 18, 20], [65, 75, 78, 82, 88, 92, 95, 98, 99, 100]);
  assert.equal(fit.r.toFixed(4), '0.9326');
  close(fit.line[0].y, 72.8094674556213);
  close(fit.line[1].y, 105.18816568047338);
  close(predict(fit, 10), 87.2);
  close(fit.points.reduce((sum, p) => sum + p.residual, 0), 0);
});

test('unsorted, repeated and negative X values keep the original pairs and a single straight fit', () => {
  const xs = [3, -1, 1, 0, 10, 3];
  const fit = fitRegression(xs, xs.map(x => 1 - 2 * x));
  assert.deepEqual(fit.line, [{ x: -1, y: 3 }, { x: 10, y: -19 }]);
  assert.deepEqual(fit.points.map(p => p.x), xs);
  assert.ok(fit.points.every(p => p.y === p.predicted && p.residual === 0));
  close(fit.r, -1);
});

test('observed minus predicted gives signed residuals and residual standard error', () => {
  const fit = fitRegression([1, 2, 4], [3, 1, 6]);
  close(fit.slope, 17 / 14);
  close(fit.intercept, 0.5);
  close(fit.points[1].residual, -27 / 14);
  close(fit.standardError, Math.sqrt(81 / 14));
});

test('centering prevents cancellation for large offsets and residual noise for exact decimal fits', () => {
  const fit = fitRegression([1e10, 1e10 + 1, 1e10 + 2], [1, 3, 5]);
  assert.equal(fit.slope, 2);
  assert.equal(predict(fit, 1e10 + 1.5), 4);
  assert.equal(fitRegression([1, 2, 3], [0.1, 0.2, 0.3]).standardError, 0);
});

test('horizontal fits, constant predictors and two-point fits handle undefined statistics', () => {
  const flat = fitRegression([1, 2, 3], [5, 5, 5]);
  assert.deepEqual(flat.line, [{ x: 1, y: 5 }, { x: 3, y: 5 }]);
  assert.equal(flat.r, null);
  assert.equal(flat.r2, null);
  assert.equal(fitRegression([0, 1, 2], [0, 1, 0]).r, 0);
  assert.equal(fitRegression([2, 7], [1, 6]).standardError, null);
  assert.throws(() => fitRegression([2, 2], [1, 2]), /distinct/);
});

test('invalid entries cannot silently shift or truncate the plotted pairs', () => {
  assert.deepEqual(parseSeries('1, 2\n3  -4.1e-2'), [1, 2, 3, -0.041]);
  for (const bad of ['1,,3', '1, 2a, 3', '1, Infinity, 3']) {
    assert.throws(() => fitRegression(parseSeries(bad), [1, 2, 3]), /finite/);
  }
  assert.throws(() => fitRegression([1, 2], [1, 2, 3]), /same number/);
  const large = Array.from({ length: 1001 }, (_, i) => i);
  assert.throws(() => fitRegression(large, large), /1000/);
});

test('blank rows and CSV cells preserve the indices of subsequent observations', () => {
  for (const input of ['0, ,2', '0\r\n  \r\n2\r\n', '0\n\n2']) {
    assert.deepEqual(parseSeries(input), [0, null, 2]);
  }
  assert.deepEqual(parseSeries('\n1\n2\n'), [null, 1, 2]);
  assert.deepEqual(parseSeries('0, 1,\n 2 '), [0, 1, 2]);
  assert.deepEqual(parseSeries(',1,'), [null, 1, null]);
  assert.deepEqual(parseSeries('   '), []);
});

test('live validation identifies the affected field and row before calculation', () => {
  const xs = [0, 1, 2];
  assert.equal(pairIssue(xs, [1, 3, 5]), null);
  const shorter = pairIssue(xs, [1, 3]);
  assert.equal(shorter.y, true);
  assert.equal(shorter.x, false);
  assert.match(shorter.message, /Missing Y in row 3/);
  const gaps = pairIssue(parseSeries('0,bad,2'), parseSeries(',3,5'));
  assert.ok(gaps.x && gaps.y);
  assert.match(gaps.message, /Invalid X in row 2/);
  assert.match(gaps.message, /Missing Y in row 1/);
  assert.match(pairIssue([1], [2]).message, /at least two/);
  assert.match(pairIssue([1, 1], [2, 3]).message, /distinct/);
  assert.match(pairIssue(xs, Array(1001).fill(0)).message, /1000/);
});

test('history uses a unique matching observation, including zero, and never guesses between different responses', () => {
  const fit = fitRegression([1, 1, 2, 2, 3], [0, 0, 7, 8, 10]);
  assert.equal(predictionEntry(fit, 1).actual, 0);
  assert.equal(predictionEntry(fit, 2).actual, null);
  assert.equal(predictionEntry(fit, 2).multiple, true);
  assert.equal(predictionEntry(fit, 3).actual, 10);
  assert.equal(predictionEntry(fit, 2.5).actual, null);
  assert.equal(predictionEntry(fit, 2.5).multiple, false);
  assert.equal(predictionEntry(fit, NaN), null);
  assert.equal(predictionEntry(fit, Number.MAX_VALUE), null);
});

test('history and plots share signed residuals, calculated before rounding', () => {
  const fit = fitRegression([1, 2, 4], [3, 1, 6]);
  for (const point of fit.points) {
    const entry = predictionEntry(fit, point.x);
    assert.equal(residualFor(entry.actual, entry.predicted, fit.meanY), point.residual);
  }
  assert.equal(residualFor(null, 5, fit.meanY), null);
  assert.equal(residualFor(1e308, 9e307, 0), 1e308 - 9e307);
  assert.equal(residualFor(0, 5, fit.meanY), -5);
  assert.equal(residualFor(5, 0, fit.meanY), 5);
  assert.equal(residualFor(5, 5, fit.meanY), 0);
  assert.equal(residualFor(0.3, 0.1 + 0.2, fit.meanY), 0);
  close(residualFor(1.00006, 1.00004, fit.meanY), 0.00002);
});
