export const MAX_POISSON_VALUE = 1_000_000;

export function validPoissonInput(value, integer = false) {
  if (String(value).trim() === '') return false;
  const n = Number(value);
  return Number.isFinite(n) && n >= (integer ? 0 : Number.MIN_VALUE)
    && n <= MAX_POISSON_VALUE && (!integer || Number.isInteger(n));
}

// Log-space PMF avoids factorial overflow. Stirling's correction and a
// deviance series avoid subtracting large, nearly equal terms near the mode.
export function poissonPmf(k, lambda) {
  if (!Number.isInteger(k) || k < 0 || !validPoissonInput(lambda)) return NaN;
  if (k === 0) return Math.exp(-lambda);
  if (k < 16) {
    let logFactorial = 0;
    for (let i = 2; i <= k; i++) logFactorial += Math.log(i);
    return Math.exp(k * Math.log(lambda) - lambda - logFactorial);
  }
  let deviance;
  const delta = (lambda - k) / k;
  if (Math.abs(delta) < 0.01) {
    let power = delta * delta;
    deviance = -power / 2;
    for (let n = 3; n <= 12; n++) {
      power *= -delta;
      deviance -= power / n;
    }
    deviance *= k;
  } else {
    deviance = k * (Math.log(lambda) - Math.log(k)) + k - lambda;
  }
  const inv = 1 / k;
  const correction = inv * (1 / 12 - inv ** 2 * (1 / 360 - inv ** 2 * (1 / 1260 - inv ** 2 / 1680)));
  return Math.exp(deviance - 0.5 * Math.log(2 * Math.PI * k) - correction);
}

// Sum away from the mode so terms decrease. Calculate the small tail directly,
// preserving tiny probabilities that would disappear in subtraction from 1.
function tail(k, lambda, upper) {
  let term = poissonPmf(k, lambda);
  let sum = term;
  let compensation = 0;
  while (term > 0) {
    if (upper) term *= lambda / ++k;
    else {
      if (k === 0) break;
      term *= k-- / lambda;
    }
    const adjusted = term - compensation;
    const next = sum + adjusted;
    compensation = (next - sum) - adjusted;
    sum = next;
    if (term <= sum * Number.EPSILON) break;
  }
  return Math.min(1, sum);
}

export function poissonCdf(k, lambda) {
  if (!Number.isInteger(k) || !validPoissonInput(lambda)) return NaN;
  if (k < 0) return 0;
  return k < lambda ? tail(k, lambda, false) : 1 - tail(k + 1, lambda, true);
}

export function poissonAtLeast(k, lambda) {
  if (!Number.isInteger(k) || !validPoissonInput(lambda)) return NaN;
  if (k <= 0) return 1;
  return k > lambda ? tail(k, lambda, true) : 1 - tail(k - 1, lambda, false);
}

export function formatPoissonNumber(value) {
  if (value === 0 || value === 1) return String(value);
  if (Math.abs(value) < 0.000001) return value.toExponential(9);
  return String(Number(value.toPrecision(12)));
}

// Keep the chart bounded independently of the target and calculation range.
export function poissonChartValues(lambda, target) {
  let start = Math.max(0, Math.floor(lambda - 6 * Math.sqrt(lambda)));
  const end = Math.max(20, Math.ceil(lambda + 6 * Math.sqrt(lambda)));
  const step = Math.max(1, Math.ceil((end - start) / 399));
  if (Number.isInteger(target) && target >= start && target <= end) {
    start += (target - start) % step;
  }
  const values = [];
  for (let k = start; k <= end; k += step) values.push(k);
  return { values, step };
}
