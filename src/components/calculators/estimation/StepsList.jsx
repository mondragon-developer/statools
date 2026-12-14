import React from 'react';

/**
 * The arithmetic behind a result, one numbered line per step. Each step has a `title`,
 * a short `note` in words, and the `math` with the numbers filled in.
 */
const StepsList = ({ steps }) => (
  <div className="bg-white border-2 border-darkGrey/20 p-4 rounded-lg text-sm text-darkGrey">
    <h3 className="text-lg font-bold text-darkGrey mb-2"><span aria-hidden="true">🧮 </span>The Math, Step by Step</h3>
    <ol className="list-decimal list-inside space-y-2">
      {steps.map(step => (
        <li key={step.title}>
          <strong>{step.title}</strong> — {step.note}:
          <p className="font-mono ml-5 break-words">{step.math}</p>
        </li>
      ))}
    </ol>
    <p className="mt-3 text-xs text-darkGrey/80">
      Each step is worked out with the full, unrounded values. If you redo it with the rounded numbers shown
      here, your last digit may differ slightly.
    </p>
  </div>
);

export default StepsList;
