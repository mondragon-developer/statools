import React from 'react';

const STATUS = {
  true: { icon: '✓', words: 'Met' },
  false: { icon: '⚠️', words: 'Not met' },
  null: { icon: 'ℹ️', words: 'Note' },
};

/**
 * Checklist of the conditions behind a result. `pass` is true (met), false (not met),
 * or null (a note: the calculator cannot check it). The status is also given in words, because an
 * icon alone is not read out by a screen reader.
 */
const ConditionsList = ({ icon = '✅', title = 'Conditions Check', conditions, warning }) => (
  <div className="bg-white border-2 border-darkGrey/20 p-4 rounded-lg text-sm text-darkGrey">
    <h3 className="text-lg font-bold text-darkGrey mb-2"><span aria-hidden="true">{icon} </span>{title}</h3>
    <ul className="space-y-1">
      {conditions.map((condition) => {
        const status = STATUS[String(condition.pass)];
        return (
          <li key={condition.label} className="flex items-start gap-2">
            <span aria-hidden="true">{status.icon}</span>
            <span className={condition.pass === false ? 'text-red-700 font-medium' : ''}>
              <span className="sr-only">{status.words}: </span>
              {condition.label}
            </span>
          </li>
        );
      })}
    </ul>
    {warning && conditions.some(condition => condition.pass === false) && (
      <p className="mt-2 text-red-700 text-xs font-medium">{warning}</p>
    )}
  </div>
);

export default ConditionsList;
