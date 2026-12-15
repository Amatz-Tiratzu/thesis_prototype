declare module 'ml-random-forest' {
  export interface RandomForestOptions {
    maxFeatures?: number;
    replacement?: boolean;
    nEstimators?: number;
    seed?: number;
    useSampleBagging?: boolean;
    noOOB?: boolean;
    maxSamples?: number | null;
    treeOptions?: Record<string, unknown>;
  }

  export class RandomForestClassifier {
    constructor(options?: RandomForestOptions);
    train(trainingSet: number[][], trainingLabels: number[]): void;
    predict(toPredict: number[][]): number[];
    predictionValues(toPredict: number[][]): {
      rows: number;
      columns: number;
      getRow(index: number): number[];
    };
  }
}

declare module 'ml-cart' {
  export interface DecisionTreeOptions {
    gainFunction?: 'gini';
    splitFunction?: 'mean';
    minNumSamples?: number;
    maxDepth?: number;
    gainThreshold?: number;
  }

  export class DecisionTreeClassifier {
    constructor(options?: DecisionTreeOptions);
    root: {
      classify(row: number[]): {
        getRow(index: number): number[];
        maxRowIndex(rowIndex: number): [number, number];
        to2DArray(): number[][];
      };
    };
    train(trainingSet: number[][], trainingLabels: number[]): void;
    predict(toPredict: number[][]): number[];
  }
}
