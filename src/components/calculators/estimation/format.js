// Number formatting shared by the estimation calculators.

/** A plain decimal with up to `digits` significant digits and no exponent: 0.00025, not 2.5e-4. */
export function formatDecimal(value, digits = 6) {
  const rounded = Number(value.toPrecision(digits));
  if (rounded === 0) return '0';
  const decimals = Math.max(0, digits - 1 - Math.floor(Math.log10(Math.abs(rounded))));
  const text = rounded.toFixed(Math.min(100, decimals));
  return text.includes('.') ? text.replace(/0+$/, '').replace(/\.$/, '') : text;
}

/** A confidence level held as a fraction, shown as a percentage: 0.95 → "95%". */
export const formatLevel = (confidenceLevel) => `${formatDecimal(confidenceLevel * 100, 8)}%`;

/** The tail areas a confidence level leaves: α in total, α/2 on each side. */
export function tailAreas(confidenceLevel) {
  const alpha = 1 - confidenceLevel;
  return { alpha: formatDecimal(alpha), halfAlpha: formatDecimal(alpha / 2) };
}
