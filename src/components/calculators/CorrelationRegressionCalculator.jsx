/**
 * CorrelationRegressionCalculator.jsx
 *
 * Comprehensive calculator for correlation and linear regression analysis.
 * Calculates correlation coefficient, regression equation, and provides predictions.
 * Includes scatter plot visualization with regression line.
 *
 * Dependencies: Chart.js, react-chartjs-2
 *
 * @component
 * @version 1.0.0
 */

import React, { useState, useMemo } from "react";
import RegressionPlot from './RegressionPlot';
import { MAX_PAIRS, describeCorrelation, fitRegression, parseSeries, predict } from '../../utils/linearRegression';
import InfoIcon from "./InfoIcon";
import useDocumentTitle from "../../hooks/useDocumentTitle";
import { announcePolite } from "../../utils/announce";

// Sample datasets for testing
const SAMPLE_DATASETS = [
  {
    name: "Study Hours vs Exam Scores",
    dataX: "2, 4, 5, 6, 8, 10, 12, 15, 18, 20",
    dataY: "65, 75, 78, 82, 88, 92, 95, 98, 99, 100",
  },
  {
    name: "Temperature vs Ice Cream Sales",
    dataX: "65, 70, 75, 80, 85, 90, 95, 100",
    dataY: "120, 180, 240, 310, 400, 520, 650, 800",
  },
  {
    name: "Price vs Demand",
    dataX: "10, 15, 20, 25, 30, 35, 40, 45",
    dataY: "500, 400, 320, 250, 200, 160, 130, 100",
  },
  {
    name: "Age vs Reaction Time",
    dataX: "20, 25, 30, 35, 40, 45, 50, 55, 60, 65",
    dataY: "180, 185, 190, 200, 210, 225, 240, 260, 280, 305",
  }
].map(sample => {
  const { r } = fitRegression(parseSeries(sample.dataX), parseSeries(sample.dataY));
  return { ...sample, description: `${describeCorrelation(r)} correlation (r ≈ ${r.toFixed(2)})` };
});

