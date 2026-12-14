import React, { useRef, useState } from 'react';
import { predictionEntry, residualFor } from '../../utils/linearRegression';
import { announcePolite } from '../../utils/announce';
import InfoIcon from './InfoIcon';

function PredictionRow({ entry, meanY, xName, yName }) {
  const { x, predicted, actual, multiple, id } = entry;
  const [value, setValue] = useState(actual?.toString() ?? '');
  const [badInput, setBadInput] = useState(false);
  const residual = residualFor(value === '' ? null : Number(value), predicted, meanY);
  const invalid = badInput || (residual !== null && !Number.isFinite(residual));
  const hint = invalid ? 'Enter a valid number.' : multiple && !value ? 'Multiple matches' : '';

  return (
    <tr className="border-t border-gray-200 even:bg-gray-50 first:bg-darkTeal/5">
      <th className="p-1 sm:p-3 font-semibold" scope="row">{x}</th>
      <td className="p-1 sm:p-3 font-bold text-darkTeal">{predicted.toFixed(4)}</td>
      <td className="px-1 py-2">
        <input
          type="number" step="any"
          aria-label={`Actual ${yName} for ${xName} ${x}, prediction ${id}`}
          aria-describedby={hint ? `actual-hint-${id}` : undefined}
          aria-invalid={invalid}
          placeholder="Enter"
          value={value}
          onChange={e => {
            setBadInput(e.target.validity.badInput);
            setValue(e.target.value);
          }}
          className="w-full max-w-36 rounded-md border border-gray-500 bg-white px-1 py-2 text-center placeholder:text-gray-600 focus:outline-darkTeal [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        {hint && <p id={`actual-hint-${id}`} className={invalid ? 'text-xs text-red-800' : 'text-xs'}>{hint}</p>}
      </td>
      <td className="p-1 sm:p-3 font-semibold" aria-live="polite" aria-atomic="true">
        {invalid || residual === null
          ? <><span aria-hidden="true">—</span><span className="sr-only">Waiting for actual value</span></>
          : <><span className="sr-only">Residual </span>{residual.toFixed(4).replace(/^-0\.0000$/, '0.0000')}</>}
      </td>
    </tr>
  );
}

export default function RegressionPredictions({ fit, xName, yName }) {
  const [history, setHistory] = useState([]);
  const [error, setError] = useState('');
  const input = useRef(null);
  const scrollArea = useRef(null);

  function addPrediction(event) {
    event.preventDefault();
    const entry = predictionEntry(fit, input.current.valueAsNumber);
    if (!entry) {
      setError(`Enter a valid number for ${xName}.`);
      input.current.focus();
      return;
    }
    setError('');
    setHistory(rows => [{ ...entry, id: rows.length + 1 }, ...rows]);
    if (scrollArea.current) scrollArea.current.scrollTop = 0;
    input.current.value = '';
    announcePolite(`Predicted ${yName} for ${xName} ${entry.x} is ${entry.predicted.toFixed(4)}. Added to prediction history.`);
  }

  return (
    <section className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-6 text-darkGrey" aria-labelledby="predict-heading">
      <h2 id="predict-heading" className="text-xl font-bold mb-4 flex items-center gap-2">
        Make Predictions
        <InfoIcon info="Each prediction uses the fitted line. Editing an actual value in the history does not change that line." />
      </h2>
      <form onSubmit={addPrediction} noValidate className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[200px]">
          <label htmlFor="corr-prediction-x" className="block font-semibold mb-2">Enter {xName} value</label>
          <input
            id="corr-prediction-x" ref={input} type="number" step="any" required
            aria-invalid={!!error} aria-describedby="prediction-error"
            onChange={() => setError('')}
            placeholder={`Enter ${xName} value`}
            className="w-full p-3 border-2 border-gray-400 rounded-lg focus:border-darkTeal focus:outline-darkTeal"
          />
        </div>
        <button type="submit" className="px-6 py-3 bg-darkTeal text-white rounded-lg hover:bg-darkTeal/90 font-semibold">
          Predict {yName}
        </button>
      </form>
      <p id="prediction-error" className="text-red-800 text-sm empty:hidden mt-2" role="status">{error}</p>
      {history.length > 0 && (
        <>
          <div className="mt-5 mb-2 flex flex-wrap gap-2 justify-between items-center">
            <h3 id="history-heading" className="font-bold">Prediction History</h3>
            <button
              type="button" className="py-1 font-semibold text-sm text-darkTeal underline underline-offset-4"
              onClick={() => {
                setHistory([]);
                input.current.focus();
                announcePolite('Prediction history cleared.');
              }}
            >
              Clear history
            </button>
          </div>
          <p className="text-sm mb-3">
            A unique match fills in the actual value. You can enter or edit it here without changing the line.
          </p>
          <div ref={scrollArea} className="max-h-80 overflow-auto rounded-lg border border-gray-300 -mx-2 sm:mx-0"
            tabIndex={0} role="region" aria-labelledby="history-heading">
            <table className="w-full text-center tabular-nums text-xs sm:text-base" aria-labelledby="history-heading">
              <thead className="sticky top-0 bg-darkTeal text-white">
                <tr>
                  <th scope="col" className="px-1 py-2 sm:p-3"><span className="sm:hidden" aria-hidden="true">X</span><span className="sr-only sm:not-sr-only">{xName}</span></th>
                  <th scope="col" className="px-1 py-2 sm:p-3">Predicted <span className="sr-only sm:not-sr-only">{yName}</span></th>
                  <th scope="col" className="px-1 py-2 sm:p-3 w-[30%] sm:w-1/4">Actual <span className="sr-only sm:not-sr-only">{yName}</span></th>
                  <th scope="col" className="px-1 py-2 sm:p-3">Residual</th>
                </tr>
              </thead>
              <tbody>
                {history.map(entry => (
                  <PredictionRow key={entry.id} entry={entry} meanY={fit.meanY} xName={xName} yName={yName} />
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-sm"><strong>Residual = actual − predicted.</strong> A positive residual means the prediction was too low. A negative one means it was too high.</p>
          <p className="mt-2 text-xs text-gray-600">Newest first. Changing the data or leaving this page clears the history.</p>
        </>
      )}
    </section>
  );
}
