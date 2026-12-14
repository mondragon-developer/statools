import React, { useMemo } from 'react';
import { Chart as ChartJS, LinearScale, PointElement, LineElement, Tooltip, Legend } from 'chart.js';
import { Scatter } from 'react-chartjs-2';

ChartJS.register(LinearScale, PointElement, LineElement, Tooltip, Legend);

const format = value => Number(value.toPrecision(6)).toString();

function axis(text) {
  return {
    type: 'linear',
    title: { display: true, text, color: '#2A2A2A', font: { size: 14, weight: 'bold' } },
    ticks: { maxTicksLimit: 8, color: '#454545' },
  };
}

export default function RegressionPlot({ result, xName, yName, residual = false }) {
  const { points, line } = result;
  const data = useMemo(() => ({
    datasets: [
      {
        label: residual ? 'Residuals' : 'Data Points',
        data: residual ? points.map(p => ({ x: p.x, y: p.residual })) : points,
        showLine: false,
        backgroundColor: residual ? '#FCA5A5' : '#4ECDC4',
        borderColor: residual ? '#B91C1C' : '#0D6861',
        borderWidth: 1.5,
        pointRadius: points.length > 100 ? 3 : 5,
        pointHoverRadius: 7,
        pointHitRadius: 5,
      },
      {
        label: residual ? 'Zero Line' : 'Regression Line',
        data: residual ? line.map(p => ({ x: p.x, y: 0 })) : line,
        showLine: true,
        tension: 0,
        pointRadius: 0,
        pointHoverRadius: 0,
        pointStyle: 'line',
        borderColor: residual ? '#454545' : '#B45309',
        borderWidth: residual ? 2 : 3,
        borderDash: residual ? [5, 5] : [],
      },
    ],
  }), [points, line, residual]);

  const options = useMemo(() => {
    const y = axis(residual ? 'Residuals' : yName === 'Y' ? 'Y Variable' : yName);
    if (residual) {
      // Use equal distances above and below zero, including an exact fit.
      const extent = Math.max(...points.map(p => Math.abs(p.residual))) || 1;
      y.suggestedMin = -extent;
      y.suggestedMax = extent;
    }
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      scales: { x: axis(xName === 'X' ? 'X Variable' : xName), y },
      plugins: {
        legend: { labels: { usePointStyle: true, color: '#2A2A2A', padding: 16 } },
        tooltip: {
          filter: item => item.datasetIndex === 0,
          callbacks: {
            label({ dataIndex }) {
              const p = points[dataIndex];
              return [`${xName}: ${p.x}`, `Observed ${yName}: ${p.y}`, `Predicted ${yName}: ${format(p.predicted)}`, `Residual: ${format(p.residual)}`];
            },
          },
        },
      },
    };
  }, [points, residual, xName, yName]);

  const title = residual ? 'Residual Plot' : 'Scatter Plot with Regression Line';
  return (
    <figure className="mt-5">
      <figcaption className="text-center text-darkGrey font-semibold">{title}</figcaption>
      {/* Chart.js sizes the canvas from its immediate parent. Give each plot its own height. */}
      <div className={residual ? 'relative h-72 sm:h-80' : 'relative h-80 sm:h-96 lg:h-[28rem]'}>
        <Scatter data={data} options={options} aria-label={`${title}: ${residual ? "residuals" : yName} versus ${xName}`} />
      </div>
    </figure>
  );
}
