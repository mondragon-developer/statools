/**
 * SampleSizeCalculator.jsx
 *
 * Minimum sample size needed to estimate a population proportion or a population mean
 * within a chosen margin of error at a chosen confidence level. Shows the answer, every
 * step of the arithmetic, how the answer changes with the confidence level, and a chart
 * of margin of error against sample size.
 *
 * The statistics live in src/utils/sampleSize.js; this file only collects the inputs
 * and presents the result.
 */

import React, { useMemo, useRef, useState } from 'react';
import { Line } from 'react-chartjs-2';
import InfoIcon from './InfoIcon';
import { chartMotion } from './estimation/chartSetup';
import ConfidenceLevelField from './estimation/ConfidenceLevelField';
import NumberField from './estimation/NumberField';
import ResultRow from './estimation/ResultRow';
import ConditionsList from './estimation/ConditionsList';
import StepsList from './estimation/StepsList';
import ScenarioPicker from './estimation/ScenarioPicker';
import ChartModal from './estimation/ChartModal';
import ChartActions from './estimation/ChartActions';
import { CHART_COLORS, inputClass, primaryButtonClass } from './estimation/styles';
import { formatLevel, tailAreas } from './estimation/format';
import useDocumentTitle from '../../hooks/useDocumentTitle';
import useFieldError from '../../hooks/useFieldError';
import useCopyToClipboard from '../../hooks/useCopyToClipboard';
import { announcePolite } from '../../utils/announce';
import { downloadChartPng } from '../../utils/chartExport';
import { InputError, parseNumber, confidenceLevelFromPercent } from '../../utils/numberChecks';
import { proportionSampleSize, meanSampleSize, marginCurve } from '../../utils/sampleSize';

const PARAMETERS = { PROPORTION: 'proportion', MEAN: 'mean' };

const DEFAULT_INPUTS = {
  proportion: { marginOfError: '0.03', hasEstimate: 'no', estimatedProportion: '' },
  mean: { marginOfError: '2', standardDeviation: '10' },
};

const COMPARISON_LEVELS = [0.90, 0.95, 0.99];

/**
 * Story-based examples with their expected answers, so students can predict the
 * outcome before pressing Calculate.
 */
const SCENARIOS = [
  {
    name: 'Election Poll (no earlier estimate)',
    parameter: PARAMETERS.PROPORTION,
    confidenceLevel: '95',
    inputs: { marginOfError: '0.03', hasEstimate: 'no', estimatedProportion: '' },
    description: 'A pollster wants a candidate\'s support within 3 percentage points at 95% confidence, with no earlier poll to go on.',
    expectedOutcome: 'n = 1,068. This is why so many national polls interview about 1,000 people.',
  },
  {
    name: 'Defect Rate (earlier estimate)',
    parameter: PARAMETERS.PROPORTION,
    confidenceLevel: '99',
    inputs: { marginOfError: '0.02', hasEstimate: 'yes', estimatedProportion: '0.10' },
    description: 'Past batches had about 10% defects. Estimate the defect rate within 2 percentage points at 99% confidence.',
    expectedOutcome: 'n = 1,493. Using the earlier 10% instead of 0.5 cuts the sample from 4,147.',
  },
  {
    name: 'Study Time (mean)',
    parameter: PARAMETERS.MEAN,
    confidenceLevel: '95',
    inputs: { marginOfError: '2', standardDeviation: '10' },
    description: 'Estimate mean weekly study time within 2 hours at 95% confidence, when σ is about 10 hours.',
    expectedOutcome: 'n = 97. The formula gives 96.04, and a sample size always rounds up.',
  },
  {
    name: 'IQ Scores (mean)',
    parameter: PARAMETERS.MEAN,
    confidenceLevel: '90',
    inputs: { marginOfError: '3', standardDeviation: '15' },
    description: 'Estimate the mean IQ of a group within 3 points at 90% confidence, using σ = 15.',
    expectedOutcome: 'n = 68. Lower confidence and a wider margin both shrink the sample.',
  },
];

const formatValue = (value) => value.toFixed(4);
const formatSize = (size) => size.toLocaleString('en-US');
const trim = (value) => String(Number(value.toPrecision(10)));

