export const MAX_PAIRS = 1000;

// Keep token positions. Dropping a bad number from either list can shift every pair.
export function parseSeries(input) {
  if (!input.trim()) return [];
  // A comma followed by a line break is one separator. Empty CSV fields
  // and blank rows in a pasted column reserve a place in the preview.
  return input
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]*\n[ \t]*/g, '\n')
    .replace(/^[ \t]+|[ \t]+$/g, '')
    .replace(/\n$/, '') // A pasted spreadsheet column may end with a newline.
    .replace(/,\n/g, ',')
    .split(/[ \t]*,[ \t]*|\n|[^\S\n]+/)
    .map(value => value === '' ? null : Number(value));
}

// Use the same checks for the live preview and the regression calculation.
export function pairIssue(xs, ys) {
  const n = Math.max(xs.length, ys.length);
  if (n > MAX_PAIRS) {
    return { x: xs.length > MAX_PAIRS, y: ys.length > MAX_PAIRS, message: `Enter no more than ${MAX_PAIRS} pairs.` };
  }
  const firstGap = values => {
    const index = values.findIndex(value => !Number.isFinite(value));
    return index !== -1 ? index : values.length < n ? values.length : -1;
  };
  const xGap = firstGap(xs);
  const yGap = firstGap(ys);
  if (xGap !== -1 || yGap !== -1) {
    const describe = (values, axis, index) => {
      if (index === -1) return '';
      if (values[index] == null) return `Missing ${axis} in row ${index + 1}.`;
      return `Invalid ${axis} in row ${index + 1}.`;
    };
    const hint = xs.length !== ys.length
      ? 'X and Y must have the same number of values.'
      : 'Enter a finite number in each cell.';
    const message = [describe(xs, 'X', xGap), describe(ys, 'Y', yGap), hint]
      .filter(Boolean).join(' ');
    return { x: xGap !== -1, y: yGap !== -1, message };
  }
  if (n < 2) return { x: true, y: true, message: 'Enter at least two complete pairs.' };
  if (xs.every(x => x === xs[0])) {
    return { x: true, y: false, message: 'X must have at least two distinct values to fit a regression line.' };
  }
  return null;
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

// A repeated X can represent different observations. Never choose one arbitrarily.
export function predictionEntry(fit, x) {
  const predicted = predict(fit, x);
  if (!Number.isFinite(x) || !Number.isFinite(predicted)) return null;
  const matches = new Set(fit.points.filter(point => point.x === x).map(point => point.y));
  const actual = matches.size === 1 ? [...matches][0] : null;
  return { x, predicted, actual, multiple: matches.size > 1 };
}

export function residualFor(actual, predicted, meanY) {
  if (actual == null) return null;
  // Avoid scaling a perfect-fit residual plot to floating-point noise.
  const tolerance = Number.EPSILON * Math.abs(actual) + Number.EPSILON * Math.abs(predicted) + Number.EPSILON * Math.abs(meanY);
  return Math.abs(actual - predicted) <= tolerance ? 0 : actual - predicted;
}

export function fitRegression(xs, ys) {
  const n = xs.length;
  const issue = pairIssue(xs, ys);
  if (issue) throw new Error(issue.message);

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
    const residual = residualFor(y, predicted, meanY);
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
