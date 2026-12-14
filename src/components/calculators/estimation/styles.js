// Class names and chart colours shared by the estimation calculators (Confidence Interval
// and Sample Size), so both match the other calculators and each other.

export const inputClass = 'w-full p-2 border-2 border-darkGrey/20 rounded-lg focus:border-darkTeal focus:ring-2 focus:ring-darkTeal/30 outline-none';
export const fieldLabelClass = 'flex items-center text-darkGrey font-medium mb-1';
export const primaryButtonClass = 'mt-4 w-full bg-accent border-2 border-darkGrey text-darkGrey px-4 py-3 rounded-lg font-bold hover:bg-darkGrey hover:text-white transition-all';
export const secondaryButtonClass = 'flex-1 bg-darkTeal text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-darkTeal/80 transition-colors';

export const CHART_COLORS = {
  inside: { line: 'rgba(13, 104, 97, 0.9)', fill: 'rgba(78, 205, 196, 0.35)' },
  outside: { line: 'rgba(100, 100, 100, 0.8)', fill: 'rgba(100, 100, 100, 0.12)' },
  limit: 'rgba(138, 43, 226, 1)',
  estimate: 'rgba(180, 83, 9, 1)',
};