const isProportionResult = (result) => result.parameter === PARAMETERS.PROPORTION;

/**
 * Runs the same problem again with a different confidence level or margin of error.
 * Returns null when that variation cannot be calculated (a sample too large to count),
 * so a "what if" line is left out instead of breaking the page.
 */
const solveVariation = (result, changes) => {
  try {
    return isProportionResult(result)
      ? proportionSampleSize({
        marginOfError: result.marginOfError,
        confidenceLevel: result.confidenceLevel,
        estimatedProportion: result.proportionUsed,
        ...changes,
      })
      : meanSampleSize({
        marginOfError: result.marginOfError,
        confidenceLevel: result.confidenceLevel,
        standardDeviation: result.standardDeviation,
        ...changes,
      });
  } catch (problem) {
    if (!(problem instanceof InputError)) throw problem;
    return null;
  }
};

// Halving E multiplies n by about four, except for tiny samples where rounding up dominates.
const isAboutFourTimes = (smaller, larger) => {
  const ratio = larger.sampleSize / smaller.sampleSize;
  return ratio > 3.5 && ratio < 4.5;
};

/** The arithmetic behind the answer, one line per step, with the numbers filled in. */
const buildSteps = (result) => {
  const { halfAlpha } = tailAreas(result.confidenceLevel);
  const z = formatValue(result.criticalValue);
  const margin = trim(result.marginOfError);
  const p = isProportionResult(result) ? trim(result.proportionUsed) : null;
  return [
    {
      title: 'Critical value',
      note: `${formatLevel(result.confidenceLevel)} in the middle leaves α/2 = ${halfAlpha} in each tail`,
      math: `z* = ${z} (standard normal)`,
    },
    {
      title: 'Put the numbers in the formula',
      note: isProportionResult(result)
        ? (result.usedPriorEstimate ? 'using your earlier estimate for p̂' : 'no earlier estimate, so p̂ = 0.5, the value that makes p̂(1 − p̂) largest')
        : 'σ is your planning value for the standard deviation',
      math: isProportionResult(result)
        ? `n = p̂(1 − p̂)(z*/E)² = ${p} × ${trim(1 - result.proportionUsed)} × (${z} / ${margin})²`
        : `n = (z* × σ / E)² = (${z} × ${trim(result.standardDeviation)} / ${margin})²`,
    },
    {
      title: 'Work it out',
      note: 'the exact value the formula gives',
      math: `n = ${formatValue(result.rawSize)}`,
    },
    {
      title: 'Round up',
      note: 'always up to the next whole number, because rounding down would miss your margin of error',
      math: `n = ${formatSize(result.sampleSize)}`,
    },
  ];
};

/** Things the formula cannot check for the student. */
const planningNotes = (result) => [
  { label: 'The sample must be random. A large sample collected in a biased way is still biased.', pass: null },
  isProportionResult(result)
    ? {
      label: result.usedPriorEstimate
        ? `Your earlier estimate p̂ = ${trim(result.proportionUsed)} is a planning value. If the true proportion is closer to 0.5, you will need more data.`
        : 'With no earlier estimate, p̂ = 0.5 is the cautious choice: any other value would need a smaller sample.',
      pass: null,
    }
    : {
      label: 'σ is a planning value: use a past study, a pilot sample, or range ÷ 4. If the real spread is larger, you will need more data.',
      pass: null,
    },
  { label: 'Not everyone answers. Invite more than n so that at least n take part.', pass: null },
  { label: 'The formula assumes the population is much larger than the sample.', pass: null },
];

