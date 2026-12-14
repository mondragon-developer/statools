/**
 * ConfidenceIntervalCalculator.jsx
 *
 * Confidence interval for one population proportion (z) or one population mean
 * (z when σ is known, t when it is not). Shows the interval, the sampling-distribution
 * curve with the interval shaded, every step of the arithmetic, the conditions, and a
 * plain-language reading.
 *
 * The statistics live in src/utils/confidenceIntervals.js; this file only collects the
 * inputs and presents the result.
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
import { proportionInterval, meanInterval, intervalCurve } from '../../utils/confidenceIntervals';

const PARAMETERS = { PROPORTION: 'proportion', MEAN: 'mean' };

const DEFAULT_INPUTS = {
  proportion: { inputStyle: 'count', successes: '120', proportion: '0.60', sampleSize: '200' },
  mean: { mean: '72', standardDeviation: '8', sampleSize: '15', sigma: 'unknown' },
};

/**
 * Story-based examples with their expected intervals, so students can predict the
 * outcome before pressing Calculate.
 */
const SCENARIOS = [
  {
    name: 'Policy Poll',
    parameter: PARAMETERS.PROPORTION,
    confidenceLevel: '95',
    inputs: { inputStyle: 'count', successes: '120', proportion: '0.60', sampleSize: '200' },
    description: '120 of 200 randomly chosen voters support a policy. What share of all voters supports it?',
    expectedOutcome: 'About (0.5321, 0.6679). The whole interval is above 0.50, so majority support is plausible.',
  },
  {
    name: 'Chatbot Accuracy',
    parameter: PARAMETERS.PROPORTION,
    confidenceLevel: '95',
    inputs: { inputStyle: 'proportion', successes: '348', proportion: '0.87', sampleSize: '400' },
    description: 'A chatbot answers 87% of 400 held-out questions correctly. How accurate is it on all questions?',
    expectedOutcome: 'About (0.8370, 0.9030). Try 90% and 99% to watch the interval narrow and widen.',
  },
  {
    name: 'Exam Scores (σ unknown)',
    parameter: PARAMETERS.MEAN,
    confidenceLevel: '90',
    inputs: { mean: '72', standardDeviation: '8', sampleSize: '15', sigma: 'unknown' },
    description: '15 students average 72 points with s = 8. Estimate the mean score of all students at 90%.',
    expectedOutcome: 'About (68.36, 75.64), using t* = 1.7613 with 14 degrees of freedom.',
  },
  {
    name: 'Filling Machine (σ known)',
    parameter: PARAMETERS.MEAN,
    confidenceLevel: '95',
    inputs: { mean: '100', standardDeviation: '15', sampleSize: '50', sigma: 'known' },
    description: '50 bottles average 100 mL and the machine is known to have σ = 15 mL. Estimate the true mean fill.',
    expectedOutcome: 'About (95.84, 104.16), using z* = 1.96 because σ is known.',
  },
];

const formatValue = (value) => value.toFixed(4);
const formatPercent = (value) => `${(value * 100).toFixed(2)}%`;
const formatCount = (count) => String(Number(count.toFixed(2)));

/** Symbols and words that depend on what is being estimated. */
const describe = (result) => {
  const isProportion = result.parameter === PARAMETERS.PROPORTION;
  return {
    isProportion,
    parameterSymbol: isProportion ? 'p' : 'μ',
    estimateSymbol: isProportion ? 'p̂' : 'x̄',
    criticalSymbol: `${result.distribution}*`,
    parameterWords: isProportion ? 'population proportion' : 'population mean',
    method: isProportion
      ? 'One proportion (z interval)'
      : `One mean (${result.distribution} interval)`,
  };
};

