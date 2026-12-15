"""
04_visualize_charts.py
SKSU BSCS Early-Warning System — Publication-grade Matplotlib & Seaborn Visualizations.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict, Any
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns

sns.set_theme(style="whitegrid", context="notebook")
RISK_PALETTE = {
    "High Risk": "#DC2626",
    "Moderate Risk": "#D97706",
    "Low Risk": "#16A34A",
}


def generate_all_charts(df: pd.DataFrame, model_results: Dict[str, Any], out_dir: str | Path) -> None:
    out_path = Path(out_dir)
    out_path.mkdir(parents=True, exist_ok=True)

    # 1. Academic Risk Level Distribution
    fig, ax = plt.subplots(figsize=(7, 4.5))
    order = ["Low Risk", "Moderate Risk", "High Risk"]
    counts = df["RiskLevel"].value_counts().reindex(order, fill_value=0)
    bars = ax.bar(counts.index, counts.values, color=[RISK_PALETTE[k] for k in order])
    for bar, val in zip(bars, counts.values):
        ax.text(bar.get_x() + bar.get_width() / 2, val + 0.8, f"{val} ({val / len(df) * 100:.1f}%)",
                ha="center", va="bottom", fontsize=10, fontweight="bold")
    ax.set_title("SKSU BSCS Academic Risk Distribution", fontsize=13, fontweight="bold")
    ax.set_ylabel("Number of Students")
    ax.set_ylim(0, max(counts.values) * 1.18)
    fig.tight_layout()
    fig.savefig(out_path / "risk_distribution.png", dpi=200)
    plt.close(fig)

    # 2. GPA Histogram by Risk Level
    fig, ax = plt.subplots(figsize=(7.5, 4.5))
    sns.histplot(data=df, x="GPA", hue="RiskLevel", palette=RISK_PALETTE, bins=16, multiple="stack", ax=ax)
    ax.axvline(2.00, color="#D97706", linestyle="--", linewidth=1.4, label="Moderate Threshold (2.00)")
    ax.axvline(2.50, color="#DC2626", linestyle="--", linewidth=1.4, label="High Risk Threshold (2.50)")
    ax.set_title("Semester GPA Distribution by Risk Tier", fontsize=13, fontweight="bold")
    ax.legend()
    fig.tight_layout()
    fig.savefig(out_path / "gpa_histogram.png", dpi=200)
    plt.close(fig)

    # 3. Random Forest Feature Importance (Top 12)
    imp_df = model_results["feature_importance"].head(12).iloc[::-1]
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.barh(imp_df["Feature"], imp_df["Importance"], color="#166534")
    ax.set_title("Random Forest Feature Importance (Top 12 Predictors)", fontsize=13, fontweight="bold")
    ax.set_xlabel("Gini Importance")
    fig.tight_layout()
    fig.savefig(out_path / "feature_importance.png", dpi=200)
    plt.close(fig)

    # 4. Confusion Matrices (Random Forest vs Decision Tree)
    fig, axes = plt.subplots(1, 2, figsize=(10, 4.2))
    for ax, m in zip(axes, model_results["metrics"][:2]):
        cm = np.array(m["confusion_matrix"])
        sns.heatmap(
            cm, annot=True, fmt="d", cmap="Greens", cbar=False, ax=ax,
            xticklabels=["Not High", "High Risk"], yticklabels=["Not High", "High Risk"],
        )
        ax.set_title(f"{m['model']} (AUC={m['roc_auc']:.3f})")
        ax.set_xlabel("Predicted")
        ax.set_ylabel("Actual")
    fig.tight_layout()
    fig.savefig(out_path / "confusion_matrices.png", dpi=200)
    plt.close(fig)
