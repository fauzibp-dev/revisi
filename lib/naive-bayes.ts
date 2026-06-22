import type { Athlete, AthleteInput, PredictionResult } from "./types";

type NumericFeature = "tinggi_badan" | "berat_badan" | "usia";

const NUMERIC_FEATURES: NumericFeature[] = ["tinggi_badan", "berat_badan", "usia"];

type NumericStat = {
  mean: number;
  std: number;
};

type ClassStat = {
  count: number;
  prior: number;
  numeric: Record<NumericFeature, NumericStat>;
  genderCounts: Record<string, number>;
};

export type NaiveBayesModel = {
  classes: string[];
  totalRows: number;
  classStats: Record<string, ClassStat>;
  genders: string[];
  predict: (input: AthleteInput) => PredictionResult;
};

export type EvaluationResult = {
  accuracy: number;
  correct: number;
  total: number;
  trainingCount: number;
  testingCount: number;
  predictions: Array<{
    actual: string;
    predicted: string;
    correct: boolean;
  }>;
  confusionMatrix: Record<string, Record<string, number>>;
};

function average(values: number[]): number {
  if (values.length === 0) return 0;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function standardDeviation(values: number[], mean: number): number {
  if (values.length <= 1) return 1;
  const variance =
    values.reduce((sum, value) => sum + Math.pow(value - mean, 2), 0) /
    (values.length - 1);
  return Math.max(Math.sqrt(variance), 1e-6);
}

function gaussianPdf(value: number, mean: number, std: number): number {
  const safeStd = Math.max(std, 1e-6);
  const exponent = -Math.pow(value - mean, 2) / (2 * Math.pow(safeStd, 2));
  return (1 / (safeStd * Math.sqrt(2 * Math.PI))) * Math.exp(exponent);
}

function normalizeLogScores(scores: Array<{ label: string; logScore: number }>) {
  const maxLog = Math.max(...scores.map((score) => score.logScore));
  const exps = scores.map((score) => Math.exp(score.logScore - maxLog));
  const total = exps.reduce((sum, value) => sum + value, 0);

  return scores
    .map((score, index) => ({
      cabang_olahraga: score.label,
      logScore: score.logScore,
      probability: total === 0 ? 0 : exps[index] / total
    }))
    .sort((a, b) => b.probability - a.probability);
}

function categoricalProbability(
  value: string,
  counts: Record<string, number>,
  classCount: number,
  categoryCount: number
): number {
  return ((counts[value] ?? 0) + 1) / (classCount + categoryCount);
}

export function trainNaiveBayes(rows: Athlete[]): NaiveBayesModel {
  const classes = Array.from(new Set(rows.map((row) => row.cabang_olahraga))).sort();
  const genders = Array.from(new Set(rows.map((row) => row.jenis_kelamin))).sort();
  const classStats: Record<string, ClassStat> = {};

  classes.forEach((className) => {
    const classRows = rows.filter((row) => row.cabang_olahraga === className);
    const numeric = {} as Record<NumericFeature, NumericStat>;

    NUMERIC_FEATURES.forEach((feature) => {
      const values = classRows.map((row) => row[feature]);
      const mean = average(values);
      numeric[feature] = {
        mean,
        std: standardDeviation(values, mean)
      };
    });

    const genderCounts = classRows.reduce<Record<string, number>>((acc, row) => {
      acc[row.jenis_kelamin] = (acc[row.jenis_kelamin] ?? 0) + 1;
      return acc;
    }, {});

    classStats[className] = {
      count: classRows.length,
      prior: classRows.length / rows.length,
      numeric,
      genderCounts
    };
  });

  return {
    classes,
    totalRows: rows.length,
    classStats,
    genders,
    predict(input: AthleteInput): PredictionResult {
      const logScores = classes.map((className) => {
        const stats = classStats[className];
        let logScore = Math.log(stats.prior);

        NUMERIC_FEATURES.forEach((feature) => {
          const probability = gaussianPdf(
            input[feature],
            stats.numeric[feature].mean,
            stats.numeric[feature].std
          );
          logScore += Math.log(Math.max(probability, 1e-300));
        });

        logScore += Math.log(
          categoricalProbability(
            input.jenis_kelamin,
            stats.genderCounts,
            stats.count,
            Math.max(genders.length, 1)
          )
        );

        return { label: className, logScore };
      });

      const scores = normalizeLogScores(logScores);

      return {
        predictedClass: scores[0]?.cabang_olahraga ?? "-",
        confidence: scores[0]?.probability ?? 0,
        scores
      };
    }
  };
}

export function seededShuffle<T>(items: T[], seed = 42): T[] {
  const result = [...items];
  let state = seed;

  function random() {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  }

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

export function splitTrainTest(rows: Athlete[], trainingRatio = 0.8) {
  const shuffled = seededShuffle(rows);
  const splitIndex = Math.round(shuffled.length * trainingRatio);
  return {
    trainingRows: shuffled.slice(0, splitIndex),
    testingRows: shuffled.slice(splitIndex)
  };
}

export function evaluateModel(
  trainingRows: Athlete[],
  testingRows: Athlete[]
): EvaluationResult {
  const model = trainNaiveBayes(trainingRows);
  let correct = 0;
  const confusionMatrix: Record<string, Record<string, number>> = {};

  const predictions = testingRows.map((row) => {
    const predicted = model.predict(row).predictedClass;
    const isCorrect = predicted === row.cabang_olahraga;
    if (isCorrect) correct += 1;

    if (!confusionMatrix[row.cabang_olahraga]) {
      confusionMatrix[row.cabang_olahraga] = {};
    }
    confusionMatrix[row.cabang_olahraga][predicted] =
      (confusionMatrix[row.cabang_olahraga][predicted] ?? 0) + 1;

    return {
      actual: row.cabang_olahraga,
      predicted,
      correct: isCorrect
    };
  });

  return {
    accuracy: testingRows.length === 0 ? 0 : correct / testingRows.length,
    correct,
    total: testingRows.length,
    trainingCount: trainingRows.length,
    testingCount: testingRows.length,
    predictions,
    confusionMatrix
  };
}


export type FeatureImportanceResult = {
  feature: "tinggi_badan" | "berat_badan" | "usia" | "jenis_kelamin";
  label: string;
  baselineAccuracy: number;
  shuffledAccuracy: number;
  importanceDrop: number;
};

function accuracyWithRows(model: NaiveBayesModel, rows: Athlete[]) {
  if (rows.length === 0) return 0;
  const correct = rows.reduce((sum, row) => {
    return sum + (model.predict(row).predictedClass === row.cabang_olahraga ? 1 : 0);
  }, 0);
  return correct / rows.length;
}

export function evaluateFeatureImportance(
  trainingRows: Athlete[],
  testingRows: Athlete[]
): FeatureImportanceResult[] {
  if (trainingRows.length === 0 || testingRows.length === 0) return [];

  const model = trainNaiveBayes(trainingRows);
  const baselineAccuracy = accuracyWithRows(model, testingRows);
  const features: FeatureImportanceResult["feature"][] = [
    "tinggi_badan",
    "berat_badan",
    "usia",
    "jenis_kelamin"
  ];

  const labels: Record<FeatureImportanceResult["feature"], string> = {
    tinggi_badan: "Tinggi badan",
    berat_badan: "Berat badan",
    usia: "Usia",
    jenis_kelamin: "Jenis kelamin"
  };

  return features
    .map((feature, index) => {
      const shuffledValues = seededShuffle(
        testingRows.map((row) => row[feature]),
        731 + index * 97
      );

      const shuffledRows = testingRows.map((row, rowIndex) => ({
        ...row,
        [feature]: shuffledValues[rowIndex]
      }));

      const shuffledAccuracy = accuracyWithRows(model, shuffledRows);
      return {
        feature,
        label: labels[feature],
        baselineAccuracy,
        shuffledAccuracy,
        importanceDrop: Math.max(0, baselineAccuracy - shuffledAccuracy)
      };
    })
    .sort((a, b) => b.importanceDrop - a.importanceDrop);
}

export function countBy<T extends string>(items: T[]) {
  return items.reduce<Record<T, number>>((acc, item) => {
    acc[item] = (acc[item] ?? 0) + 1;
    return acc;
  }, {} as Record<T, number>);
}

export function topCounts(rows: Athlete[], key: keyof Athlete, limit?: number) {
  const counts = rows.reduce<Record<string, number>>((acc, row) => {
    const label = String(row[key]);
    acc[label] = (acc[label] ?? 0) + 1;
    return acc;
  }, {});

  const sorted = Object.entries(counts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return typeof limit === "number" ? sorted.slice(0, limit) : sorted;
}

export function averageByClass(rows: Athlete[]) {
  const classes = Array.from(new Set(rows.map((row) => row.cabang_olahraga))).sort();
  return classes.map((className) => {
    const classRows = rows.filter((row) => row.cabang_olahraga === className);
    return {
      className,
      tinggi: average(classRows.map((row) => row.tinggi_badan)),
      berat: average(classRows.map((row) => row.berat_badan)),
      usia: average(classRows.map((row) => row.usia))
    };
  });
}
