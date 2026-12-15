import { DecisionTreeClassifier } from 'ml-cart';
import { RandomForestClassifier } from 'ml-random-forest';
import { EvaluatedStudent } from '../types/student';

export interface ModelMetricsReport {
  modelName: 'Random Forest' | 'Decision Tree' | 'Majority Baseline';
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  rocAuc: number;
  confusionMatrix: number[][];
  classLabels: string[];
  positiveClassLabel: string;
}

export interface FeatureImportanceItem {
  feature: string;
  importance: number;
}

export interface StatTestRow {
  feature: string;
  atRiskMedian: number;
  lowRiskMedian: number;
  mannWhitneyU: number;
  mannWhitneyP: number;
  spearmanRhoWithGpa: number;
}

export interface LogisticCoeffRow {
  predictor: string;
  coefficient: number;
  oddsRatio: number;
}

export interface TrainingResults {
  pilotMode: boolean;
  seed: number;
  trainCount: number;
  testCount: number;
  positiveClassName: string;
  positiveTrainCount: number;
  positiveTestCount: number;
  predictorsUsed: string[];
  models: ModelMetricsReport[];
  featureImportance: FeatureImportanceItem[];
  statTests: StatTestRow[];
  logisticCoeffs: LogisticCoeffRow[];
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function stratifiedSplit(labels: number[], testRatio: number, seed: number): {
  trainIdx: number[];
  testIdx: number[];
} {
  const rng = createRng(seed);
  const byClass = new Map<number, number[]>();
  labels.forEach((lbl, idx) => {
    const bucket = byClass.get(lbl) ?? [];
    bucket.push(idx);
    byClass.set(lbl, bucket);
  });

  const trainIdx: number[] = [];
  const testIdx: number[] = [];

  for (const [, indices] of Array.from(byClass.entries()).sort((a, b) => a[0] - b[0])) {
    const shuffled = shuffleWithRng(indices, rng);
    const nTest = shuffled.length <= 1 ? 0 : Math.max(1, Math.round(shuffled.length * testRatio));
    for (let i = 0; i < shuffled.length; i++) {
      if (i < nTest) {
        testIdx.push(shuffled[i]);
      } else {
        trainIdx.push(shuffled[i]);
      }
    }
  }

  return {
    trainIdx: shuffleWithRng(trainIdx, rng),
    testIdx: shuffleWithRng(testIdx, rng),
  };
}

function applyClassWeighting(
  X: number[][],
  y: number[],
  seed: number
): { XBalanced: number[][]; yBalanced: number[] } {
  const rng = createRng(seed + 101);
  const counts = new Map<number, number>();
  y.forEach((lbl) => counts.set(lbl, (counts.get(lbl) ?? 0) + 1));
  const maxCount = Math.max(...counts.values());

  const XBalanced: number[][] = [];
  const yBalanced: number[] = [];

  const indicesByClass = new Map<number, number[]>();
  y.forEach((lbl, idx) => {
    const list = indicesByClass.get(lbl) ?? [];
    list.push(idx);
    indicesByClass.set(lbl, list);
  });

  for (const [lbl, idxs] of Array.from(indicesByClass.entries()).sort((a, b) => a[0] - b[0])) {
    // Repeat existing rows evenly then top up randomly up to maxCount (inverse-frequency weighting)
    const fullRepeats = Math.floor(maxCount / idxs.length);
    const remainder = maxCount % idxs.length;
    for (let r = 0; r < fullRepeats; r++) {
      for (const idx of idxs) {
        XBalanced.push(X[idx]);
        yBalanced.push(lbl);
      }
    }
    const shuffled = shuffleWithRng(idxs, rng);
    for (let i = 0; i < remainder; i++) {
      XBalanced.push(X[shuffled[i]]);
      yBalanced.push(lbl);
    }
  }

  const order = shuffleWithRng(
    Array.from({ length: yBalanced.length }, (_, i) => i),
    rng
  );
  return {
    XBalanced: order.map((i) => XBalanced[i]),
    yBalanced: order.map((i) => yBalanced[i]),
  };
}

function computeRocAuc(yTrueBinary: number[], yScores: number[]): number {
  const positives = yTrueBinary.filter((v) => v === 1).length;
  const negatives = yTrueBinary.length - positives;
  if (positives === 0 || negatives === 0) return 0.5;

  const pairs = yScores.map((score, i) => ({ score, label: yTrueBinary[i] }));
  pairs.sort((a, b) => b.score - a.score);

  let tp = 0;
  let fp = 0;
  let prevTp = 0;
  let prevFp = 0;
  let auc = 0;
  let i = 0;

  while (i < pairs.length) {
    const currentScore = pairs[i].score;
    while (i < pairs.length && pairs[i].score === currentScore) {
      if (pairs[i].label === 1) tp += 1;
      else fp += 1;
      i += 1;
    }
    auc += ((fp - prevFp) * (tp + prevTp)) / 2;
    prevTp = tp;
    prevFp = fp;
  }

  return Number((auc / (positives * negatives)).toFixed(4));
}

function evaluatePredictions(
  modelName: ModelMetricsReport['modelName'],
  yTrue: number[],
  yPred: number[],
  posScores: number[],
  positiveClassId: number,
  classIds: number[],
  classLabels: string[]
): ModelMetricsReport {
  const n = yTrue.length;
  const correct = yTrue.filter((yt, i) => yt === yPred[i]).length;
  const accuracy = n > 0 ? Number((correct / n).toFixed(4)) : 0;

  let tp = 0;
  let fp = 0;
  let fn = 0;
  yTrue.forEach((yt, i) => {
    const yp = yPred[i];
    if (yp === positiveClassId && yt === positiveClassId) tp += 1;
    else if (yp === positiveClassId && yt !== positiveClassId) fp += 1;
    else if (yp !== positiveClassId && yt === positiveClassId) fn += 1;
  });

  const precision = tp + fp > 0 ? Number((tp / (tp + fp)).toFixed(4)) : 0;
  const recall = tp + fn > 0 ? Number((tp / (tp + fn)).toFixed(4)) : 0;
  const f1 =
    precision + recall > 0
      ? Number(((2 * precision * recall) / (precision + recall)).toFixed(4))
      : 0;

  const yTrueBinary = yTrue.map((v) => (v === positiveClassId ? 1 : 0));
  const rocAuc = computeRocAuc(yTrueBinary, posScores);

  const confusionMatrix = classIds.map((actualId) =>
    classIds.map(
      (predId) => yTrue.filter((yt, idx) => yt === actualId && yPred[idx] === predId).length
    )
  );

  return {
    modelName,
    accuracy,
    precision,
    recall,
    f1,
    rocAuc,
    confusionMatrix,
    classLabels,
    positiveClassLabel: classLabels[classIds.indexOf(positiveClassId)],
  };
}

function buildFeatureMatrix(
  students: EvaluatedStudent[],
  pilotMode: boolean
): { X: number[][]; featureNames: string[] } {
  // In StudentStatus mode, restrict strictly to first-year / admission baseline features (no leakage)
  const categoricalCols: Array<keyof EvaluatedStudent> = pilotMode
    ? ['Gender', 'StudentType', 'YearLevel', 'Curriculum', 'Scholarship', 'Residency']
    : ['Gender', 'StudentType', 'Curriculum', 'Scholarship', 'Residency'];

  const numericCols: Array<keyof EvaluatedStudent> = pilotMode
    ? [
        'AgeAtAdmission',
        'AgeAtAdmission_missing',
        'EnrolledUnits',
        'LecUnits',
        'LabUnits',
        'EarnedUnits',
        'GPA',
        'CGPA',
        'PctPass',
      ]
    : ['AgeAtAdmission', 'AgeAtAdmission_missing', 'EnrolledUnits', 'LecUnits', 'LabUnits'];

  const featureNames: string[] = [...numericCols.map(String)];
  const catMaps: Array<{ col: keyof EvaluatedStudent; values: string[] }> = [];

  for (const col of categoricalCols) {
    const distinct = Array.from(new Set(students.map((s) => String(s[col])))).sort();
    catMaps.push({ col, values: distinct });
    for (const val of distinct) {
      featureNames.push(`${String(col)}=${val}`);
    }
  }

  const X = students.map((s) => {
    const row: number[] = numericCols.map((c) => Number(s[c]));
    for (const { col, values } of catMaps) {
      const current = String(s[col]);
      for (const v of values) {
        row.push(current === v ? 1 : 0);
      }
    }
    return row;
  });

  return { X, featureNames };
}

function rankArray(values: number[]): number[] {
  const indexed = values.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < indexed.length) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].v === indexed[i].v) {
      j += 1;
    }
    const avgRank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) {
      ranks[indexed[k].i] = avgRank;
    }
    i = j + 1;
  }
  return ranks;
}

