import { announcePolite } from './announce';

// Saves a Chart.js chart as a PNG on a white background (the canvas itself is transparent).
export function downloadChartPng(chart, fileName) {
  if (!chart) return;
  const source = chart.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const context = canvas.getContext('2d');
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(source, 0, 0);
  const link = document.createElement('a');
  link.href = canvas.toDataURL('image/png');
  link.download = fileName;
  link.click();
  announcePolite('Chart image downloaded.');
}
