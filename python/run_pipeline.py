"""
run_pipeline.py
End-to-End VS Code Runner for the SKSU BSCS Early-Warning System.
Researchers: Daniel G. Perez & Gabriel Rolly G. Pillos
Adviser: Cyrus B. Rael, MIT
"""

from __future__ import annotations

import argparse
import importlib.util
from pathlib import Path
import pandas as pd


def _load_module(filename: str, name: str):
    path = Path(__file__).resolve().parent / filename
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    assert spec and spec.loader
    spec.loader.exec_module(module)
    return module


def main() -> None:
    parser = argparse.ArgumentParser(description="SKSU BSCS Early-Warning Python 3 Pipeline")
    default_csv = Path(__file__).resolve().parent.parent / "public" / "assets" / "aistudio" / "2023_FirstSemester_ComputerScience_cf1f8fab.csv"
    parser.add_argument("--input", type=str, default=str(default_csv), help="Path to CSV or Excel (.xlsx) dataset")
    parser.add_argument("--high-gpa", type=float, default=2.50, help="High-risk GPA/CGPA threshold")
    parser.add_argument("--mod-gpa", type=float, default=2.00, help="Moderate-risk GPA/CGPA threshold")
    args = parser.parse_args()

    mod_clean = _load_module("01_clean_deidentify.py", "clean_deidentify")
    mod_stats = _load_module("02_statistical_analysis.py", "statistical_analysis")
    mod_train = _load_module("03_train_models.py", "train_models")
    mod_viz = _load_module("04_visualize_charts.py", "visualize_charts")

    out_dir = Path(__file__).resolve().parent / "output"
    out_dir.mkdir(parents=True, exist_ok=True)

    print("1. Loading, de-identifying (RA 10173), and imputing dataset...")
    df, missing_report = mod_clean.load_and_deidentify(args.input)
    df = mod_clean.assign_academic_risk(df, args.high_gpa, args.mod_gpa)
    df = mod_clean.match_retention_programs(df)

    print("\nRisk Tier Summary:")
    print(df["RiskLevel"].value_counts())

    print("\n2. Running SciPy & statsmodels statistical analysis...")
    stat_res = mod_stats.run_statistical_suite(df)
    print(stat_res["mann_whitney"].to_string(index=False))

    print("\n3. Training scikit-learn Random Forest & Decision Tree classifiers...")
    ml_res = mod_train.train_and_evaluate(df)
    if ml_res["pilot_mode"]:
        print("[PILOT MODE] Label derived from GPA/CGPA/PctPass; pipeline demonstration only.")
    print(pd.DataFrame(ml_res["metrics"])[["model", "accuracy", "precision", "recall", "f1", "roc_auc"]].to_string(index=False))

    print("\n4. Saving Excel workbook and Matplotlib/Seaborn charts to python/output/...")
    with pd.ExcelWriter(out_dir / "sksu_bscs_thesis_results.xlsx", engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Deidentified_Risk_Matches", index=False)
        missing_report.to_excel(writer, sheet_name="Missing_Audit", index=False)
        stat_res["mann_whitney"].to_excel(writer, sheet_name="MannWhitney_Tests", index=False)
        stat_res["spearman_correlations"].to_excel(writer, sheet_name="Spearman_Correlations", index=False)
        stat_res["logistic_regression"].to_excel(writer, sheet_name="Statsmodels_Logit", index=False)
        ml_res["feature_importance"].to_excel(writer, sheet_name="RF_Feature_Importance", index=False)

    mod_viz.generate_all_charts(df, ml_res, out_dir)
    print("Done. Output saved to:", out_dir)


if __name__ == "__main__":
    main()
