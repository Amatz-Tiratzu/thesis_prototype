import React, { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Code2,
  Copy,
  Check,
  Play,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { EvaluatedStudent, RiskThresholds } from '../types/student';
import { TrainingResults, trainAndEvaluateModels } from '../utils/mlEngine';
import { buildPyodideScript, PYTHON_SCRIPTS } from '../utils/pythonBundle';

interface ModelLabPageProps {
  students: EvaluatedStudent[];
  thresholds: RiskThresholds;
}

declare global {
  interface Window {
    loadPyodide?: (config: { indexURL: string }) => Promise<{
      loadPackage: (packages: string[]) => Promise<void>;
      runPythonAsync: (code: string) => Promise<unknown>;
      setStdout: (opts: { batched: (msg: string) => void }) => void;
    }>;
  }
}

export const ModelLabPage: React.FC<ModelLabPageProps> = ({ students, thresholds }) => {
  const [seed, setSeed] = useState(42);
  const [results, setResults] = useState<TrainingResults>(() =>
    trainAndEvaluateModels(students, 42)
  );
  const [activeTab, setActiveTab] = useState<'metrics' | 'stats' | 'python'>('metrics');
  const [selectedScriptIdx, setSelectedScriptIdx] = useState(2);
  const [copiedFile, setCopiedFile] = useState<string | null>(null);

  const [pyStatus, setPyStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [pyOutput, setPyOutput] = useState<string>('');

  useEffect(() => {
    setResults(trainAndEvaluateModels(students, seed));
  }, [students, seed]);

  const handleTrain = () => {
    setResults(trainAndEvaluateModels(students, seed));
  };

  const handleCopyScript = async (filename: string, code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedFile(filename);
    setTimeout(() => setCopiedFile(null), 1800);
  };

  const handleRunPyodide = async () => {
    setPyStatus('loading');
    setPyOutput('Initializing Python 3 (Pyodide WebAssembly) and loading pandas, numpy, scipy, scikit-learn...');
    try {
      if (!window.loadPyodide) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.js';
          script.async = true;
          script.onload = () => resolve();
          script.onerror = () =>
            reject(new Error('Unable to load Pyodide CDN in offline/restricted environment.'));
          document.head.appendChild(script);
        });
      }

      if (!window.loadPyodide) {
        throw new Error('Pyodide loader unavailable.');
      }

      const pyodide = await window.loadPyodide({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/',
      });
      await pyodide.loadPackage(['numpy', 'pandas', 'scipy', 'scikit-learn']);

      const lines: string[] = [];
      pyodide.setStdout({
        batched: (msg: string) => lines.push(msg),
      });

      const pyCode = buildPyodideScript(students, thresholds.highGpa, thresholds.modGpa);
      await pyodide.runPythonAsync(pyCode);
      setPyOutput(lines.join('\n'));
      setPyStatus('done');
    } catch (err) {
      setPyStatus('error');
      setPyOutput(
        err instanceof Error
          ? `${err.message} You can still run the full VS Code Python 3 suite locally via python/run_pipeline.py.`
          : 'Failed to initialize in-browser Python 3 runtime.'
      );
    }
  };

  const rfModel = results.models.find((m) => m.modelName === 'Random Forest');
  const dtModel = results.models.find((m) => m.modelName === 'Decision Tree');
  const baseModel = results.models.find((m) => m.modelName === 'Majority Baseline');

  const formatPct = (val: number) => `${(val * 100).toFixed(1)}%`;

  return (
    <div className="space-y-6">
      {/* Pilot Mode vs Outcome Mode Banner */}
      {results.pilotMode ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800/80 dark:bg-amber-950/50 dark:text-amber-100">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-400" />
            <div>
              <p className="font-semibold">Pilot Mode Notice</p>
              <p className="mt-0.5">
                Pilot mode: the label is derived from GPA, CGPA and PctPass, so results demonstrate the pipeline only and are not research findings.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
            <div>
              <p className="font-semibold">StudentStatus Target Active (Zero-Leakage Mode)</p>
              <p className="mt-0.5">
                Target is Dropout (Withdrawn or Dropped Out) vs Persisted (Retained or Graduated). Predictors are restricted strictly to first-year admission features only.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Training Controls & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
            <span>Random Seed</span>
            <input
              type="number"
              value={seed}
              onChange={(e) => setSeed(Number(e.target.value) || 42)}
              className="w-20 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </label>
          <button
            type="button"
            onClick={handleTrain}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-900 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Play className="h-3.5 w-3.5" />
            Retrain (70/30 Stratified + Weighted)
          </button>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Train: {results.trainCount} · Test: {results.testCount} · Positive ({results.positiveClassName}) in test: {results.positiveTestCount}
          </span>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setActiveTab('metrics')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'metrics'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Models &amp; Metrics
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('stats')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'stats'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            SciPy &amp; Logistic Stats
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('python')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'python'
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            Python 3 (VS Code / Pyodide)
          </button>
        </div>
      </div>

      {activeTab === 'metrics' && (
        <div className="space-y-6">
          {/* Metrics Comparison Table */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Classifier Performance vs Majority-Class Baseline (Positive Class: {results.positiveClassName})
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Evaluated on the stratified 30% holdout split with class weighting applied during training.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Model</th>
                    <th className="px-4 py-3 text-right">Accuracy</th>
                    <th className="px-4 py-3 text-right">Precision</th>
                    <th className="px-4 py-3 text-right">Recall</th>
                    <th className="px-4 py-3 text-right">F1 Score</th>
                    <th className="px-4 py-3 text-right">ROC-AUC</th>
                    <th className="px-4 py-3 text-right">Acc vs Baseline</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {results.models.map((m) => {
                    const deltaAcc = baseModel ? m.accuracy - baseModel.accuracy : 0;
                    return (
                      <tr key={m.modelName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-4 py-3 font-semibold text-slate-900 dark:text-slate-100">
                          {m.modelName}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatPct(m.accuracy)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatPct(m.precision)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatPct(m.recall)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                          {formatPct(m.f1)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                          {m.rocAuc.toFixed(3)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                          {m.modelName === 'Majority Baseline'
                            ? 'Reference'
                            : `${deltaAcc >= 0 ? '+' : ''}${(deltaAcc * 100).toFixed(1)} pp`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Confusion Matrices & Feature Importance */}
          <div className="grid gap-6 lg:grid-cols-2">
            {[rfModel, dtModel].map(
              (model) =>
                model && (
                  <div
                    key={model.modelName}
                    className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {model.modelName} Confusion Matrix
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Rows = Actual class · Columns = Predicted class
                    </p>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full border-collapse text-center text-xs">
                        <thead>
                          <tr>
                            <th className="p-2 text-left text-slate-500 dark:text-slate-400">
                              Actual \ Pred
                            </th>
                            {model.classLabels.map((lbl) => (
                              <th
                                key={lbl}
                                className="border border-slate-200 bg-slate-50 p-2 font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                              >
                                {lbl}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {model.confusionMatrix.map((row, rIdx) => (
                            <tr key={model.classLabels[rIdx]}>
                              <th className="border border-slate-200 bg-slate-50 p-2 text-left font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                                {model.classLabels[rIdx]}
                              </th>
                              {row.map((cell, cIdx) => {
                                const isDiag = rIdx === cIdx;
                                return (
                                  <td
                                    key={cIdx}
                                    className={`border border-slate-200 p-3 font-mono text-sm font-bold tabular-nums dark:border-slate-800 ${
                                      isDiag
                                        ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                                        : cell > 0
                                          ? 'bg-amber-50/70 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
                                          : 'text-slate-400 dark:text-slate-600'
                                    }`}
                                  >
                                    {cell}
                                  </td>
                                );
                              })}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
            )}
          </div>

          {/* Ranked Feature Importance Bar Chart */}
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Ranked Feature Importance (Random Forest)
            </h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Normalized permutation importance computed on the stratified holdout split
            </p>
            <div className="mt-4 h-96 sm:h-[440px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={results.featureImportance}
                  layout="vertical"
                  margin={{ top: 8, right: 56, left: 24, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 13, fontWeight: 500 }}
                    tickFormatter={(v) => `${(Number(v) * 100).toFixed(0)}%`}
                  />
                  <YAxis
                    type="category"
                    dataKey="feature"
                    width={195}
                    tick={{ fontSize: 13, fontWeight: 600 }}
                    interval={0}
                  />
                  <Tooltip
                    contentStyle={{ borderRadius: '10px', fontSize: '13px', fontWeight: 500 }}
                    formatter={(val) => [`${(Number(val ?? 0) * 100).toFixed(1)}%`, 'Importance']}
                  />
                  <Bar dataKey="importance" fill="#166534" radius={[0, 6, 6, 0]} barSize={22}>
                    <LabelList
                      dataKey="importance"
                      position="right"
                      formatter={(val) => `${(Number(val ?? 0) * 100).toFixed(1)}%`}
                      style={{ fontSize: 13, fill: '#475569', fontWeight: 700 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Non-Parametric Hypothesis Tests &amp; Spearman Correlations
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Mann-Whitney U comparing At-Risk (Moderate/High) vs Low Risk; Spearman rho vs GPA
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Feature</th>
                    <th className="px-3 py-2.5 text-right">At-Risk Med</th>
                    <th className="px-3 py-2.5 text-right">Low-Risk Med</th>
                    <th className="px-3 py-2.5 text-right">U Stat</th>
                    <th className="px-3 py-2.5 text-right">p-value</th>
                    <th className="px-4 py-2.5 text-right">Spearman rho</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {results.statTests.map((row) => (
                    <tr key={row.feature} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">
                        {row.feature}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.atRiskMedian}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.lowRiskMedian}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.mannWhitneyU}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.mannWhitneyP < 0.001 ? '< 0.001' : row.mannWhitneyP.toFixed(4)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.spearmanRhoWithGpa.toFixed(3)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Logistic Regression (Baseline Non-Grade Covariates vs At-Risk)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Log-odds coefficients and odds ratios (exp(beta)) mirrored in statsmodels.Logit
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Predictor</th>
                    <th className="px-4 py-2.5 text-right">Coefficient (beta)</th>
                    <th className="px-4 py-2.5 text-right">Odds Ratio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {results.logisticCoeffs.map((row) => (
                    <tr key={row.predictor} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-slate-100">
                        {row.predictor}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                        {row.coefficient.toFixed(4)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {row.oddsRatio.toFixed(4)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'python' && (
        <div className="space-y-6">
          {/* Optional Pyodide Live Python 3 Runner */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                  <Terminal className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                  Run Real Python 3 in Browser (Pyodide: pandas · NumPy · SciPy · scikit-learn)
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Executes the actual Python 3 scikit-learn RandomForestClassifier, DecisionTreeClassifier, and SciPy Mann-Whitney U pipeline in WebAssembly on the active dataset.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunPyodide()}
                disabled={pyStatus === 'loading'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-900 disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                <Play className="h-3.5 w-3.5" />
                {pyStatus === 'loading' ? 'Running Python 3...' : 'Run Python 3 Pipeline'}
              </button>
            </div>
            {pyOutput && (
              <pre className="mt-4 max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-emerald-300 dark:border-slate-800">
                {pyOutput}
              </pre>
            )}
          </div>

          {/* VS Code Python 3 Script Inspector */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Code2 className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    VS Code Python 3 Thesis Codebase
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {PYTHON_SCRIPTS[selectedScriptIdx].libraries}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {PYTHON_SCRIPTS.map((script, idx) => (
                  <button
                    key={script.filename}
                    type="button"
                    onClick={() => setSelectedScriptIdx(idx)}
                    className={`rounded-md px-2.5 py-1.5 font-mono text-xs transition-colors whitespace-nowrap shrink-0 ${
                      selectedScriptIdx === idx
                        ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {script.filename}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyScript(
                      PYTHON_SCRIPTS[selectedScriptIdx].filename,
                      PYTHON_SCRIPTS[selectedScriptIdx].code
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {copiedFile === PYTHON_SCRIPTS[selectedScriptIdx].filename ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </>
                  )}
                </button>
              </div>
            </div>
            <pre className="max-h-[420px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
              {PYTHON_SCRIPTS[selectedScriptIdx].code}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
