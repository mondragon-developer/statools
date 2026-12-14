import { Chart as ChartJS, LinearScale, LineElement, PointElement, Title, Tooltip, Legend, Filler } from 'chart.js';

// Everything the estimation charts draw is a line or a point on linear axes.
ChartJS.register(LinearScale, LineElement, PointElement, Title, Tooltip, Legend, Filler);

// Chart.js animates by default; skip it for people who asked their system for less motion.
// Spread the result into a chart's options.
export function chartMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? { animation: false } : {};
}