/** The arithmetic behind the interval, one line per step, with the numbers filled in. */
const buildSteps = (result) => {
  const { isProportion, estimateSymbol, criticalSymbol } = describe(result);
  const { alpha, halfAlpha } = tailAreas(result.confidenceLevel);
  const sdSymbol = result.distribution === 't' ? 's' : 'σ';
  return [
    {
      title: 'Point estimate',
      note: 'the single best guess from your sample',
      math: isProportion && result.enteredAsCount
        ? `p̂ = x / n = ${formatCount(result.successes)} / ${result.sampleSize} = ${formatValue(result.estimate)}`
        : `${estimateSymbol} = ${formatValue(result.estimate)}`,
    },
    {
      title: 'Critical value',
      note: `${formatLevel(result.confidenceLevel)} in the middle leaves α = ${alpha}, so α/2 = ${halfAlpha} in each tail`,
      math: `${criticalSymbol} = ${formatValue(result.criticalValue)}${result.degreesOfFreedom ? ` (t-distribution, df = n − 1 = ${result.degreesOfFreedom})` : ' (standard normal)'}`,
    },
    {
      title: 'Standard error',
      note: 'how much the estimate wobbles from sample to sample',
      math: isProportion
        ? `SE = √(p̂(1 − p̂)/n) = √(${formatValue(result.estimate)} × ${formatValue(1 - result.estimate)} / ${result.sampleSize}) = ${formatValue(result.standardError)}`
        : `SE = ${sdSymbol}/√n = ${result.standardDeviation} / √${result.sampleSize} = ${formatValue(result.standardError)}`,
    },
    {
      title: 'Margin of error',
      note: 'critical value times standard error',
      math: `E = ${criticalSymbol} × SE = ${formatValue(result.criticalValue)} × ${formatValue(result.standardError)} = ${formatValue(result.marginOfError)}`,
    },
    {
      title: 'Interval',
      note: 'estimate minus and plus the margin of error',
      math: `${estimateSymbol} ± E = ${formatValue(result.estimate)} ± ${formatValue(result.marginOfError)} → (${formatValue(result.lower)}, ${formatValue(result.upper)})`,
    },
  ];
};

/** Chart.js data: the curve split into the shaded interval and the two tails. */
const buildChartData = (result, curve) => {
  const toPoint = ({ x, density }) => ({ x, y: density });
  const heightAt = (x) => curve.find(point => point.x === x)?.density ?? 0;
  const area = (label, points, colors) => ({
    label,
    data: points.map(toPoint),
    borderColor: colors.line,
    backgroundColor: colors.fill,
    borderWidth: 2,
    fill: 'origin',
    pointRadius: 0,
    pointHitRadius: 0,
  });
  const limit = (label, x) => ({
    label,
    data: [{ x, y: 0 }, { x, y: heightAt(x) }],
    borderColor: CHART_COLORS.limit,
    backgroundColor: CHART_COLORS.limit,
    borderWidth: 3,
    pointRadius: 0,
    pointHitRadius: 0,
  });

  // Datasets with an empty label are the second half of a pair and stay out of the legend.
  return {
    datasets: [
      area(`Inside the interval (${formatLevel(result.confidenceLevel)} of the area)`, curve.filter(point => point.inside), CHART_COLORS.inside),
      area('Outside the interval', curve.filter(point => point.x <= result.lower), CHART_COLORS.outside),
      area('', curve.filter(point => point.x >= result.upper), CHART_COLORS.outside),
      limit('Lower and upper limits', result.lower),
      limit('', result.upper),
      {
        label: 'Point estimate',
        data: [{ x: result.estimate, y: 0 }],
        borderColor: CHART_COLORS.estimate,
        backgroundColor: CHART_COLORS.estimate,
        pointStyle: 'triangle',
        pointRadius: 9,
        pointHoverRadius: 9,
        showLine: false,
        clip: false,
      },
    ],
  };
};

const buildChartOptions = (result, curve) => {
  const { parameterSymbol, parameterWords } = describe(result);
  return {
    responsive: true,
    maintainAspectRatio: false,
    ...chartMotion(),
    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: { filter: (item) => item.text !== '', usePointStyle: true },
        // Each legend entry stands for a pair of datasets, so hiding one on click would
        // leave half of the picture behind. The legend only explains the colours.
        onClick: () => {},
      },
      tooltip: {
        filter: (item) => item.dataset.label === 'Point estimate',
        callbacks: {
          title: () => 'Point estimate',
          label: (context) => `${describe(result).estimateSymbol} = ${formatValue(context.parsed.x)}`,
        },
      },
    },
    scales: {
      x: {
        type: 'linear',
        min: curve[0].x,
        max: curve.at(-1).x,
        title: { display: true, text: `Plausible values of the ${parameterWords} (${parameterSymbol})` },
        ticks: { callback: (value) => Number(Number(value).toFixed(4)) },
      },
      y: {
        beginAtZero: true,
        title: { display: true, text: 'Density' },
        ticks: { display: false },
      },
    },
  };
};

