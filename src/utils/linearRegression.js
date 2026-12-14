export const MAX_PAIRS = 1000;

// Keep token positions. Dropping a bad number from either list can shift every pair.
export function parseSeries(input) {
  if (!input.trim()) return [];
  return input.trim().split(/\s*,\s*|\s+/).map(value => value === '' ? NaN : Number(value));
}

function mean(values) {
  const origin = values[0];
  return origin + values.reduce((sum, value) => sum + (value - origin), 0) / values.length;
}

export function describeCorrelation(r) {
  if (r === null) return 'Y is constant';
  if (r === 0) return 'No linear correlation';
  const magnitude = Math.abs(r);
  const strength = magnitude >= 0.9 ? 'Very strong' : magnitude >= 0.7 ? 'Strong'
    : magnitude >= 0.5 ? 'Moderate' : magnitude >= 0.3 ? 'Weak' : 'Very weak';
  return strength + (r > 0 ? ' positive' : ' negative');
}

export function predict(fit, x) {
  return fit.meanY + fit.slope * (x - fit.meanX);
}

export function fitRegression(xs, ys) {
  const n = xs.length;
  if (!n || !ys.length) throw new Error('Please enter data for both X and Y variables.');
  if (n !== ys.length) throw new Error(`X has ${n} values but Y has ${ys.length} values. Both must have the same number of values.`);
  if (n < 2 || n > MAX_PAIRS) throw new Error(`Please enter between 2 and ${MAX_PAIRS} data pairs.`);
  if (!xs.every(Number.isFinite) || !ys.every(Number.isFinite)) {
    throw new Error('Each X and Y entry must be a finite number. Check for missing or invalid values.');
  }

  // Center before computing the cross-products. Subtracting two large raw
  // sums of squares can erase all the variation in closely spaced X values.
  const meanX = mean(xs);
  const meanY = mean(ys);
  let xx = 0, xy = 0, yy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    xx += dx * dx;
    xy += dx * dy;
    yy += dy * dy;
  }
  if (xx === 0) throw new Error('X must have at least two distinct values to fit a regression line.');
  const slope = xy / xx;
  const intercept = meanY - slope * meanX;
  const fit = { n, meanX, meanY, slope, intercept };
  if (![xx, xy, yy, slope, intercept].every(Number.isFinite)) {
    throw new Error('These values are too large for a reliable fit. Rescale the data.');
  }

  const r = yy === 0 ? null : Math.max(-1, Math.min(1, xy / Math.sqrt(xx) / Math.sqrt(yy)));
  const points = xs.map((x, i) => {
    const y = ys[i];
    const predicted = predict(fit, x);
    // Avoid scaling a perfect-fit residual plot to floating-point noise.
    const tolerance = Number.EPSILON * (Math.abs(y) + Math.abs(predicted) + Math.abs(meanY));
    const residual = Math.abs(y - predicted) <= tolerance ? 0 : y - predicted;
    return { x, y, predicted, residual };
  });
  const sse = points.reduce((sum, point) => sum + point.residual ** 2, 0);
  const line = [Math.min(...xs), Math.max(...xs)].map(x => ({ x, y: predict(fit, x) }));
  return {
    ...fit, points, line, r,
    r2: r === null ? null : r * r,
    standardError: n > 2 ? Math.sqrt(sse / (n - 2)) : null,
  };
}
