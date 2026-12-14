import React from 'react';

/** "Try a Real Scenario": story examples that fill in the calculator and say what to expect. */
const ScenarioPicker = ({ scenarios, onPick, intro }) => (
  <div className="mt-6 bg-white border-2 border-darkGrey/20 p-4 rounded-lg">
    <h3 className="text-lg font-bold text-darkGrey mb-2">Try a Real Scenario</h3>
    <p className="text-xs text-darkGrey/70 mb-2">{intro}</p>
    <div className="grid md:grid-cols-2 gap-2">
      {scenarios.map((scenario) => (
        <button
          key={scenario.name}
          type="button"
          onClick={() => onPick(scenario)}
          className="flex flex-col items-start p-3 text-left bg-platinum hover:bg-darkTeal/20 rounded transition-colors text-sm text-darkGrey"
        >
          <span className="block font-medium">
            <span className="sr-only">Load scenario: </span>
            {scenario.name}
          </span>
          <span className="block text-xs text-darkGrey/70 mt-1">{scenario.description}</span>
          <span className="block text-xs text-darkTeal mt-1 italic">What to expect: {scenario.expectedOutcome}</span>
        </button>
      ))}
    </div>
  </div>
);

export default ScenarioPicker;
