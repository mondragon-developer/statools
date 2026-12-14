import { zCritical, textbookZValues } from './criticalValues.js';
import { InputError, requireNumber, requirePositive } from './numberChecks.js';

// Minimum sample size for a target margin of error E.
// Both cases solve E = z* × spread / √n for n, giving n = (z* × spread / E)²:
// spread is σ for a mean and √(p(1 − p)) for a proportion.
// Invalid input throws a RangeError with a message meant for the student.

const NO_PRIOR_ESTIMATE = 0.5;
const CURVE_POINTS = 60;

// Always round up: rounding down would miss the margin of error. The tiny tolerance
// stops floating-point noise (100.00000000000001) from adding a person who is not needed.
// It is capped, so that for a huge sample it can never take away a whole person.
export function roundUpSampleSize(rawSize) {
  const tolerance = Math.min(1e-9, rawSize * 1e-12);
  return Math.max(1, Math.ceil(rawSize - tolerance));
}

function solve({ parameter, spread, marginOfError, confidenceLevel }) {
  const criticalValue = zCritical(confidenceLevel);
  const rawSizeFor = (z) => (z * spread / marginOfError) ** 2;
  const rawSize = rawSizeFor(criticalValue);
  if (!(rawSize < Number.MAX_SAFE_INTEGER)) {
    throw new InputError('That margin of error is too small: the required sample size is too large to calculate.', 'marginOfError');
  }
  const sampleSize = roundUpSampleSize(rawSize);
  return {
    parameter,
    spread,
    marginOfError,
    confidenceLevel,
    criticalValue,
    rawSize,
    sampleSize,
    achievedMargin: criticalValue * spread / Math.sqrt(sampleSize),
    // Rounded table values of z* that would lead a student to a different answer.
    textbookAlternatives: textbookZValues(confidenceLevel)
      .map(z => ({ criticalValue: z, sampleSize: roundUpSampleSize(rawSizeFor(z)) }))
      .filter(alternative => alternative.sampleSize !== sampleSize),
  };
}

/**
 * n = p(1 − p)(z* ÷ E)². Without a prior estimate, p = 0.5 gives the largest (safest) n.
 */
export function proportionSampleSize({ marginOfError, confidenceLevel, estimatedProportion }) {
  const margin = requirePositive(marginOfError, 'Margin of error', 'marginOfError');
  if (margin >= 1) {
    throw new InputError('Margin of error for a proportion must be between 0 and 1. For 3 percentage points, enter 0.03.', 'marginOfError');
  }
  const usedPriorEstimate = estimatedProportion !== undefined && estimatedProportion !== null;
  const p = usedPriorEstimate
    ? requireNumber(estimatedProportion, 'the estimated proportion', 'estimatedProportion')
    : NO_PRIOR_ESTIMATE;
  if (p <= 0 || p >= 1) {
    throw new InputError('Estimated proportion must be between 0 and 1 (not 0 or 1). For 60%, enter 0.60.', 'estimatedProportion');
  }
  return {
    ...solve({ parameter: 'proportion', spread: Math.sqrt(p * (1 - p)), marginOfError: margin, confidenceLevel }),
    proportionUsed: p,
    usedPriorEstimate,
  };
}

/**
 * n = (z* σ / E)². σ is the population standard deviation or a planning estimate of it.
 */
export function meanSampleSize({ standardDeviation, marginOfError, confidenceLevel }) {
  const sd = requirePositive(standardDeviation, 'Standard deviation', 'standardDeviation');
  const margin = requirePositive(marginOfError, 'Margin of error', 'marginOfError');
  return {
    ...solve({ parameter: 'mean', spread: sd, marginOfError: margin, confidenceLevel }),
    standardDeviation: sd,
  };
}

/**
 * Margin of error at a spread of sample sizes around the answer, for the trade-off chart.
 * Sample sizes are whole numbers, strictly increasing, and include the required size.
 */
export function marginCurve(result, points = CURVE_POINTS) {
  const { sampleSize, criticalValue, spread } = result;
  const first = Math.max(1, Math.floor(sampleSize / 8));
  const last = Math.max(Math.ceil(sampleSize * 2.5), sampleSize + 10);
  const sizes = new Set([sampleSize]);
  for (let index = 0; index < points; index++) {
    sizes.add(Math.round(first + (last - first) * index / (points - 1)));
  }
  return [...sizes].sort((a, b) => a - b).map(n => ({ n, margin: criticalValue * spread / Math.sqrt(n) }));
}
