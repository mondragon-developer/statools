import React from 'react';
import { secondaryButtonClass } from './styles';

const COPY_LABELS = {
  idle: { icon: '📋 ', text: 'Copy Results' },
  copied: { icon: '✓ ', text: 'Copied!' },
  failed: { icon: '⚠️ ', text: 'Copy failed' },
};

/**
 * The actions under a chart: enlarge it, copy the results, download the image.
 * The two chart buttons appear only when `hasChart` is true. `copyStatus` comes from
 * useCopyToClipboard.
 */
const ChartActions = ({ hasChart = true, onEnlarge, onCopy, copyStatus = 'idle', onDownload }) => (
  <div className="mt-3 flex flex-col sm:flex-row gap-2">
    {hasChart && (
      <button type="button" onClick={onEnlarge} className={secondaryButtonClass}>
        <span aria-hidden="true">🔍 </span>View Larger Chart
      </button>
    )}
    <button type="button" onClick={onCopy} className={secondaryButtonClass}>
      <span aria-hidden="true">{COPY_LABELS[copyStatus].icon}</span>{COPY_LABELS[copyStatus].text}
    </button>
    {hasChart && (
      <button type="button" onClick={onDownload} className={secondaryButtonClass}>
        <span aria-hidden="true">🖼️ </span>Download PNG
      </button>
    )}
  </div>
);

export default ChartActions;
