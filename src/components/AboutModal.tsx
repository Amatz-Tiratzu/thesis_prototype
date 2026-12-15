import React from 'react';
import { GraduationCap, X } from 'lucide-react';

interface AboutModalProps {
  open: boolean;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-800 text-amber-300">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                SKSU BSCS Early-Warning System
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sultan Kudarat State University · Bachelor of Science in Computer Science
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close About dialog"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-slate-700 dark:text-slate-300">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Thesis Title
            </p>
            <p className="mt-1 font-semibold text-slate-900 dark:text-slate-100">
              Predictive Academic Risk Modeling and Retention Program Matching for Bachelor of Science in Computer Science Students at Sultan Kudarat State University
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Researchers</p>
              <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">Daniel G. Perez</p>
              <p className="font-medium text-slate-900 dark:text-slate-100">Gabriel Rolly G. Pillos</p>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">Thesis Adviser</p>
              <p className="mt-1 font-medium text-slate-900 dark:text-slate-100">Cyrus B. Rael, MIT</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">College of Computer Studies, SKSU</p>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Research Methodology &amp; Python 3 Stack (VS Code)
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
              <li>Python 3 as primary programming language for data processing and modeling</li>
              <li>pandas and NumPy for data cleaning, median imputation, missing flags, and numerical computation</li>
              <li>SciPy and statsmodels for Mann-Whitney U tests, Spearman correlations, Chi-square tests, and logistic regression</li>
              <li>scikit-learn (Pedregosa et al., 2011) for Random Forest and Decision Tree classifiers, stratified cross-validation, hyperparameter tuning, and ROC-AUC evaluation</li>
              <li>Matplotlib and Seaborn for data visualization and feature importance charts; Microsoft Excel for initial inspection, tabulation, and storage of de-identified records</li>
            </ul>
          </div>

          <div className="rounded-lg border border-amber-300/70 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="font-semibold">Retraining Note on Full Registrar Dataset</p>
            <p className="mt-1">
              This interactive prototype operates on the de-identified 71-student BSCS sample dataset in Pilot Mode. The production predictive models will be retrained on the full multi-cohort SKSU Registrar dataset containing verified StudentStatus outcomes (Retained, Graduated, Withdrawn, Dropped Out) using first-year admission predictors only to prevent data leakage.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