/** Chart.js data: margin of error against sample size, the target line, and the answer. */
const buildChartData = (result, curve) => ({
  datasets: [
    {
      label: 'Margin of error at each sample size',
      data: curve.map(point => ({ x: point.n, y: point.margin })),
      borderColor: CHART_COLORS.inside.line,
      backgroundColor: CHART_COLORS.inside.fill,
      borderWidth: 3,
      pointRadius: 0,
      pointHitRadius: 6,
      tension: 0.2,
    },
    {
      label: 'Your target margin of error (E)',
      data: [{ x: curve[0].n, y: result.marginOfError }, { x: curve.at(-1).n, y: result.marginOfError }],
      borderColor: CHART_COLORS.limit,
      backgroundColor: CHART_COLORS.limit,
      borderWidth: 2,
      borderDash: [6, 4],
      pointRadius: 0,
      pointHitRadius: 0,
    },
    {
      label: 'Required sample size (n)',
      data: [{ x: result.sampleSize, y: result.achievedMargin }],
      borderColor: CHART_COLORS.estimate,
      backgroundColor: CHART_COLORS.estimate,
      pointStyle: 'triangle',
      pointRadius: 9,
      pointHoverRadius: 9,
      showLine: false,
    },
  ],
});

const buildChartOptions = (curve) => ({
  responsive: true,
  maintainAspectRatio: false,
  ...chartMotion(),
  plugins: {
    legend: { display: true, position: 'bottom', labels: { usePointStyle: true } },
    tooltip: {
      filter: (item) => item.datasetIndex !== 1,
      callbacks: {
        title: (items) => (items.length ? `n = ${formatSize(items[0].parsed.x)}` : ''),
        label: (context) => `Margin of error = ${formatValue(context.parsed.y)}`,
      },
    },
  },
  scales: {
    x: {
      type: 'linear',
      min: curve[0].n,
      max: curve.at(-1).n,
      title: { display: true, text: 'Sample size (n)' },
      ticks: { precision: 0 },
    },
    y: {
      beginAtZero: true,
      title: { display: true, text: 'Margin of error (E)' },
    },
  },
});

