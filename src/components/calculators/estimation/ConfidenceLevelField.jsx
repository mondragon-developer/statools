import React from 'react';
import NumberField from './NumberField';

const COMMON_LEVELS = ['90', '95', '98', '99'];

/** Confidence level as a percentage: type any value, or pick a common one. */
const ConfidenceLevelField = ({ value, onChange, fieldProps }) => (
  <NumberField
    label="Confidence Level (%)"
    info="How often this method captures the true value over many repeated samples. Higher confidence needs a wider interval or a larger sample. 95 is the most common choice."
    name="confidenceLevel"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    fieldProps={fieldProps}
    placeholder="e.g., 95"
  >
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Common confidence levels">
      {COMMON_LEVELS.map(level => (
        <button
          key={level}
          type="button"
          onClick={() => onChange(level)}
          aria-pressed={value === level}
          aria-label={`${level}% confidence`}
          className={`px-3 py-1 rounded font-medium text-sm ${
            value === level ? 'bg-darkTeal text-white' : 'bg-white text-darkGrey hover:bg-darkTeal/20'
          }`}
        >
          {level}%
        </button>
      ))}
    </div>
  </NumberField>
);

export default ConfidenceLevelField;
