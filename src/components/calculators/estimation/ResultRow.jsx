import React from 'react';
import InfoIcon from '../InfoIcon';

/** One "label: value" line of a results box, with an optional explanation. */
const ResultRow = ({ label, value, info }) => (
  <div className="flex flex-wrap justify-between items-center gap-x-3">
    <dt className="font-medium flex items-center">
      {label}:
      {info && <InfoIcon info={info} />}
    </dt>
    <dd className="font-mono font-bold text-right ml-auto min-w-0 break-words">{value}</dd>
  </div>
);

export default ResultRow;
