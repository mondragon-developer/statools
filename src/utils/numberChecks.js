// Input guards shared by the estimation calculators. Each one throws an InputError whose
// message is written for a student, so the calculator can show it as it is. `field` names
// the input at fault, which lets the page mark that input as invalid and move focus to it.

export class InputError extends RangeError {
  constructor(message, field) {
    super(message);
    this.name = 'InputError';
    this.field = field;
  }
}

// Text from a form field to a number; a blank field is "not a number", never 0.
export function parseNumber(text) {
  return String(text ?? '').trim() === '' ? NaN : Number(text);
}

export function requireNumber(value, name, field) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new InputError(`Please enter a valid number for ${name}.`, field);
  }
  return value;
}

export function requirePositive(value, name, field) {
  if (requireNumber(value, name.toLowerCase(), field) <= 0) {
    throw new InputError(`${name} must be greater than 0.`, field);
  }
  return value;
}

export function requireWholeNumber(value, name, field, minimum = 0) {
  if (!Number.isInteger(requireNumber(value, name.toLowerCase(), field))) {
    throw new InputError(`${name} must be a whole number.`, field);
  }
  if (value < minimum) throw new InputError(`${name} must be at least ${minimum}.`, field);
  return value;
}

// The confidence level is typed as a percentage. A value under 1 is almost always 0.95
// typed in place of 95, so it gets its own message instead of a tiny, useless interval.
export function confidenceLevelFromPercent(text) {
  const percent = parseNumber(text);
  if (percent > 0 && percent < 1) {
    throw new InputError(`Enter the confidence level as a percentage: for ${Number((percent * 100).toPrecision(6))}%, type ${Number((percent * 100).toPrecision(6))}, not ${percent}.`, 'confidenceLevel');
  }
  return requireConfidenceLevel(percent / 100);
}

// Past this level the tail area is too small for the critical value to be computed reliably.
export const MAX_CONFIDENCE_LEVEL = 0.999999;

// Confidence level as a fraction: 95% is 0.95.
export function requireConfidenceLevel(confidenceLevel) {
  if (typeof confidenceLevel !== 'number' || !(confidenceLevel > 0 && confidenceLevel < 1)) {
    throw new InputError('Confidence level must be greater than 0% and less than 100% (commonly 90%, 95%, or 99%).', 'confidenceLevel');
  }
  if (confidenceLevel > MAX_CONFIDENCE_LEVEL) {
    throw new InputError('Confidence level must be 99.9999% or lower (commonly 90%, 95%, or 99%).', 'confidenceLevel');
  }
  return confidenceLevel;
}
