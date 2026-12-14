import { zCritical, tCritical, normalDensity, tDensity } from './criticalValues.js';
import { InputError, requireNumber, requirePositive, requireWholeNumber } from './numberChecks.js';

// Confidence intervals for one population proportion and one population mean.
// Every interval has the same shape: estimate ± critical value × standard error.
// Invalid input throws a RangeError with a message meant for the student.

const MIN_SUCCESSES_AND_FAILURES = 10;
const LARGE_SAMPLE = 30;
const RANDOM_SAMPLE = {
  label: 'Random, independent sample (you must judge this from how the data was collected)',
  pass: null,
};

// p̂ × n is a count, so floating-point noise (0.29 × 100 = 28.999999999999996) is removed.
const cleanCount = (count) => Number(count.toPrecision(12));

// One decimal is enough, unless rounding would print a failing count as the minimum itself
// ("9.99 ≥ 10" must not read "10 ≥ 10"); then it is cut to two decimals instead.
function formatCount(count, minimum) {
  const rounded = Number(count.toFixed(1));
  return String(count < minimum && rounded >= minimum ? Math.floor(count * 100) / 100 : rounded);
}

function buildInterval(estimate, standardError, criticalValue) {
  const marginOfError = criticalValue * standardError;
  return { estimate, standardError, criticalValue, marginOfError, lower: estimate - marginOfError, upper: estimate + marginOfError };
}

/**
 * z interval for a proportion: p̂ ± z* √(p̂(1 − p̂)/n).
 * Give either `successes` (a count) or `proportion` (p̂ as a decimal), plus `sampleSize`.
 */
export function proportionInterval({ successes, proportion, sampleSize, confidenceLevel }) {
  let pHat;
  if (proportion !== undefined) {
    pHat = requireNumber(proportion, 'the sample proportion', 'proportion');
    if (pHat < 0 || pHat > 1) {
      throw new InputError('Sample proportion must be between 0 and 1. For 58%, enter 0.58.', 'proportion');
    }
  } else {
    const x = requireNumber(successes, 'the number of successes', 'successes');
    if (x < 0) throw new InputError('Successes cannot be negative.', 'successes');
    if (!Number.isInteger(x)) throw new InputError('Successes must be a whole number (a count, not a proportion).', 'successes');
  }
  const n = requireWholeNumber(sampleSize, 'Sample size', 'sampleSize', 1);
  if (proportion === undefined) {
    if (successes > n) throw new InputError('Successes cannot be larger than the sample size.', 'successes');
    pHat = successes / n;
  }

  const interval = buildInterval(pHat, Math.sqrt(pHat * (1 - pHat) / n), zCritical(confidenceLevel));
  const successCount = proportion !== undefined ? cleanCount(pHat * n) : successes;
  const failureCount = cleanCount(n - successCount);
  return {
    ...interval,
    parameter: 'proportion',
    distribution: 'z',
    degreesOfFreedom: null,
    confidenceLevel,
    sampleSize: n,
    successes: successCount,
    failures: failureCount,
    // A proportion cannot leave 0 to 1, so the normal approximation is cut off there.
    clipped: interval.lower < 0 || interval.upper > 1,
    // p̂ of exactly 0 or 1 gives a standard error of 0: the formula has no spread to work with.
    degenerate: interval.standardError === 0,
    lower: Math.max(0, interval.lower),
    upper: Math.min(1, interval.upper),
    conditions: [
      {
        label: `Successes np̂ = ${formatCount(successCount, MIN_SUCCESSES_AND_FAILURES)} ≥ ${MIN_SUCCESSES_AND_FAILURES}`,
        pass: successCount >= MIN_SUCCESSES_AND_FAILURES,
      },
      {
        label: `Failures n(1 − p̂) = ${formatCount(failureCount, MIN_SUCCESSES_AND_FAILURES)} ≥ ${MIN_SUCCESSES_AND_FAILURES}`,
        pass: failureCount >= MIN_SUCCESSES_AND_FAILURES,
      },
      RANDOM_SAMPLE,
    ],
  };
}

/**
 * Interval for a mean: x̄ ± z* σ/√n when σ is known, x̄ ± t* s/√n (df = n − 1) when it is not.
 */
export function meanInterval({ mean, standardDeviation, sampleSize, confidenceLevel, sigmaKnown }) {
  const xBar = requireNumber(mean, 'the sample mean', 'mean');
  const sd = requirePositive(standardDeviation, 'Standard deviation', 'standardDeviation');
  // t needs n − 1 ≥ 1 degrees of freedom.
  const n = requireWholeNumber(sampleSize, 'Sample size', 'sampleSize', sigmaKnown ? 1 : 2);
  const degreesOfFreedom = sigmaKnown ? null : n - 1;
  const criticalValue = sigmaKnown ? zCritical(confidenceLevel) : tCritical(confidenceLevel, degreesOfFreedom);

  return {
    ...buildInterval(xBar, sd / Math.sqrt(n), criticalValue),
    parameter: 'mean',
    distribution: sigmaKnown ? 'z' : 't',
    degreesOfFreedom,
    confidenceLevel,
    sampleSize: n,
    standardDeviation: sd,
    clipped: false,
    degenerate: false,
    conditions: [
      {
        label: n >= LARGE_SAMPLE
          ? `Sample size n = ${n} ≥ ${LARGE_SAMPLE}, so the Central Limit Theorem covers non-normal populations`
          : `Sample size n = ${n} < ${LARGE_SAMPLE} — the population should be roughly normal for this interval to be reliable`,
        pass: n >= LARGE_SAMPLE ? true : null,
      },
      {
        label: sigmaKnown
          ? 'Population σ is truly known (rare in practice — if it came from the sample, use t instead)'
          : `Using the t-distribution with ${degreesOfFreedom} degrees of freedom to account for estimating s from the sample`,
        pass: sigmaKnown ? null : true,
      },
      RANDOM_SAMPLE,
    ],
  };
}

/**
 * Points of the sampling-distribution curve centred on the estimate, each marked as
 * inside or outside the interval. Both limits are points of their own, so the shaded
 * region ends exactly on them. Empty when there is no spread to draw (SE = 0).
 */
export function intervalCurve(result, segments = 200) {
  const { estimate, standardError, criticalValue, degreesOfFreedom, lower, upper } = result;
  if (!(standardError > 0)) return [];
  const halfWidth = Math.max(3.5, criticalValue * 1.4) * standardError;
  const isProportion = result.parameter === 'proportion';
  const start = isProportion ? Math.max(0, estimate - halfWidth) : estimate - halfWidth;
  const end = isProportion ? Math.min(1, estimate + halfWidth) : estimate + halfWidth;
  const density = degreesOfFreedom ? (score) => tDensity(score, degreesOfFreedom) : normalDensity;

  const xs = new Set([lower, upper]);
  for (let index = 0; index <= segments; index++) xs.add(start + (end - start) * index / segments);
  return [...xs].sort((a, b) => a - b).map(x => ({
    x,
    density: density((x - estimate) / standardError),
    inside: x >= lower && x <= upper,
  }));
}
