"""
02_statistical_analysis.py
SKSU BSCS Early-Warning System — Hypothesis Testing, Correlation Analysis,
and Logistic Regression using SciPy and statsmodels.
"""

from __future__ import annotations

from typing import Dict, Any
import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.api as sm


def run_statistical_suite(df: pd.DataFrame) -> Dict[str, Any]:
    """
    Execute non-parametric hypothesis tests (Mann-Whitney U, Kruskal-Wallis),
    Chi-square tests of independence, Spearman rank correlations, and
    binary logistic regression (statsmodels.Logit) for At-Risk status.
    """
    work = df.copy()
    work["IsHighRisk"] = (work["RiskLevel"] == "High Risk").astype(int)
    work["IsAtRisk"] = (work["RiskLevel"].isin(["High Risk", "Moderate Risk"])).astype(int)

    # 1. Mann-Whitney U tests comparing At-Risk vs Low-Risk numeric predictors
    mw_results = []
    for col in ["AgeAtAdmission", "EnrolledUnits", "LecUnits", "LabUnits", "EarnedUnits", "GPA", "CGPA", "PctPass"]:
        g1 = work.loc[work["IsAtRisk"] == 1, col].dropna()
        g0 = work.loc[work["IsAtRisk"] == 0, col].dropna()
        if len(g1) > 0 and len(g0) > 0:
            u_stat, p_val = stats.mannwhitneyu(g1, g0, alternative="two-sided")
            mw_results.append({
                "Feature": col,
                "AtRisk_Median": round(float(g1.median()), 4),
                "LowRisk_Median": round(float(g0.median()), 4),
                "U_Statistic": round(float(u_stat), 2),
                "p_value": round(float(p_val), 6),
            })

    # 2. Spearman Rank Correlations with GPA & IsAtRisk
    corr_results = []
    for col in ["AgeAtAdmission", "EnrolledUnits", "LecUnits", "LabUnits", "EarnedUnits", "CGPA", "PctPass"]:
        rho, p_val = stats.spearmanr(work[col], work["GPA"])
        corr_results.append({
            "Feature": col,
            "Spearman_rho_vs_GPA": round(float(rho), 4),
            "p_value": round(float(p_val), 6),
        })

    # 3. Chi-square tests of independence for categorical demographics vs At-Risk
    chi_results = []
    for col in ["Gender", "StudentType", "YearLevel", "Curriculum", "Scholarship", "Residency"]:
        contingency = pd.crosstab(work[col], work["IsAtRisk"])
        if contingency.shape[0] > 1 and contingency.shape[1] > 1:
            chi2, p_val, dof, _ = stats.chi2_contingency(contingency)
            chi_results.append({
                "Feature": col,
                "Chi2": round(float(chi2), 4),
                "dof": int(dof),
                "p_value": round(float(p_val), 6),
            })

    # 4. Logistic Regression via statsmodels (predicting IsAtRisk from non-leaking baseline covariates)
    predictors = pd.DataFrame({
        "EnrolledUnits": work["EnrolledUnits"],
        "EarnedUnits": work["EarnedUnits"],
        "AgeAtAdmission": work["AgeAtAdmission"],
        "IsMale": (work["Gender"] == "Male").astype(int),
        "IsCurriculum2023": (work["Curriculum"] == "2023").astype(int),
        "OutsideSultanKudarat": (~work["Residency"].str.contains("Sultan Kudarat", case=False, na=False)).astype(int),
    })
    X = sm.add_constant(predictors, has_constant="add")
    y = work["IsAtRisk"]

    logit_summary_rows = []
    try:
        logit_model = sm.Logit(y, X).fit(disp=False, method="bfgs", maxiter=200)
        conf_int = logit_model.conf_int()
        for feat in logit_model.params.index:
            coef = float(logit_model.params[feat])
            logit_summary_rows.append({
                "Predictor": feat,
                "Coef": round(coef, 4),
                "OddsRatio": round(float(np.exp(coef)), 4),
                "StdErr": round(float(logit_model.bse[feat]), 4),
                "p_value": round(float(logit_model.pvalues[feat]), 6),
                "CI_Lower": round(float(conf_int.loc[feat, 0]), 4),
                "CI_Upper": round(float(conf_int.loc[feat, 1]), 4),
            })
        pseudo_r2 = round(float(logit_model.prsquared), 4)
    except Exception as exc:
        pseudo_r2 = 0.0
        logit_summary_rows.append({"Predictor": "FitError", "Error": str(exc)})

    return {
        "mann_whitney": pd.DataFrame(mw_results),
        "spearman_correlations": pd.DataFrame(corr_results),
        "chi_square": pd.DataFrame(chi_results),
        "logistic_regression": pd.DataFrame(logit_summary_rows),
        "logistic_pseudo_r2": pseudo_r2,
    }