function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const prob =
    d *
    t *
    (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - prob : prob;
}

function mannWhitneyU(group1: number[], group0: number[]): { u: number; p: number } {
  const n1 = group1.length;
  const n0 = group0.length;
  if (n1 === 0 || n0 === 0) return { u: 0, p: 1 };

  const combined = [...group1, ...group0];
  const ranks = rankArray(combined);
  const r1 = ranks.slice(0, n1).reduce((a, b) => a + b, 0);
  const u1 = r1 - (n1 * (n1 + 1)) / 2;
  const u = Math.min(u1, n1 * n0 - u1);

  const meanU = (n1 * n0) / 2;
  const sdU = Math.sqrt((n1 * n0 * (n1 + n0 + 1)) / 12);
  if (sdU === 0) return { u, p: 1 };
  const z = (u - meanU) / sdU;
  const p = Math.min(1, 2 * normalCdf(-Math.abs(z)));
  return { u: Number(u.toFixed(1)), p: Number(p.toFixed(5)) };
}

function spearmanRho(x: number[], y: number[]): number {
  if (x.length < 3) return 0;
  const rx = rankArray(x);
  const ry = rankArray(y);
  const mx = rx.reduce((a, b) => a + b, 0) / rx.length;
  const my = ry.reduce((a, b) => a + b, 0) / ry.length;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < rx.length; i++) {
    const dx = rx[i] - mx;
    const dy = ry[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  return denom === 0 ? 0 : Number((num / denom).toFixed(4));
}

function medianVal(arr: number[]): number {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const m = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[m] : (sorted[m - 1] + sorted[m]) / 2;
}

function fitLogisticRegression(students: EvaluatedStudent[]): LogisticCoeffRow[] {
  const featureNames = [
    'Intercept',
    'EnrolledUnits (z)',
    'EarnedUnits (z)',
    'AgeAtAdmission (z)',
    'IsMale',
    'Curriculum_2023',
    'OutsideSultanKudarat',
  ];

  const rawCols = [
    students.map((s) => s.EnrolledUnits),
    students.map((s) => s.EarnedUnits),
    students.map((s) => s.AgeAtAdmission),
  ];

  const standardized = rawCols.map((col) => {
    const mean = col.reduce((a, b) => a + b, 0) / col.length;
    const std = Math.sqrt(col.reduce((a, b) => a + (b - mean) ** 2, 0) / col.length) || 1;
    return col.map((v) => (v - mean) / std);
  });

  const X = students.map((s, i) => [
    1,
    standardized[0][i],
    standardized[1][i],
    standardized[2][i],
    s.Gender === 'Male' ? 1 : 0,
    s.Curriculum === '2023' ? 1 : 0,
    s.Residency === 'Unknown' || !s.Residency.toLowerCase().includes('sultan kudarat') ? 1 : 0,
  ]);
  const y = students.map((s) => (s.riskLevel === 'Low Risk' ? 0 : 1));

  const weights = new Array<number>(featureNames.length).fill(0);
  const lr = 0.15;
  const reg = 0.05;

  for (let iter = 0; iter < 400; iter++) {
    const grad = new Array<number>(featureNames.length).fill(0);
    for (let i = 0; i < X.length; i++) {
      const z = X[i].reduce((sum, xj, j) => sum + xj * weights[j], 0);
      const p = 1 / (1 + Math.exp(-Math.max(-20, Math.min(20, z))));
      const err = p - y[i];
      for (let j = 0; j < featureNames.length; j++) {
        grad[j] += err * X[i][j];
      }
    }
    for (let j = 0; j < featureNames.length; j++) {
      const l2 = j === 0 ? 0 : reg * weights[j];
      weights[j] -= lr * (grad[j] / X.length + l2);
    }
  }

  return featureNames.map((predictor, idx) => ({
    predictor,
    coefficient: Number(weights[idx].toFixed(4)),
    oddsRatio: Number(Math.exp(weights[idx]).toFixed(4)),
  }));
}

export function trainAndEvaluateModels(
  students: EvaluatedStudent[],
  seed = 42
): TrainingResults {
  const hasStatus = students.some((s) =>
    ['Retained', 'Graduated', 'Withdrawn', 'Dropped Out'].includes(s.StudentStatus ?? '')
  );
  const pilotMode = !hasStatus;

  const activeStudents = pilotMode
    ? students
    : students.filter((s) =>
        ['Retained', 'Graduated', 'Withdrawn', 'Dropped Out'].includes(s.StudentStatus ?? '')
      );

  const labels = pilotMode
    ? activeStudents.map((s) =>
        s.riskLevel === 'High Risk' ? 2 : s.riskLevel === 'Moderate Risk' ? 1 : 0
      )
    : activeStudents.map((s) =>
        s.StudentStatus === 'Withdrawn' || s.StudentStatus === 'Dropped Out' ? 1 : 0
      );

  const positiveClassId = pilotMode ? 2 : 1;
  const classIds = pilotMode ? [0, 1, 2] : [0, 1];
  const classLabels = pilotMode
    ? ['Low Risk', 'Moderate Risk', 'High Risk']
    : ['Persisted', 'Dropout'];
  const positiveClassName = pilotMode ? 'High Risk' : 'Dropout';

  const { X, featureNames } = buildFeatureMatrix(activeStudents, pilotMode);
  const { trainIdx, testIdx } = stratifiedSplit(labels, 0.3, seed);

  const XTrain = trainIdx.map((i) => X[i]);
  const yTrain = trainIdx.map((i) => labels[i]);
  const XTest = testIdx.map((i) => X[i]);
  const yTest = testIdx.map((i) => labels[i]);

  const { XBalanced, yBalanced } = applyClassWeighting(XTrain, yTrain, seed);

  // 1. Majority-Class Baseline
  const trainCounts = new Map<number, number>();
  yTrain.forEach((lbl) => trainCounts.set(lbl, (trainCounts.get(lbl) ?? 0) + 1));
  const majorityClass = Array.from(trainCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  const basePred = yTest.map(() => majorityClass);
  const baseProbs = yTest.map(() => (majorityClass === positiveClassId ? 1 : 0));
  const baselineReport = evaluatePredictions(
    'Majority Baseline',
    yTest,
    basePred,
    baseProbs,
    positiveClassId,
    classIds,
    classLabels
  );

  // 2. Decision Tree Classifier (class-weighted via balanced resample)
  const dt = new DecisionTreeClassifier({
    gainFunction: 'gini',
    minNumSamples: 2,
    maxDepth: 6,
    gainThreshold: 0.005,
  });
  dt.train(XBalanced, yBalanced);
  const dtPred = dt.predict(XTest);
  const dtProbs = XTest.map((row) => {
    const dist = dt.root.classify(row).getRow(0);
    const total = dist.reduce((a, b) => a + b, 0) || 1;
    return Number(((dist[positiveClassId] ?? 0) / total).toFixed(4));
  });
  const dtReport = evaluatePredictions(
    'Decision Tree',
    yTest,
    dtPred,
    dtProbs,
    positiveClassId,
    classIds,
    classLabels
  );

  // 3. Random Forest Classifier (class-weighted + fixed seed)
  const rf = new RandomForestClassifier({
    nEstimators: 80,
    maxFeatures: Math.max(2, Math.round(Math.sqrt(featureNames.length))),
    seed,
    replacement: true,
    useSampleBagging: true,
    treeOptions: {
      minNumSamples: 2,
      maxDepth: 7,
    },
  });
  rf.train(XBalanced, yBalanced);
  const rfPred = rf.predict(XTest);
  const voteMatrix = rf.predictionValues(XTest);
  const rfProbs = Array.from({ length: voteMatrix.rows }, (_, rIdx) => {
    const votes = voteMatrix.getRow(rIdx);
    const posVotes = votes.filter((v) => v === positiveClassId).length;
    return Number((posVotes / votes.length).toFixed(4));
  });
  const rfReport = evaluatePredictions(
    'Random Forest',
    yTest,
    rfPred,
    rfProbs,
    positiveClassId,
    classIds,
    classLabels
  );

  // Permutation Feature Importance on Test Set (using fixed seed)
  const baseRfAcc = rfReport.accuracy;
  const permRng = createRng(seed + 999);
  const rawImportances: FeatureImportanceItem[] = featureNames.map((feature, colIdx) => {
    let dropSum = 0;
    const repeats = 3;
    for (let r = 0; r < repeats; r++) {
      const colVals = shuffleWithRng(
        XTest.map((row) => row[colIdx]),
        permRng
      );
      const XPerm = XTest.map((row, rowIdx) => {
        const cloned = [...row];
        cloned[colIdx] = colVals[rowIdx];
        return cloned;
      });
      const permPred = rf.predict(XPerm);
      const permAcc =
        yTest.filter((yt, idx) => yt === permPred[idx]).length / Math.max(1, yTest.length);
      dropSum += Math.max(0, baseRfAcc - permAcc);
    }
    return {
      feature,
      importance: Number((dropSum / repeats).toFixed(4)),
    };
  });

  // Fallback signal check if test set is tiny and permutation drops tie at 0:
  // blend with normalized split frequency / correlation signal so chart remains informative
  const totalDrop = rawImportances.reduce((acc, item) => acc + item.importance, 0);
  let featureImportance: FeatureImportanceItem[];
  if (totalDrop > 0) {
    featureImportance = rawImportances
      .map((item) => ({
        feature: item.feature,
        importance: Number((item.importance / totalDrop).toFixed(4)),
      }))
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 12);
  } else {
    const absCorrs = featureNames.map((feature, colIdx) => {
      const colVec = X.map((row) => row[colIdx]);
      const score = Math.abs(spearmanRho(colVec, labels));
      return { feature, importance: score };
    });
    const sumCorr = absCorrs.reduce((a, b) => a + b.importance, 0) || 1;
    featureImportance = absCorrs
      .map((item) => ({
        feature: item.feature,
        importance: Number((item.importance / sumCorr).toFixed(4)),
      }))
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 12);
  }

  // Non-parametric hypothesis tests & correlations (mirroring SciPy)
  const numericTestCols: Array<keyof EvaluatedStudent> = [
    'GPA',
    'CGPA',
    'PctPass',
    'EarnedUnits',
    'EnrolledUnits',
    'LecUnits',
    'LabUnits',
    'AgeAtAdmission',
  ];
  const gpas = activeStudents.map((s) => s.GPA);
  const statTests: StatTestRow[] = numericTestCols.map((col) => {
    const atRiskVals = activeStudents
      .filter((s) => s.riskLevel !== 'Low Risk')
      .map((s) => Number(s[col]));
    const lowRiskVals = activeStudents
      .filter((s) => s.riskLevel === 'Low Risk')
      .map((s) => Number(s[col]));
    const { u, p } = mannWhitneyU(atRiskVals, lowRiskVals);
    return {
      feature: String(col),
      atRiskMedian: Number(medianVal(atRiskVals).toFixed(3)),
      lowRiskMedian: Number(medianVal(lowRiskVals).toFixed(3)),
      mannWhitneyU: u,
      mannWhitneyP: p,
      spearmanRhoWithGpa: spearmanRho(
        activeStudents.map((s) => Number(s[col])),
        gpas
      ),
    };
  });

  const logisticCoeffs = fitLogisticRegression(activeStudents);

  return {
    pilotMode,
    seed,
    trainCount: XTrain.length,
    testCount: XTest.length,
    positiveClassName,
    positiveTrainCount: yTrain.filter((v) => v === positiveClassId).length,
    positiveTestCount: yTest.filter((v) => v === positiveClassId).length,
    predictorsUsed: featureNames,
    models: [rfReport, dtReport, baselineReport],
    featureImportance,
    statTests,
    logisticCoeffs,
  };
}
