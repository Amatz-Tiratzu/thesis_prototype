"""
03_train_models.py
SKSU BSCS Early-Warning System — Random Forest & Decision Tree Classifiers
using scikit-learn (Pedregosa et al., 2011) with stratified 70/30 split,
class weighting, cross-validation, hyperparameter tuning, and evaluation metrics.
"""

from __future__ import annotations

from typing import Dict, Any, Tuple
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
    roc_curve,
)
from sklearn.model_selection import GridSearchCV, StratifiedKFold, StratifiedShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.tree import DecisionTreeClassifier

RANDOM_STATE = 42

FIRST_YEAR_CATEGORICAL = ["Gender", "StudentType", "Curriculum", "Scholarship", "Residency"]
FIRST_YEAR_NUMERIC = ["AgeAtAdmission", "AgeAtAdmission_missing", "EnrolledUnits", "LecUnits", "LabUnits"]

PILOT_CATEGORICAL = ["Gender", "StudentType", "YearLevel", "Curriculum", "Scholarship", "Residency"]
PILOT_NUMERIC = [
    "AgeAtAdmission", "AgeAtAdmission_missing", "EnrolledUnits",
    "LecUnits", "LabUnits", "EarnedUnits", "GPA", "CGPA", "PctPass",
]


def prepare_target_and_features(df: pd.DataFrame) -> Tuple[pd.DataFrame, pd.Series, list[str], list[str], bool]:
    """
    If StudentStatus exists, predict Dropout (Withdrawn / Dropped Out = 1) vs Persisted (0)
    using first-year/admission predictors ONLY (strict leakage prevention).
    Otherwise run Pilot Mode targeting High Risk (1) vs Non-High Risk (0).
    """
    has_status = "StudentStatus" in df.columns and df["StudentStatus"].notna().any()
    if has_status:
        valid = df[df["StudentStatus"].isin(["Retained", "Graduated", "Withdrawn", "Dropped Out"])].copy()
        y = valid["StudentStatus"].isin(["Withdrawn", "Dropped Out"]).astype(int)
        cat_cols, num_cols = FIRST_YEAR_CATEGORICAL, FIRST_YEAR_NUMERIC
        return valid[cat_cols + num_cols], y, cat_cols, num_cols, False

    y = (df["RiskLevel"] == "High Risk").astype(int)
    cat_cols, num_cols = PILOT_CATEGORICAL, PILOT_NUMERIC
    return df[cat_cols + num_cols], y, cat_cols, num_cols, True


def evaluate_classifier(name: str, y_true: np.ndarray, y_pred: np.ndarray, y_prob: np.ndarray) -> Dict[str, Any]:
    fpr, tpr, _ = roc_curve(y_true, y_prob)
    return {
        "model": name,
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision": round(float(precision_score(y_true, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_true, y_pred, zero_division=0)), 4),
        "f1": round(float(f1_score(y_true, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_true, y_prob)) if len(np.unique(y_true)) > 1 else 0.5, 4),
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=[0, 1]).tolist(),
        "roc_curve": {"fpr": fpr.tolist(), "tpr": tpr.tolist()},
    }


def train_and_evaluate(df: pd.DataFrame, tune_hyperparameters: bool = True) -> Dict[str, Any]:
    X, y, cat_cols, num_cols, is_pilot = prepare_target_and_features(df)

    splitter = StratifiedShuffleSplit(n_splits=1, test_size=0.30, random_state=RANDOM_STATE)
    train_idx, test_idx = next(splitter.split(X, y))
    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y.iloc[train_idx].to_numpy(), y.iloc[test_idx].to_numpy()

    preprocessor = ColumnTransformer(
        transformers=[
            ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
            ("num", "passthrough", num_cols),
        ]
    )

    # 1. Majority-Class Baseline
    dummy = DummyClassifier(strategy="most_frequent")
    dummy.fit(X_train, y_train)
    dummy_pred = dummy.predict(X_test)
    dummy_prob = dummy.predict_proba(X_test)[:, 1] if dummy.predict_proba(X_test).shape[1] > 1 else np.zeros(len(y_test))
    baseline_metrics = evaluate_classifier("Majority Baseline", y_test, dummy_pred, dummy_prob)

    # 2. Decision Tree Classifier (class_weight="balanced", fixed seed)
    dt_pipe = Pipeline([
        ("prep", preprocessor),
        ("clf", DecisionTreeClassifier(class_weight="balanced", max_depth=5, random_state=RANDOM_STATE)),
    ])
    dt_pipe.fit(X_train, y_train)
    dt_pred = dt_pipe.predict(X_test)
    dt_prob = dt_pipe.predict_proba(X_test)[:, 1]
    dt_metrics = evaluate_classifier("Decision Tree", y_test, dt_pred, dt_prob)

    # 3. Random Forest Classifier (class_weight="balanced", fixed seed + optional GridSearchCV)
    rf_pipe = Pipeline([
        ("prep", preprocessor),
        ("clf", RandomForestClassifier(
            n_estimators=200,
            max_depth=6,
            class_weight="balanced",
            random_state=RANDOM_STATE,
        )),
    ])

    if tune_hyperparameters and int(y_train.sum()) >= 3:
        n_splits = min(3, int(y_train.sum()))
        cv = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=RANDOM_STATE)
        grid = GridSearchCV(
            rf_pipe,
            param_grid={
                "clf__n_estimators": [100, 200],
                "clf__max_depth": [4, 6, None],
                "clf__min_samples_leaf": [1, 2],
            },
            cv=cv,
            scoring="f1",
            n_jobs=1,
        )
        grid.fit(X_train, y_train)
        best_rf = grid.best_estimator_
        best_params = grid.best_params_
    else:
        rf_pipe.fit(X_train, y_train)
        best_rf = rf_pipe
        best_params = {"clf__n_estimators": 200, "clf__max_depth": 6}

    rf_pred = best_rf.predict(X_test)
    rf_prob = best_rf.predict_proba(X_test)[:, 1]
    rf_metrics = evaluate_classifier("Random Forest", y_test, rf_pred, rf_prob)

    # Feature importance from best Random Forest
    feature_names = best_rf.named_steps["prep"].get_feature_names_out()
    importances = best_rf.named_steps["clf"].feature_importances_
    importance_df = (
        pd.DataFrame({"Feature": feature_names, "Importance": importances})
        .sort_values("Importance", ascending=False)
        .reset_index(drop=True)
    )

    return {
        "pilot_mode": is_pilot,
        "train_size": len(X_train),
        "test_size": len(X_test),
        "positive_test_count": int(y_test.sum()),
        "best_params": best_params,
        "metrics": [rf_metrics, dt_metrics, baseline_metrics],
        "feature_importance": importance_df,
    }