const CorrelationRegressionCalculator = () => {
  useDocumentTitle('Correlation & Regression Calculator');

  // State management
  const [inputX, setInputX] = useState("");
  const [inputY, setInputY] = useState("");
  const [result, setResult] = useState(null);
  const [showResiduals, setShowResiduals] = useState(false);
  const [predictionX, setPredictionX] = useState("");
  const [predictionY, setPredictionY] = useState(null);
  const [error, setError] = useState("");

  const xs = useMemo(() => parseSeries(inputX), [inputX]);
  const ys = useMemo(() => parseSeries(inputY), [inputY]);

  const updateInputs = (x, y) => {
    setInputX(x);
    setInputY(y);
    setResult(null);
    setPredictionX("");
    setPredictionY(null);
    setError("");
  };

  const calculateStatistics = () => {
    setError("");
    setPredictionY(null);
    try {
      const fit = fitRegression(xs, ys);
      setResult(fit);
      const correlation = fit.r === null ? "Correlation and R-squared are undefined because Y is constant."
        : `Correlation: ${fit.r.toFixed(4)}, ${describeCorrelation(fit.r)}. R-squared: ${(fit.r2 * 100).toFixed(2)}%.`;
      announcePolite(`${correlation} Regression: y equals ${fit.intercept.toFixed(4)} plus ${fit.slope.toFixed(4)} x.`);
    } catch (e) {
      setResult(null);
      setError(e.message);
    }
  };

  const makePrediction = () => {
    const x = Number(predictionX);
    const predicted = predict(result, x);
    if (!predictionX.trim() || !Number.isFinite(predicted)) {
      setError("Please enter a valid number for X.");
      setPredictionY(null);
      return;
    }
    setError("");
    setPredictionY(predicted);
  };

  const loadSample = (index) => {
    const sample = SAMPLE_DATASETS[index];
    updateInputs(sample.dataX, sample.dataY);
    announcePolite('Loaded sample: ' + sample.name);
  };

  return (
    <div className="min-h-screen bg-platinum py-8">
      <div className="container mx-auto px-4 max-w-6xl [overflow-wrap:anywhere]">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-3xl font-bold text-darkGrey mb-3">
            Correlation & Linear Regression Calculator
          </h2>
          <p className="text-darkGrey opacity-80">
            Analyze relationships between two variables. Calculate correlation, determine regression equation, and make predictions.
          </p>
        </div>

        {/* Sample Datasets */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-bold text-darkGrey mb-3 flex items-center gap-2">
            Sample Datasets
            <InfoIcon info="Click to load pre-configured example data for quick testing" />
          </h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-3">
            {SAMPLE_DATASETS.map((sample, index) => (
              <button
                key={index}
                onClick={() => loadSample(index)}
                className="p-3 bg-darkTeal/10 hover:bg-darkTeal/20 border-2 border-darkTeal rounded-lg text-left transition-all"
              >
                <div className="font-semibold text-darkGrey text-sm">{sample.name}</div>
                <div className="text-xs text-darkGrey opacity-70 mt-1">{sample.description}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Input Section */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <h2 className="text-xl font-bold text-darkGrey mb-4 flex items-center gap-2">
            Enter Data
            <InfoIcon info="Enter values separated by commas or spaces. Both X and Y must have the same number of values (max 1000 pairs)." />
          </h2>

          <div className="grid md:grid-cols-2 gap-4 mb-4">
            {/* X Variable Input */}
            <div>
              <label htmlFor="corr-input-x" className="block text-darkGrey font-semibold mb-2">
                X Variable (Independent)
              </label>
              <textarea
                id="corr-input-x"
                value={inputX}
                onChange={(e) => updateInputs(e.target.value, inputY)}
                placeholder="Example: 1, 2, 3, 4, 5 or 1 2 3 4 5"
                className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-darkTeal focus:outline-none resize-none"
                rows="5"
                aria-invalid={!!error && !result}
                aria-describedby="corr-error"
              />
              <p className="text-xs text-darkGrey/80 mt-1">Enter values separated by commas, spaces, or new lines</p>
              <div className="text-sm text-darkGrey opacity-70 mt-1">
                Values: {xs.length} / {MAX_PAIRS}
              </div>
            </div>

            {/* Y Variable Input */}
            <div>
              <label htmlFor="corr-input-y" className="block text-darkGrey font-semibold mb-2">
                Y Variable (Dependent)
              </label>
              <textarea
                id="corr-input-y"
                aria-invalid={!!error && !result}
                aria-describedby="corr-error"
                value={inputY}
                onChange={(e) => updateInputs(inputX, e.target.value)}
                placeholder="Example: 10, 20, 30, 40, 50 or 10 20 30 40 50"
                className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-darkTeal focus:outline-none resize-none"
                rows="5"
              />
              <p className="text-xs text-darkGrey/80 mt-1">Enter values separated by commas, spaces, or new lines</p>
              <div className="text-sm text-darkGrey opacity-70 mt-1">
                Values: {ys.length} / {MAX_PAIRS}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap gap-3">
            <button
              onClick={calculateStatistics}
              className="px-6 py-3 bg-darkTeal text-white rounded-lg hover:bg-darkTeal/90 font-semibold transition-all shadow-md hover:shadow-lg"
            >
              Calculate
            </button>
            <button
              onClick={() => updateInputs("", "")}
              className="px-6 py-3 bg-gray-600 text-white rounded-lg hover:bg-gray-700 font-semibold transition-all"
            >
              Clear
            </button>
          </div>
          <p id="corr-error" className="text-red-700 text-sm mt-2" role="status">{!result && error}</p>
        </div>

        {/* Results Section */}
        {result && (
          <>
            {/* Statistics Results */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
              <h2 className="text-xl font-bold text-darkGrey mb-4">Statistical Results</h2>

              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {/* Sample Size */}
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-darkGrey opacity-70 mb-1">Sample Size</div>
                  <div className="text-2xl font-bold text-darkGrey">{result.n}</div>
                </div>

                {/* Correlation Coefficient */}
                <div className="p-4 bg-darkTeal/10 rounded-lg border-2 border-darkTeal">
                  <div className="text-sm text-darkGrey opacity-70 mb-1 flex items-center gap-1">
                    Correlation (r)
                    <InfoIcon info="Measures strength and direction of linear relationship. Range: -1 to +1" />
                  </div>
                  <div className="text-2xl font-bold text-darkGrey">{result.r?.toFixed(4) ?? "Undefined"}</div>
                  <div className="text-sm text-darkTeal font-semibold mt-1">
                    {describeCorrelation(result.r)}
                  </div>
                </div>

                {/* R-Squared */}
                <div className="p-4 bg-accent/10 rounded-lg border-2 border-accent">
                  <div className="text-sm text-darkGrey opacity-70 mb-1 flex items-center gap-1">
                    R² (R-Squared)
                    <InfoIcon info="Percentage of variance in Y explained by X. Higher is better fit." />
                  </div>
                  <div className="text-2xl font-bold text-darkGrey">{result.r2 === null ? "Undefined" : `${(result.r2 * 100).toFixed(2)}%`}</div>
                  <div className="text-sm text-darkGrey opacity-70 mt-1">
                    {result.r2?.toFixed(4) ?? "Y is constant"}
                  </div>
                </div>

                {/* Mean X */}
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-darkGrey opacity-70 mb-1">Mean of X</div>
                  <div className="text-2xl font-bold text-darkGrey">{result.meanX.toFixed(4)}</div>
                </div>

                {/* Mean Y */}
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-darkGrey opacity-70 mb-1">Mean of Y</div>
                  <div className="text-2xl font-bold text-darkGrey">{result.meanY.toFixed(4)}</div>
                </div>

                {/* Standard Error */}
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="text-sm text-darkGrey opacity-70 mb-1 flex items-center gap-1">
                    Standard Error
                    <InfoIcon info="Residual standard error = √(sum of squared residuals / (n − 2)). At least three pairs are needed." />
                  </div>
                  <div className="text-2xl font-bold text-darkGrey">{result.standardError?.toFixed(4) ?? "Requires 3 pairs"}</div>
                </div>
              </div>

              {/* Regression Equation */}
              <div className="p-6 bg-gradient-to-r from-darkTeal/20 to-accent/20 rounded-lg border-2 border-darkTeal">
                <h3 className="text-lg font-bold text-darkGrey mb-3 flex items-center gap-2">
                  Regression Equation
                  <InfoIcon info="Use this equation to predict Y values from X values" />
                </h3>
                <div className="text-center">
                  <div className="text-3xl font-bold text-darkGrey mb-2">
                    ŷ = {result.intercept.toFixed(4)} {result.slope < 0 ? "−" : "+"} {Math.abs(result.slope).toFixed(4)}x
                  </div>
                  <div className="text-sm text-darkGrey opacity-80">
                    where ŷ is the predicted value of Y
                  </div>
                </div>
              </div>
            </div>

            {/* Prediction Tool */}
            <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
              <h2 className="text-xl font-bold text-darkGrey mb-4 flex items-center gap-2">
                Make Predictions
                <InfoIcon info="Enter an X value to predict the corresponding Y value using the regression equation" />
              </h2>

              <div className="flex flex-wrap gap-3 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label htmlFor="corr-prediction-x" className="block text-darkGrey font-semibold mb-2">
                    Enter X value:
                  </label>
                  <input
                    id="corr-prediction-x"
                    aria-invalid={!!error}
                    aria-describedby="prediction-error"
                    type="number"
                    value={predictionX}
                    onChange={(e) => { setPredictionX(e.target.value); setPredictionY(null); setError(""); }}
                    placeholder="Enter X value"
                    className="w-full p-3 border-2 border-gray-300 rounded-lg focus:border-darkTeal focus:outline-none"
                  />
                </div>
                <button
                  onClick={makePrediction}
                  className="px-6 py-3 bg-darkTeal text-white rounded-lg hover:bg-darkTeal/90 font-semibold transition-all"
                >
                  Predict Y
                </button>
              </div>

              <p id="prediction-error" className="text-red-700 text-sm empty:hidden mt-2" role="status">{error}</p>
              {predictionY !== null && (
                <div className="mt-4 p-4 bg-accent/20 border-2 border-accent rounded-lg">
                  <div className="text-center">
                    <div className="text-sm text-darkGrey opacity-80 mb-1">Predicted Y value:</div>
                    <div className="text-3xl font-bold text-darkGrey">
                      {predictionY.toFixed(4)}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Visualization */}
            <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6 mb-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-darkGrey">Visualization</h2>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showResiduals}
                    onChange={(e) => setShowResiduals(e.target.checked)}
                    className="w-5 h-5 accent-darkTeal"
                  />
                  <span className="text-darkGrey font-semibold">Show Residual Plot</span>
                </label>
              </div>
              <RegressionPlot result={result} />
              {showResiduals && <RegressionPlot result={result} residual />}
              <details className="mt-4 text-sm text-darkGrey">
                <summary className="cursor-pointer font-semibold text-darkTeal">View observed values, predictions and residuals</summary>
                <div className="mt-2 max-h-72 overflow-auto" tabIndex={0} role="region" aria-label="Regression data">
                  <table className="w-full text-right tabular-nums">
                    <caption className="text-left py-2">Residual = observed Y − predicted Y</caption>
                    <thead className="sticky top-0 bg-gray-100">
                      <tr>{['X', 'Observed Y', 'Predicted Y', 'Residual'].map(label => <th className="p-2" scope="col" key={label}>{label}</th>)}</tr>
                    </thead>
                    <tbody>
                      {result.points.map((point, i) => (
                        <tr key={i} className="border-b">
                          <td className="p-2">{point.x}</td>
                          <td className="p-2">{point.y}</td>
                          <td className="p-2">{point.predicted.toFixed(4)}</td>
                          <td className="p-2">{point.residual.toFixed(4)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>

            {/* Interpretation Guide */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-xl font-bold text-darkGrey mb-4">Interpretation Guide</h2>

              <div className="space-y-4">
                <div className="p-4 bg-blue-50 rounded-lg">
                  <h3 className="font-bold text-darkGrey mb-2">Correlation Coefficient (r)</h3>
                  <ul className="list-disc list-inside text-darkGrey opacity-90 space-y-1 text-sm">
                    <li>r = 1: Perfect positive correlation</li>
                    <li>r = 0: No linear correlation</li>
                    <li>r = -1: Perfect negative correlation</li>
                    <li>Very strong: |r| ≥ 0.9</li>
                    <li>Strong: 0.7 ≤ |r| &lt; 0.9</li>
                    <li>Moderate: 0.5 ≤ |r| &lt; 0.7</li>
                    <li>Weak: 0.3 ≤ |r| &lt; 0.5</li>
                    <li>Very weak: 0 &lt; |r| &lt; 0.3</li>
                  </ul>
                </div>

                <div className="p-4 bg-green-50 rounded-lg">
                  <h3 className="font-bold text-darkGrey mb-2">R-Squared (R²)</h3>
                  <p className="text-darkGrey opacity-90 text-sm">
                    {result.r2 === null ? "R² is undefined because Y has no variation."
                      : `The fitted line explains ${(result.r2 * 100).toFixed(2)}% of the variation in Y in this sample.`}
                  </p>
                </div>

                <div className="p-4 bg-yellow-50 rounded-lg">
                  <h3 className="font-bold text-darkGrey mb-2">Regression Equation</h3>
                  <p className="text-darkGrey opacity-90 text-sm">
                    <strong>Slope ({result.slope.toFixed(4)}):</strong> {result.slope === 0 ? 'Predicted Y stays constant.' : `For every 1-unit increase in X, predicted Y ${result.slope > 0 ? 'increases' : 'decreases'} by ${Math.abs(result.slope).toFixed(4)} units.`}
                  </p>
                  <p className="text-darkGrey opacity-90 text-sm mt-2">
                    <strong>Intercept ({result.intercept.toFixed(4)}):</strong> When X = 0, the predicted Y value is {result.intercept.toFixed(4)}.
                  </p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default CorrelationRegressionCalculator;
