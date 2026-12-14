import jstat from 'jstat';
import { requireConfidenceLevel } from './numberChecks.js';

// jStat ships as CommonJS, so the default import is the module object in both Vite and Node.
const { jStat } = jstat;

// Critical values for two-sided confidence intervals. `confidenceLevel` is a fraction,
// so 95% is 0.95. This is the only estimation module that knows about jStat.

// z*: the standard normal value that leaves (1 - level) / 2 in each tail.
export function zCritical(confidenceLevel) {
  requireConfidenceLevel(confidenceLevel);
  return jStat.normal.inv(1 - (1 - confidenceLevel) / 2, 0, 1);
}

// jStat's inverse t drifts for very large samples (at df = 1e9 it returns 2.45 where the
// true 99% value is 2.5758). From this many degrees of freedom on, the t curve is the normal
// curve plus a small correction, and the series below is accurate to better than 1e-7.
const LARGE_DEGREES_OF_FREEDOM = 10000;

// Cornish-Fisher expansion of t* around z*.
function tFromNormal(z, degreesOfFreedom) {
  return z
    + (z ** 3 + z) / (4 * degreesOfFreedom)
    + (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * degreesOfFreedom ** 2);
}

// t*: the same idea on the Student t curve with `degreesOfFreedom` (n - 1 for one mean).
export function tCritical(confidenceLevel, degreesOfFreedom) {
  requireConfidenceLevel(confidenceLevel);
  if (!(degreesOfFreedom > 0)) throw new RangeError('Degrees of freedom must be greater than 0.');
  if (degreesOfFreedom >= LARGE_DEGREES_OF_FREEDOM) return tFromNormal(zCritical(confidenceLevel), degreesOfFreedom);
  return jStat.studentt.inv(1 - (1 - confidenceLevel) / 2, degreesOfFreedom);
}

export function normalDensity(z) {
  return jStat.normal.pdf(z, 0, 1);
}

export function tDensity(t, degreesOfFreedom) {
  if (degreesOfFreedom >= LARGE_DEGREES_OF_FREEDOM) return normalDensity(t);
  return jStat.studentt.pdf(t, degreesOfFreedom);
}

// Printed z tables round z*, and textbooks do not agree on how (99% appears as 2.576,
// 2.58, and 2.575). These are the rounded values a student may have been given.
export function textbookZValues(confidenceLevel) {
  const exact = zCritical(confidenceLevel);
  const rounded = [Number(exact.toFixed(3)), Number(exact.toFixed(2))];
  if (Math.abs(confidenceLevel - 0.99) < 1e-9) rounded.push(2.575);
  return [...new Set(rounded)];
}