const SampleSizeCalculator = () => {
  useDocumentTitle('Sample Size Calculator');

  const [parameter, setParameter] = useState(PARAMETERS.PROPORTION);
  const [confidenceLevel, setConfidenceLevel] = useState('95');
  const [inputs, setInputs] = useState(DEFAULT_INPUTS.proportion);
  const [result, setResult] = useState(null);
  const [showChartModal, setShowChartModal] = useState(false);
  const [copyStatus, copy] = useCopyToClipboard();
  const fieldError = useFieldError('ss');
  const chartRef = useRef(null);

  const isProportion = parameter === PARAMETERS.PROPORTION;
  const hasEstimate = inputs.hasEstimate === 'yes';

  const handleChange = (e) => setInputs({ ...inputs, [e.target.name]: e.target.value });

  // A new choice may remove the field an error message was about, so the message goes too.
  const handleChoice = (e) => {
    handleChange(e);
    fieldError.clear();
  };

  const reset = () => {
    setResult(null);
    fieldError.clear();
  };

  const handleParameterChange = (e) => {
    setParameter(e.target.value);
    setInputs(DEFAULT_INPUTS[e.target.value]);
    reset();
  };

  const applyScenario = (scenario) => {
    setParameter(scenario.parameter);
    setConfidenceLevel(scenario.confidenceLevel);
    setInputs(scenario.inputs);
    reset();
    announcePolite(`Loaded scenario: ${scenario.name}. Press Calculate Sample Size to run it.`);
  };

  const calculate = (e) => {
    e.preventDefault();
    const marginOfError = parseNumber(inputs.marginOfError);
    try {
      const level = confidenceLevelFromPercent(confidenceLevel);
      const answer = isProportion
        ? proportionSampleSize({
          marginOfError,
          confidenceLevel: level,
          estimatedProportion: hasEstimate ? parseNumber(inputs.estimatedProportion) : undefined,
        })
        : meanSampleSize({
          marginOfError,
          confidenceLevel: level,
          standardDeviation: parseNumber(inputs.standardDeviation),
        });
      setResult(answer);
      fieldError.clear();
      announcePolite(`Required sample size: ${formatSize(answer.sampleSize)}.`);
    } catch (problem) {
      if (!(problem instanceof InputError)) throw problem;
      setResult(null);
      fieldError.report(problem);
    }
  };

  const curve = useMemo(() => (result ? marginCurve(result) : []), [result]);
  const chartData = useMemo(() => (result ? buildChartData(result, curve) : null), [result, curve]);
  const chartOptions = useMemo(() => (result ? buildChartOptions(curve) : null), [result, curve]);

  // The same problem at the usual confidence levels, and with half the margin of error.
  const comparison = useMemo(() => {
    if (!result) return [];
    const levels = [...new Set([...COMPARISON_LEVELS, result.confidenceLevel])].sort((a, b) => a - b);
    return levels.map(level => solveVariation(result, { confidenceLevel: level })).filter(Boolean);
  }, [result]);
  const halfMargin = useMemo(
    () => (result ? solveVariation(result, { marginOfError: result.marginOfError / 2 }) : null),
    [result],
  );

  const level = result ? formatLevel(result.confidenceLevel) : '';
  const parameterWords = result && isProportionResult(result) ? 'population proportion' : 'population mean';
  const marginWords = result
    ? (isProportionResult(result)
      ? `±${trim(result.marginOfError)} (${trim(result.marginOfError * 100)} percentage points)`
      : `±${trim(result.marginOfError)}`)
    : '';
  const interpretation = result
    ? `To estimate the ${parameterWords} within ${marginWords} with ${level} confidence, you need a random sample of at least ${formatSize(result.sampleSize)}.`
    : '';
  const chartSummary = result
    ? `Line chart of margin of error against sample size. The margin of error falls from ${formatValue(curve[0].margin)} at n = ${formatSize(curve[0].n)} to ${formatValue(curve.at(-1).margin)} at n = ${formatSize(curve.at(-1).n)}, and reaches your target of ${trim(result.marginOfError)} at n = ${formatSize(result.sampleSize)}.`
    : '';
  const steps = result ? buildSteps(result) : [];

  const copyResults = () => {
    const rows = [
      ['Sample Size', isProportionResult(result) ? 'To estimate a proportion' : 'To estimate a mean'],
      ['Confidence level', level],
      ['Margin of error (E)', trim(result.marginOfError)],
      isProportionResult(result)
        ? ['Proportion used (p̂)', trim(result.proportionUsed)]
        : ['Standard deviation (σ)', trim(result.standardDeviation)],
      ['Critical value (z*)', formatValue(result.criticalValue)],
      ['Formula result', formatValue(result.rawSize)],
      ['Required sample size (n)', result.sampleSize],
      ['Achieved margin of error', trim(Number(result.achievedMargin.toPrecision(4)))],
      ['Interpretation', interpretation],
    ];
    copy(rows.map(row => row.join('\t')).join('\n'));
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto bg-white rounded-lg shadow-lg p-6">
        <h2 className="text-3xl font-bold text-darkGrey mb-2">
          Sample Size Calculator
        </h2>
        <p className="text-darkGrey opacity-80 mb-4">Find how many observations you need for a chosen margin of error</p>

        {/* Educational explanation section */}
        <div className="mb-6 p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
          <h3 className="text-lg font-semibold text-darkGrey mb-2">
            <span aria-hidden="true">📏 </span>How Many Do I Need?
          </h3>
          <p className="text-darkGrey mb-3">
            A confidence interval is <strong>estimate ± margin of error</strong>. Before collecting data you can turn
            that around: decide how small the margin of error (E) must be and how confident you want to be, and solve
            for the <em>sample size</em> that delivers it.
          </p>

          <div className="grid md:grid-cols-2 gap-4 text-sm text-darkGrey">
            <div>
              <h4 className="font-semibold mb-1"><span aria-hidden="true">🔑 </span>The Formulas:</h4>
              <ul className="list-disc list-inside space-y-1">
                <li>Proportion: n = p̂(1 − p̂)(z*/E)²</li>
                <li>No earlier estimate of p̂? Use 0.5, giving n = 0.25(z*/E)²</li>
                <li>Mean: n = (z* × σ / E)²</li>
                <li>Always round <strong>up</strong> to the next whole number</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-1"><span aria-hidden="true">⚠️ </span>What Changes the Answer:</h4>
              <ul className="list-disc list-inside space-y-1">
                <li>Half the margin of error needs about <strong>four times</strong> the sample</li>
                <li>More confidence needs a larger sample</li>
                <li>More spread in the population (a larger σ, or p̂ near 0.5) needs a larger sample</li>
                <li>The size of the population does not appear in the formula</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 p-3 bg-white rounded-lg border border-blue-200 text-sm text-darkGrey">
            <h4 className="font-semibold mb-2"><span aria-hidden="true">✏️ </span>Worked Example: a poll</h4>
            <p>
              You want a candidate's support within 3 percentage points (E = 0.03) at 95% confidence, and you have no
              earlier poll. Use p̂ = 0.5 and z* = 1.96: n = 0.5 × 0.5 × (1.96 / 0.03)² ≈ 1067.1. Round up to
              {' '}<strong>n = 1,068</strong>. These values are already loaded below — press Calculate Sample Size and verify!
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Input Controls */}
          <form className="min-w-0 space-y-4" onSubmit={calculate} noValidate>
            <div className="bg-platinum p-4 rounded-lg">
              <h3 className="text-xl font-bold text-darkGrey mb-4">Study Configuration</h3>
              <div className="space-y-3">
                <div>
                  <label htmlFor="ss-parameter" className="block text-darkGrey font-medium mb-2">What will you estimate?</label>
                  <select id="ss-parameter" value={parameter} onChange={handleParameterChange} className={inputClass}>
                    <option value={PARAMETERS.PROPORTION}>A Proportion</option>
                    <option value={PARAMETERS.MEAN}>A Mean</option>
                  </select>
                </div>

                <ConfidenceLevelField
                  value={confidenceLevel}
                  onChange={setConfidenceLevel}
                  fieldProps={fieldError.fieldProps('confidenceLevel')}
                />
              </div>
            </div>

            <div className="bg-platinum p-4 rounded-lg">
              <h3 className="text-xl font-bold text-darkGrey mb-4">Input Values</h3>
              <div className="space-y-3">
                <NumberField
                  label="Margin of Error (E)"
                  info={isProportion
                    ? 'How far the estimate may be from the truth, as a decimal. For 3 percentage points, enter 0.03'
                    : 'How far the estimate may be from the truth, in the same units as your data. For "within 2 hours", enter 2'}
                  name="marginOfError"
                  value={inputs.marginOfError}
                  onChange={handleChange}
                  fieldProps={fieldError.fieldProps('marginOfError')}
                  placeholder={isProportion ? 'e.g., 0.03' : 'e.g., 2'}
                />

                {isProportion ? (
                  <>
                    <fieldset>
                      <legend className="flex items-center text-darkGrey font-medium mb-2">
                        Do you have an earlier estimate of the proportion?
                        <InfoIcon info="From a past study or a pilot sample. Without one, the calculator uses 0.5, which gives the largest and safest sample size." />
                      </legend>
                      <div className="flex flex-wrap gap-x-4 gap-y-1">
                        <label className="flex items-center">
                          <input type="radio" name="hasEstimate" value="no" checked={!hasEstimate} onChange={handleChoice} className="mr-2" />
                          <span className="text-darkGrey">No - use 0.5</span>
                        </label>
                        <label className="flex items-center">
                          <input type="radio" name="hasEstimate" value="yes" checked={hasEstimate} onChange={handleChoice} className="mr-2" />
                          <span className="text-darkGrey">Yes - I have an estimate</span>
                        </label>
                      </div>
                    </fieldset>

                    {hasEstimate && (
                      <NumberField
                        label="Estimated Proportion (p̂)"
                        info="A decimal strictly between 0 and 1. For 10%, enter 0.10"
                        name="estimatedProportion"
                        value={inputs.estimatedProportion}
                        onChange={handleChange}
                        fieldProps={fieldError.fieldProps('estimatedProportion')}
                        placeholder="e.g., 0.10"
                      />
                    )}
                  </>
                ) : (
                  <NumberField
                    label="Standard Deviation (σ)"
                    info="The population standard deviation, or your best planning value for it: a past study, a pilot sample, or range ÷ 4"
                    name="standardDeviation"
                    value={inputs.standardDeviation}
                    onChange={handleChange}
                    fieldProps={fieldError.fieldProps('standardDeviation')}
                    placeholder="e.g., 10"
                  />
                )}
              </div>

              <button type="submit" className={primaryButtonClass}>
                Calculate Sample Size
              </button>
              <p id={fieldError.errorId} className="text-red-700 text-sm font-medium mt-2" role="status">{fieldError.message}</p>
            </div>
          </form>

          {/* Results and Visualization */}
          <div className="min-w-0 space-y-4">
            {!result && (
              <div className="p-4 rounded-lg border-2 border-dashed border-darkGrey/30 text-sm text-darkGrey">
                Enter your target values and press <strong>Calculate Sample Size</strong>. The answer, the chart, and
                every step of the arithmetic will appear here.
              </div>
            )}

            {result && (
              <>
                {/* Trade-off curve */}
                <div className="bg-platinum p-4 rounded-lg">
                  <h3 className="text-xl font-bold text-darkGrey mb-4">Sample Size Trade-off</h3>
                  <div className="relative h-64">
                    <Line ref={chartRef} data={chartData} options={chartOptions} role="img" aria-label={chartSummary} />
                  </div>
                  <p className="mt-2 text-xs text-darkGrey">
                    <span className="text-darkTeal font-semibold">Teal curve:</span> margin of error shrinks as n grows |
                    <span className="ml-2" style={{ color: CHART_COLORS.limit }}>Purple dashes:</span> your target E |
                    <span className="ml-2" style={{ color: CHART_COLORS.estimate }} aria-hidden="true">▲</span> Your required n
                  </p>
                  <ChartActions
                    onEnlarge={() => setShowChartModal(true)}
                    onCopy={copyResults}
                    copyStatus={copyStatus}
                    onDownload={() => downloadChartPng(chartRef.current, `sample-size-${result.parameter}.png`)}
                  />
                </div>

                {/* Plain-language answer */}
                <div className="p-4 rounded-lg border-2 bg-green-50 border-green-300">
                  <h3 className="text-xl font-bold text-darkGrey mb-2">Required Sample Size</h3>
                  <p className="text-lg font-semibold text-darkGrey font-mono">n = {formatSize(result.sampleSize)}</p>
                  <p className="text-sm text-darkGrey mt-2">
                    <strong>In plain words:</strong> {interpretation}
                  </p>
                  <p className="text-sm text-darkGrey opacity-80 mt-1">
                    This is a minimum. A larger sample gives a smaller margin of error; a smaller one misses your target.
                  </p>
                </div>

                {/* Results */}
                <div className="bg-accent/20 border-2 border-accent p-4 rounded-lg">
                  <h3 className="text-xl font-bold text-darkGrey mb-3">Sample Size Results</h3>
                  <dl className="space-y-2 text-darkGrey text-sm">
                    <ResultRow
                      label="Critical Value (z*)"
                      value={formatValue(result.criticalValue)}
                      info="Sample size formulas use z even for a mean, because t depends on a sample size you do not have yet"
                    />
                    {isProportionResult(result)
                      ? <ResultRow label="Proportion Used (p̂)" value={trim(result.proportionUsed)} />
                      : <ResultRow label="Standard Deviation (σ)" value={trim(result.standardDeviation)} />}
                    <ResultRow label="Target Margin of Error (E)" value={trim(result.marginOfError)} />
                    <ResultRow
                      label="Formula Result"
                      value={formatValue(result.rawSize)}
                      info="The exact value from the formula, before rounding up"
                    />
                    <ResultRow label="Required Sample Size (n)" value={formatSize(result.sampleSize)} />
                    <ResultRow
                      label="Achieved Margin of Error"
                      value={trim(Number(result.achievedMargin.toPrecision(4)))}
                      info="Slightly smaller than your target, because n was rounded up"
                    />
                  </dl>
                  {(halfMargin || result.textbookAlternatives.length > 0) && (
                  <div className="mt-3 pt-3 border-t border-accent/50 text-xs text-darkGrey space-y-1">
                    {halfMargin && (
                      <p>
                        <strong>Smaller margin:</strong> cutting E in half to {trim(halfMargin.marginOfError)} would need
                        n = {formatSize(halfMargin.sampleSize)}{isAboutFourTimes(result, halfMargin) ? ', about four times as many' : ''}.
                      </p>
                    )}
                    {result.textbookAlternatives.length > 0 && (
                      <p>
                        <strong>Textbook tables round z*:</strong>{' '}
                        {result.textbookAlternatives.map(alternative => `with z* = ${alternative.criticalValue} the answer is n = ${formatSize(alternative.sampleSize)}`).join('; ')}.
                        If your answer key is a few away from {formatSize(result.sampleSize)}, this is why — use the z* your class uses.
                      </p>
                    )}
                  </div>
                  )}
                </div>

                {/* Other confidence levels */}
                <div className="bg-white border-2 border-darkGrey/20 p-4 rounded-lg text-sm text-darkGrey">
                  <h3 className="text-lg font-bold text-darkGrey mb-2"><span aria-hidden="true">🔁 </span>What If the Confidence Level Changes?</h3>
                  <table className="w-full text-left">
                    <caption className="text-xs text-darkGrey/70 text-left mb-2">
                      Required sample size for the same margin of error at other confidence levels
                    </caption>
                    <thead>
                      <tr className="border-b-2 border-darkGrey/20">
                        <th scope="col" className="py-1 pr-2">Confidence level</th>
                        <th scope="col" className="py-1 pr-2">z*</th>
                        <th scope="col" className="py-1">Required n</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparison.map(row => {
                        const isCurrent = row.confidenceLevel === result.confidenceLevel;
                        return (
                          <tr key={row.confidenceLevel} className={`border-b border-darkGrey/10 ${isCurrent ? 'font-bold bg-accent/20' : ''}`}>
                            <th scope="row" className={`py-1 pr-2 ${isCurrent ? 'font-bold' : 'font-normal'}`}>
                              {formatLevel(row.confidenceLevel)}{isCurrent ? ' (yours)' : ''}
                            </th>
                            <td className="py-1 pr-2 font-mono">{formatValue(row.criticalValue)}</td>
                            <td className="py-1 font-mono">{formatSize(row.sampleSize)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <StepsList steps={steps} />

                <ConditionsList icon="📝" title="Before You Collect Data" conditions={planningNotes(result)} />
              </>
            )}
          </div>
        </div>

        <ScenarioPicker
          scenarios={SCENARIOS}
          onPick={applyScenario}
          intro="Each scenario predicts its answer — load one, press Calculate Sample Size, and check the prediction against the result and the chart."
        />

        {/* Enlarged chart modal */}
        {showChartModal && result && (
          <ChartModal title={`Sample Size Trade-off — ${level} confidence`} onClose={() => setShowChartModal(false)}>
            <div className="mb-4 p-4 bg-blue-50 rounded">
              <h4 className="font-semibold text-darkGrey mb-2"><span aria-hidden="true">📊 </span>How to Read This Chart:</h4>
              <div className="grid md:grid-cols-2 gap-3 text-sm text-darkGrey">
                <div>
                  <p>• <span className="font-semibold text-darkTeal">Teal Curve:</span> the margin of error you would get at each sample size</p>
                  <p>• <span className="font-semibold">Its Shape:</span> steep at first, then flat — each extra observation helps less than the one before</p>
                </div>
                <div>
                  <p>• <span className="font-semibold" style={{ color: CHART_COLORS.limit }}>Purple Dashes:</span> YOUR target margin of error ({trim(result.marginOfError)})</p>
                  <p>• <span className="font-semibold" style={{ color: CHART_COLORS.estimate }}>Amber Triangle:</span> the first sample size at or under the target (n = {formatSize(result.sampleSize)})</p>
                </div>
              </div>
            </div>

            <div className="relative h-96 mb-4">
              <Line data={chartData} options={chartOptions} role="img" aria-label={chartSummary} />
            </div>

            <div className="bg-gray-50 p-4 rounded">
              <h4 className="font-semibold text-darkGrey mb-2">Key Numbers:</h4>
              <dl className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
                {[
                  ['Confidence Level', level],
                  ['Target Margin (E)', trim(result.marginOfError)],
                  ['Critical Value (z*)', formatValue(result.criticalValue)],
                  ['Required n', formatSize(result.sampleSize)],
                ].map(([label, value]) => (
                  <div key={label} className="text-center">
                    <dt className="text-gray-600">{label}</dt>
                    <dd className="font-mono font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </ChartModal>
        )}
      </div>
    </div>
  );
};

export default SampleSizeCalculator;
