import React from 'react';
import InfoIcon from '../InfoIcon';

/** One "label: value" line of a results box, with an optional explanation. */
const ResultRow = ({ label, value, info }) => (
  <div className="flex justify-between items-center gap-3">
    <dt className="font-medium flex items-center">
      {label}:
      {info && <InfoIcon info={info} />}
    </dt>
    <dd className="font-mono font-bold text-right whitespace-nowrap">{value}</dd>
  </div>
);

export default ResultRow;
