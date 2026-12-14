import React from 'react';
import { secondaryButtonClass } from './styles';

/** The three actions under a chart: enlarge it, copy the results, download the image. */
const ChartActions = ({ onEnlarge, onCopy, copied, onDownload }) => (
  <div className="mt-3 flex flex-col sm:flex-row gap-2">
    <button type="button" onClick={onEnlarge} className={secondaryButtonClass}>
      <span aria-hidden="true">🔍 </span>View Larger Chart
    </button>
    <button type="button" onClick={onCopy} className={secondaryButtonClass}>
      <span aria-hidden="true">{copied ? '✓ ' : '📋 '}</span>{copied ? 'Copied!' : 'Copy Results'}
    </button>
    <button type="button" onClick={onDownload} className={secondaryButtonClass}>
      <span aria-hidden="true">🖼️ </span>Download PNG
    </button>
  </div>
);

export default ChartActions;