const ConfidenceIntervalCalculator = () => {
  useDocumentTitle('Confidence Interval Calculator');

  const [parameter, setParameter] = useState(PARAMETERS.PROPORTION);
  const [confidenceLevel, setConfidenceLevel] = useState('95');
  const [inputs, setInputs] = useState(DEFAULT_INPUTS.proportion);
  const [result, setResult] = useState(null);
  const [showChartModal, setShowChartModal] = useState(false);
  const [copyStatus, copy] = useCopyToClipboard();
  const fieldError = useFieldError('ci');
  const chartRef = useRef(null);

  const isProportion = parameter === PARAMETERS.PROPORTION;
  const usesCount = inputs.inputStyle === 'count';
  const sigmaKnown = inputs.sigma === 'known';

  const handleChange = (e) => setInputs({ ...inputs, [e.target.name]: e.target.value });

  // A new choice may remove the field an error message was about, so the message goes too.
  const handleChoice = (e) => {
    handleChange(e);
    fieldError.clear();
  };

  // The count and the proportion describe the same sample: switching carries the value over.
  const handleInputStyleChange = (e) => {
    const inputStyle = e.target.value;
    const x = parseNumber(inputs.successes);
    const pHat = parseNumber(inputs.proportion);
    const n = parseNumber(inputs.sampleSize);
    const next = { ...inputs, inputStyle };
    if (inputStyle === 'proportion' && n > 0 && x >= 0 && x <= n) next.proportion = String(Number((x / n).toFixed(6)));
    if (inputStyle === 'count' && n > 0 && pHat >= 0 && pHat <= 1) next.successes = String(Math.round(pHat * n));
    setInputs(next);
    fieldError.clear();
  };

  // Live preview of p̂ while a count is being typed.
  const samplePreview = isProportion && usesCount && inputs.successes !== '' && Number(inputs.sampleSize) > 0
    ? `p̂ = ${inputs.successes}/${inputs.sampleSize} = ${(Number(inputs.successes) / Number(inputs.sampleSize)).toFixed(4)}`
    : '';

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
    announcePolite(`Loaded scenario: ${scenario.name}. Press Calculate Interval to run it.`);
  };

  const calculate = (e) => {
    e.preventDefault();
    const sampleSize = parseNumber(inputs.sampleSize);
    try {
      const level = confidenceLevelFromPercent(confidenceLevel);
      const interval = isProportion
        ? proportionInterval({
          ...(usesCount ? { successes: parseNumber(inputs.successes) } : { proportion: parseNumber(inputs.proportion) }),
          sampleSize,
          confidenceLevel: level,
        })
        : meanInterval({
          mean: parseNumber(inputs.mean),
          standardDeviation: parseNumber(inputs.standardDeviation),
          sampleSize,
          confidenceLevel: level,
          sigmaKnown,
        });
      setResult({ ...interval, enteredAsCount: isProportion && usesCount });
      fieldError.clear();
      announcePolite(interval.degenerate
        ? `No interval could be estimated: every sample member gave the same answer.`
        : `${formatLevel(level)} confidence interval: ${formatValue(interval.lower)} to ${formatValue(interval.upper)}.`);
    } catch (problem) {
      if (!(problem instanceof InputError)) throw problem;
      setResult(null);
      fieldError.report(problem);
    }
  };

  const curve = useMemo(() => (result ? intervalCurve(result) : []), [result]);
  const chartData = useMemo(() => (curve.length ? buildChartData(result, curve) : null), [result, curve]);
  const chartOptions = useMemo(() => (curve.length ? buildChartOptions(result, curve) : null), [result, curve]);

  const words = result ? describe(result) : null;
  const level = result ? formatLevel(result.confidenceLevel) : '';
  const interval = result ? `(${formatValue(result.lower)}, ${formatValue(result.upper)})` : '';
  const percentRange = result && words.isProportion
    ? `${formatPercent(result.lower)} to ${formatPercent(result.upper)}`
    : '';
  const confidentReading = result
    ? `We are ${level} confident that the true ${words.parameterWords} is between ${formatValue(result.lower)} and ${formatValue(result.upper)}${percentRange ? ` (${percentRange})` : ''}.`
    : '';
  // All successes or all failures: the formula returns a single point, which is not a real interval.
  const degenerateReading = result?.degenerate
    ? `Every sample member gave the same answer, so the formula's standard error is 0 and the interval collapses to the single value ${formatValue(result.estimate)}. That does not mean the ${words.parameterWords} is exactly ${formatValue(result.estimate)}: this method cannot measure the uncertainty in a sample like this one. Use a larger sample or an exact method.`
    : '';
  const interpretation = degenerateReading || confidentReading;
  const chartSummary = result
    ? `Sampling distribution curve centred on the point estimate ${formatValue(result.estimate)}. The ${level} confidence interval from ${formatValue(result.lower)} to ${formatValue(result.upper)} is shaded.`
    : '';
  const steps = result ? buildSteps(result) : [];

  const copyResults = () => {
    const rows = [
      ['Confidence Interval', words.method],
      ['Confidence level', level],
      [`Point estimate (${words.estimateSymbol})`, formatValue(result.estimate)],
      ['Sample size (n)', result.sampleSize],
      [`Critical value (${words.criticalSymbol})`, formatValue(result.criticalValue)],
      ...(result.degreesOfFreedom ? [['Degrees of freedom', result.degreesOfFreedom]] : []),
      ['Standard error', formatValue(result.standardError)],
      ['Margin of error (E)', formatValue(result.marginOfError)],
      ['Lower limit', formatValue(result.lower)],
      ['Upper limit', formatValue(result.upper)],
      ['Interpretation', interpretation],
    ];
    copy(rows.map(row => row.join('\t')).join('\n'));
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-6xl mx-auto bg-white rounded-lg shadow-lg p-6">
        <h2 className="text-3xl font-bold text-darkGrey mb-2">
          Confidence Interval Calculator
        </h2>
        <p className="text-darkGrey opacity-80 mb-4">Estimate a population proportion (z) or a population mean (z or t)</p>

        {/* Educational explanation section */}
        <div className="mb-6 p-4 bg-blue-50 rounded-lg border-l-4 border-blue-500">
          <h3 className="text-lg font-semibold text-darkGrey mb-2">
            <span aria-hidden="true">🎯 </span>What Is a Confidence Interval?
          </h3>
          <p className="text-darkGrey mb-3">
            A sample gives you one number, but a different sample would give a slightly different one. A confidence
            interval turns that single number into a <em>range of plausible values</em> for the true population value:
            {' '}<strong>estimate ± margin of error</strong>.
          </p>

          <div className="grid md:grid-cols-2 gap-4 text-sm text-darkGrey">
            <div>
              <h4 className="font-semibold mb-1"><span aria-hidden="true">🔑 </span>The Three Formulas:</h4>
              <ul className="list-disc list-inside space-y-1">
                <li>Proportion: p̂ ± z* × √(p̂(1 − p̂)/n)</li>
                <li>Mean, σ known: x̄ ± z* × σ/√n</li>
                <li>Mean, σ unknown: x̄ ± t* × s/√n, with df = n − 1</li>
                <li>More confidence → wider interval. More data → narrower interval.</li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-1"><span aria-hidden="true">⚠️ </span>Reading It Correctly:</h4>
              <ul className="list-disc list-inside space-y-1">
                <li>"95% confident" describes the <strong>method</strong>: about 95 of every 100 intervals built this way capture the true value</li>
                <li>It is <strong>not</strong> a 95% chance that this one interval contains the true value</li>
                <li>It is <strong>not</strong> a range that holds 95% of the data</li>
              </ul>
            </div>
          </div>

          <div className="mt-4 p-3 bg-white rounded-lg border border-blue-200 text-sm text-darkGrey">
            <h4 className="font-semibold mb-2"><span aria-hidden="true">✏️ </span>Worked Example: one proportion</h4>
            <p>
              120 of 200 voters support a policy, so p̂ = 120/200 = 0.60. The standard error is
              √(0.60 × 0.40 / 200) ≈ 0.0346. At 95% confidence z* = 1.96, so the margin of error is
              1.96 × 0.0346 ≈ <strong>0.068</strong>. The interval is 0.60 ± 0.068 = <strong>(0.532, 0.668)</strong>.
              These values are already loaded below — press Calculate Interval and verify!
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Input Controls */}
          <form className="min-w-0 space-y-4" onSubmit={calculate} noValidate>
            <div className="bg-platinum p-4 rounded-lg">
              <h3 className="text-xl font-bold text-darkGrey mb-4">Interval Configuration</h3>
              <div className="space-y-3">
                <div>
                  <label htmlFor="ci-parameter" className="block text-darkGrey font-medium mb-2">What are you estimating?</label>
                  <select id="ci-parameter" value={parameter} onChange={handleParameterChange} className={inputClass}>
                    <option value={PARAMETERS.PROPORTION}>A Proportion (z interval)</option>
                    <option value={PARAMETERS.MEAN}>A Mean (z or t interval)</option>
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

              {isProportion ? (
                <div className="space-y-3">
                  <fieldset>
                    <legend className="block text-darkGrey font-medium mb-2">How is your sample given?</legend>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      <label className="flex items-center">
                        <input type="radio" name="inputStyle" value="count" checked={usesCount} onChange={handleInputStyleChange} className="mr-2" />
                        <span className="text-darkGrey">Number of successes (x)</span>
                      </label>
                      <label className="flex items-center">
                        <input type="radio" name="inputStyle" value="proportion" checked={!usesCount} onChange={handleInputStyleChange} className="mr-2" />
                        <span className="text-darkGrey">Sample proportion (p̂)</span>
                      </label>
                    </div>
                  </fieldset>

                  {usesCount ? (
                    <NumberField
                      label="Successes (x)"
                      info="The COUNT of sample members with the trait, not a proportion — e.g., 120 voters said yes"
                      name="successes"
                      value={inputs.successes}
                      onChange={handleChange}
                      fieldProps={fieldError.fieldProps('successes')}
                      placeholder="e.g., 120"
                    />
                  ) : (
                    <NumberField
                      label="Sample Proportion (p̂)"
                      info="A decimal from 0 to 1. For 60%, enter 0.60"
                      name="proportion"
                      value={inputs.proportion}
                      onChange={handleChange}
                      fieldProps={fieldError.fieldProps('proportion')}
                      placeholder="e.g., 0.60"
                    />
                  )}

                  <NumberField
                    label="Sample Size (n)"
                    name="sampleSize"
                    value={inputs.sampleSize}
                    onChange={handleChange}
                    fieldProps={fieldError.fieldProps('sampleSize')}
                    placeholder="e.g., 200"
                  >
                    {samplePreview && <p className="mt-1 text-xs text-darkGrey/70">{samplePreview}</p>}
                  </NumberField>
                </div>
              ) : (
                <div className="space-y-3">
                  <NumberField
                    label="Sample Mean (x̄)"
                    name="mean"
                    value={inputs.mean}
                    onChange={handleChange}
                    fieldProps={fieldError.fieldProps('mean')}
                    placeholder="e.g., 72"
                  />

                  <fieldset>
                    <legend className="flex items-center text-darkGrey font-medium mb-2">
                      Population Standard Deviation
                      <InfoIcon info="Choose Unknown when the standard deviation was computed from your sample. That is the usual case, and it uses the t-distribution." />
                    </legend>
                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                      <label className="flex items-center">
                        <input type="radio" name="sigma" value="known" checked={sigmaKnown} onChange={handleChoice} className="mr-2" />
                        <span className="text-darkGrey">Known (σ) - Use z</span>
                      </label>
                      <label className="flex items-center">
                        <input type="radio" name="sigma" value="unknown" checked={!sigmaKnown} onChange={handleChoice} className="mr-2" />
                        <span className="text-darkGrey">Unknown (s) - Use t</span>
                      </label>
                    </div>
                  </fieldset>

                  <NumberField
                    label={`Standard Deviation (${sigmaKnown ? 'σ' : 's'})`}
                    name="standardDeviation"
                    value={inputs.standardDeviation}
                    onChange={handleChange}
                    fieldProps={fieldError.fieldProps('standardDeviation')}
                    placeholder="e.g., 8"
                  />

                  <NumberField
                    label="Sample Size (n)"
                    name="sampleSize"
                    value={inputs.sampleSize}
                    onChange={handleChange}
                    fieldProps={fieldError.fieldProps('sampleSize')}
                    placeholder="e.g., 15"
                  />
                </div>
              )}

              <button type="submit" className={primaryButtonClass}>
                Calculate Interval
              </button>
              <p id={fieldError.errorId} className="text-red-700 text-sm font-medium mt-2" role="status">{fieldError.message}</p>
            </div>
          </form>

          {/* Results and Visualization */}
          <div className="min-w-0 space-y-4">
            {!result && (
              <div className="p-4 rounded-lg border-2 border-dashed border-darkGrey/30 text-sm text-darkGrey">
                Enter your sample values and press <strong>Calculate Interval</strong>. The interval, the chart, and
                every step of the arithmetic will appear here.
              </div>
            )}

            {result && (
              <>
                {/* Interval curve */}
                <div className="bg-platinum p-4 rounded-lg">
                  <h3 className="text-xl font-bold text-darkGrey mb-4">Interval Visualization</h3>
                  {chartData ? (
                    <>
                      <div className="relative h-64">
                        <Line ref={chartRef} data={chartData} options={chartOptions} role="img" aria-label={chartSummary} />
                      </div>
                      <p className="mt-2 text-xs text-darkGrey">
                        <span className="text-darkTeal font-semibold">Teal area:</span> the {level} confidence interval |
                        <span className="ml-2" style={{ color: CHART_COLORS.limit }}>Purple lines:</span> lower and upper limits |
                        <span className="ml-2" style={{ color: CHART_COLORS.estimate }} aria-hidden="true">▲</span> Your point estimate
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-darkGrey">
                      There is no curve to draw: every sample member gave the same answer, so the formula's standard
                      error is 0 and the interval collapses to a single point.
                    </p>
                  )}
                  <ChartActions
                    hasChart={Boolean(chartData)}
                    onEnlarge={() => setShowChartModal(true)}
                    onCopy={copyResults}
                    copyStatus={copyStatus}
                    onDownload={() => downloadChartPng(chartRef.current, `confidence-interval-${result.parameter}.png`)}
                  />
                </div>

                {/* Plain-language reading */}
                {result.degenerate ? (
                  <div className="p-4 rounded-lg border-2 bg-red-50 border-red-300">
                    <h3 className="text-xl font-bold text-darkGrey mb-2">
                      <span aria-hidden="true">⚠️ </span>No Usable Interval
                    </h3>
                    <p className="text-sm text-darkGrey">{interpretation}</p>
                  </div>
                ) : (
                  <div className="p-4 rounded-lg border-2 bg-green-50 border-green-300">
                    <h3 className="text-xl font-bold text-darkGrey mb-2">Your Interval</h3>
                    <p className="text-lg font-semibold text-darkGrey font-mono">
                      {formatValue(result.lower)} {'<'} {words.parameterSymbol} {'<'} {formatValue(result.upper)}
                    </p>
                    <p className="text-sm text-darkGrey mt-2">
                      <strong>In plain words:</strong> {interpretation}
                    </p>
                    <p className="text-sm text-darkGrey opacity-80 mt-1">
                      {level} describes the method: if you repeated the sampling many times, about {level} of the
                      intervals built this way would capture the true value.
                    </p>
                  </div>
                )}

                {/* Interval results */}
                <div className="bg-accent/20 border-2 border-accent p-4 rounded-lg">
                  <h3 className="text-xl font-bold text-darkGrey mb-3">Interval Results</h3>
                  <dl className="space-y-2 text-darkGrey text-sm">
                    <ResultRow label={`Point Estimate (${words.estimateSymbol})`} value={formatValue(result.estimate)} />
                    <ResultRow
                      label={`Critical Value (${words.criticalSymbol})`}
                      value={formatValue(result.criticalValue)}
                      info="The number of standard errors to go out on each side of the estimate to cover the chosen confidence level"
                    />
                    {result.degreesOfFreedom && (
                      <ResultRow
                        label="Degrees of Freedom"
                        value={result.degreesOfFreedom}
                        info="n − 1. Fewer degrees of freedom give a larger t* and a wider interval"
                      />
                    )}
                    <ResultRow
                      label="Standard Error"
                      value={formatValue(result.standardError)}
                      info="The typical distance between a sample estimate and the true population value"
                    />
                    <ResultRow
                      label="Margin of Error (E)"
                      value={formatValue(result.marginOfError)}
                      info="Critical value times standard error. It is half the width of the interval"
                    />
                    <ResultRow label="Lower Limit" value={formatValue(result.lower)} />
                    <ResultRow label="Upper Limit" value={formatValue(result.upper)} />
                    <ResultRow label={`${level} Confidence Interval`} value={interval} />
                    {percentRange && <ResultRow label="As Percentages" value={percentRange} />}
                  </dl>
                  <div className="mt-3 pt-3 border-t border-accent/50 text-xs text-darkGrey">
                    <p>
                      <strong>Three ways to write it:</strong> {words.estimateSymbol} ± E = {formatValue(result.estimate)} ± {formatValue(result.marginOfError)};
                      {' '}interval notation {interval};
                      {' '}inequality {formatValue(result.lower)} {'<'} {words.parameterSymbol} {'<'} {formatValue(result.upper)}.
                    </p>
                    {result.clipped && (
                      <p className="mt-1">
                        <strong>Note:</strong> the formula gave a limit outside 0 to 1, so it was cut off there. That is a
                        sign the sample is too small for this method.
                      </p>
                    )}
                  </div>
                </div>

                <StepsList steps={steps} />

                <ConditionsList
                  conditions={result.conditions}
                  warning="One or more conditions fail — the interval may not be trustworthy. Collect a larger sample or use an exact method."
                />
              </>
            )}
          </div>
        </div>

        <ScenarioPicker
          scenarios={SCENARIOS}
          onPick={applyScenario}
          intro="Each scenario predicts its interval — load one, press Calculate Interval, and check the prediction against the result and the chart."
        />

        {/* Enlarged chart modal */}
        {showChartModal && chartData && (
          <ChartModal title={`${level} Confidence Interval — ${words.method}`} onClose={() => setShowChartModal(false)}>
            <div className="mb-4 p-4 bg-blue-50 rounded">
              <h4 className="font-semibold text-darkGrey mb-2"><span aria-hidden="true">📊 </span>How to Read This Chart:</h4>
              <div className="grid md:grid-cols-2 gap-3 text-sm text-darkGrey">
                <div>
                  <p>• <span className="font-semibold">The Curve:</span> how sample estimates scatter around the centre from one sample to the next</p>
                  <p>• <span className="font-semibold text-darkTeal">Teal Region:</span> the middle {level} of the area — your confidence interval</p>
                </div>
                <div>
                  <p>• <span className="font-semibold" style={{ color: CHART_COLORS.estimate }}>Amber Triangle:</span> YOUR point estimate ({formatValue(result.estimate)})</p>
                  <p>• <span className="font-semibold" style={{ color: CHART_COLORS.limit }}>Purple Lines:</span> the limits, one margin of error ({formatValue(result.marginOfError)}) on each side</p>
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
                  ['Point Estimate', formatValue(result.estimate)],
                  ['Margin of Error', formatValue(result.marginOfError)],
                  ['Lower Limit', formatValue(result.lower)],
                  ['Upper Limit', formatValue(result.upper)],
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

export default ConfidenceIntervalCalculator;
