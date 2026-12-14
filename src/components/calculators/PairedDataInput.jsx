import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { MAX_PAIRS } from '../../utils/linearRegression';

function VariableInput({ axis, role, name, values, text, invalid, onName, onText }) {
  const id = `corr-input-${axis.toLowerCase()}`;
  const label = `${axis} Variable (${role})`;
  const count = values.filter(Number.isFinite).length;
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <label htmlFor={id} className="font-semibold text-darkGrey">
          {label}{name.trim() && <span className="sr-only"> – {name.trim()}</span>}
        </label>
        <div className="flex flex-1 min-w-[10rem] items-center gap-2">
          <span aria-hidden="true">–</span>
          <input
            type="text"
            id={`corr-name-${axis.toLowerCase()}`}
            aria-label={`${axis} variable name (optional)`}
            placeholder="Name (optional)"
            maxLength={40}
            value={name}
            onChange={e => onName(e.target.value)}
            className="w-full min-w-0 rounded-md border border-darkTeal/60 bg-darkTeal/5 px-2 py-2 font-semibold text-darkTeal placeholder:font-normal placeholder:text-gray-600 focus:outline-darkTeal"
          />
        </div>
      </div>
      <textarea
        id={id}
        value={text}
        onChange={e => onText(e.target.value)}
        aria-invalid={invalid}
        aria-describedby={`corr-instructions ${id}-count corr-error`}
        rows={3}
        placeholder={axis === 'X' ? 'Example: 1, 2, 3, 4, 5' : 'Example: 10, 20, 30, 40, 50'}
        className="block w-full resize-y rounded-lg border-2 border-gray-400 p-3 focus:border-darkTeal focus:outline-darkTeal"
      />
      <p id={`${id}-count`} className="mt-1 text-sm text-darkGrey/80">Values: {count} / {MAX_PAIRS}</p>
    </div>
  );
}

function PairCell({ value }) {
  if (Number.isFinite(value)) return <td className="p-2">{value}</td>;
  return (
    <td className="bg-red-50 p-2 font-semibold text-red-800">
      {value == null ? 'Missing' : 'Invalid'}
    </td>
  );
}

export default function PairedDataInput({ x, y, issue, error }) {
  const count = Math.max(x.values.length, y.values.length);
  const message = issue?.message || error;
  return (
    <>
      <p className="mb-3 text-sm text-darkGrey" id="corr-instructions">
        Name each variable if you like. Enter values in matching order using commas, spaces or new lines.
      </p>
      <div className="grid md:grid-cols-2 gap-4 mb-4">
        <VariableInput {...x} axis="X" role="Independent" invalid={Boolean(issue?.x)} />
        <VariableInput {...y} axis="Y" role="Dependent" invalid={Boolean(issue?.y)} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        {count > 0 && <h3 id="pairs-title" className="font-bold text-darkGrey">Paired Data</h3>}
        <div id="corr-error" role="status" aria-atomic="true" className="text-sm">
          {message ? (
            <p className="flex items-start gap-2 font-medium text-red-800">
              <AlertCircle className="shrink-0" size={18} aria-hidden="true" />
              {message}
            </p>
          ) : count > 0 && (
            <p className="flex items-center gap-1.5 font-semibold text-darkTeal">
              <CheckCircle2 size={17} aria-hidden="true" />
              {count} complete pairs
            </p>
          )}
        </div>
      </div>
      {count > 0 && count <= MAX_PAIRS && (
        <div className="mb-4 max-h-64 overflow-auto rounded-lg border border-gray-300 focus:outline-darkTeal"
          tabIndex={0} role="region" aria-labelledby="pairs-title">
          <table className="w-full table-fixed text-center text-sm text-darkGrey tabular-nums" aria-labelledby="pairs-title">
            <thead className="sticky top-0 bg-darkTeal text-white">
              <tr>
                <th scope="col" className="w-14 p-2">Row</th>
                <th scope="col" className="p-2">X{x.name.trim() && ` – ${x.name.trim()}`}</th>
                <th scope="col" className="p-2">Y{y.name.trim() && ` – ${y.name.trim()}`}</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: count }, (_, i) => (
                <tr className="border-t border-gray-200 even:bg-gray-50 hover:bg-darkTeal/10" key={i}>
                  <th scope="row" className="p-2 font-medium text-gray-600">{i + 1}</th>
                  <PairCell value={x.values[i]} />
                  <PairCell value={y.values[i]} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
