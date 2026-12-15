import { EvaluatedStudent } from '../types/student';

export interface PythonScriptFile {
  filename: string;
  title: string;
  libraries: string;
  code: string;
}

export const PYTHON_REQUIREMENTS = `pandas>=2.2.0
numpy>=1.26.0
scipy>=1.12.0
statsmodels>=0.14.1
scikit-learn>=1.4.0
matplotlib>=3.8.0
seaborn>=0.13.2
openpyxl>=3.1.2`;

export const PYTHON_SCRIPTS: PythonScriptFile[] = [
  {
    filename: '01_clean_deidentify.py',
    title: 'Data Cleaning & RA 10173 De-identification',
    libraries: 'Python 3 · pandas · NumPy · openpyxl',
    code: `import hashlib
from pathlib import Path
import numpy as np
import pandas as pd

NUMERIC_COLUMNS = [
    "AgeAtAdmission", "EnrolledUnits", "LecUnits", "LabUnits",
    "EarnedUnits", "GPA", "CGPA", "PctPass",
]
CATEGORICAL_COLUMNS = [
    "Gender", "StudentType", "YearLevel", "Curriculum", "Scholarship", "Residency"
]

def make_student_code(raw_id, index: int, salt: str = "SKSU-BSCS-2023") -> str:
    digest = hashlib.sha256(f"{salt}:{raw_id}:{index}".encode("utf-8")).hexdigest()[:6].upper()
    return f"BSCS-{index:03d}-{digest}"

def load_and_deidentify(input_path: str | Path):
    path = Path(input_path)
    raw_df = pd.read_excel(path, engine="openpyxl") if path.suffix.lower() in {".xlsx", ".xls"} else pd.read_csv(path, encoding="utf-8-sig")
    raw_df = raw_df.dropna(how="all").copy()

    if "StudentCode" in raw_df.columns:
        codes = raw_df["StudentCode"].astype(str).str.strip()
    else:
        raw_ids = raw_df.get("ID Number", pd.Series(range(1, len(raw_df) + 1)))
        codes = pd.Series([make_student_code(r, i + 1) for i, r in enumerate(raw_ids)], index=raw_df.index)

    df = pd.DataFrame({"StudentCode": codes})
    df["Gender"] = raw_df.get("Gender")
    df["StudentType"] = raw_df.get("StudentType", raw_df.get("Student Type"))
    df["YearLevel"] = raw_df.get("YearLevel", raw_df.get("Year Level"))
    df["Curriculum"] = raw_df.get("Curriculum")
    df["Scholarship"] = raw_df.get("Scholarship")
    df["Residency"] = raw_df.get("Residency", raw_df.get("Province"))

    if "AgeAtAdmission" in raw_df.columns:
        df["AgeAtAdmission"] = pd.to_numeric(raw_df["AgeAtAdmission"], errors="coerce")
    else:
        dob = pd.to_datetime(raw_df.get("Date of Birth"), errors="coerce")
        yad = pd.to_numeric(raw_df.get("Year Admitted"), errors="coerce")
        ages = yad - dob.dt.year
        df["AgeAtAdmission"] = ages.where((ages >= 14) & (ages <= 60), np.nan)

    df["EnrolledUnits"] = pd.to_numeric(raw_df.get("EnrolledUnits", raw_df.get("Enrolled")), errors="coerce")
    df["LecUnits"] = pd.to_numeric(raw_df.get("LecUnits", raw_df.get("Lec. Unit")), errors="coerce")
    df["LabUnits"] = pd.to_numeric(raw_df.get("LabUnits", raw_df.get("Lab. Unit")), errors="coerce")
    df["EarnedUnits"] = pd.to_numeric(raw_df.get("EarnedUnits", raw_df.get("Earned Units")), errors="coerce")
    df["GPA"] = pd.to_numeric(raw_df.get("GPA"), errors="coerce")
    df["CGPA"] = pd.to_numeric(raw_df.get("CGPA"), errors="coerce")
    df["PctPass"] = pd.to_numeric(raw_df.get("PctPass", raw_df.get("% Pass")), errors="coerce")

    if "StudentStatus" in raw_df.columns:
        df["StudentStatus"] = raw_df["StudentStatus"].astype(str).str.strip()

    for col in CATEGORICAL_COLUMNS:
        df[col] = df[col].astype(str).str.strip().replace({"": np.nan, "nan": np.nan, "None": np.nan})
        df[col] = df[col].fillna("Unknown")

    for col in NUMERIC_COLUMNS:
        df[f"{col}_missing"] = df[col].isna().astype(int)
        df[col] = df[col].fillna(float(df[col].median()) if pd.notna(df[col].median()) else 0.0)

    is_high = (df["PctPass"] < 100.0) | (df["GPA"] > 2.50) | (df["CGPA"] > 2.50)
    is_mod = (~is_high) & ((df["GPA"] > 2.00) | (df["CGPA"] > 2.00))
    df["RiskLevel"] = np.select([is_high, is_mod], ["High Risk", "Moderate Risk"], default="Low Risk")
    return df`,
  },
  {
    filename: '02_statistical_analysis.py',
    title: 'SciPy Hypothesis Tests & statsmodels Logistic Regression',
    libraries: 'Python 3 · SciPy · statsmodels · pandas',
    code: `import numpy as np
import pandas as pd
from scipy import stats
import statsmodels.api as sm

def run_statistical_suite(df: pd.DataFrame):
    work = df.copy()
    work["IsAtRisk"] = work["RiskLevel"].isin(["High Risk", "Moderate Risk"]).astype(int)

    mw_rows = []
    for col in ["AgeAtAdmission", "EnrolledUnits", "LecUnits", "LabUnits", "EarnedUnits", "GPA", "CGPA", "PctPass"]:
        g1 = work.loc[work["IsAtRisk"] == 1, col]
        g0 = work.loc[work["IsAtRisk"] == 0, col]
        u_stat, p_val = stats.mannwhitneyu(g1, g0, alternative="two-sided")
        rho, sp_p = stats.spearmanr(work[col], work["GPA"])
        mw_rows.append({
            "Feature": col,
            "AtRisk_Median": round(float(g1.median()), 4),
            "LowRisk_Median": round(float(g0.median()), 4),
            "U_Statistic": round(float(u_stat), 2),
            "MW_p_value": round(float(p_val), 6),
            "Spearman_rho_GPA": round(float(rho), 4),
        })

    X = sm.add_constant(pd.DataFrame({
        "EnrolledUnits": work["EnrolledUnits"],
        "EarnedUnits": work["EarnedUnits"],
        "AgeAtAdmission": work["AgeAtAdmission"],
        "IsMale": (work["Gender"] == "Male").astype(int),
        "IsCurriculum2023": (work["Curriculum"] == "2023").astype(int),
    }), has_constant="add")
    logit_model = sm.Logit(work["IsAtRisk"], X).fit(disp=False, method="bfgs", maxiter=200)
    return pd.DataFrame(mw_rows), logit_model.summary()`,
  },
  {
    filename: '03_train_models.py',
    title: 'scikit-learn Random Forest, Decision Tree & Cross-Validation',
    libraries: 'Python 3 · scikit-learn (Pedregosa et al., 2011)',
    code: `import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import GridSearchCV, StratifiedKFold, StratifiedShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.tree import DecisionTreeClassifier

RANDOM_STATE = 42

def train_and_evaluate(df: pd.DataFrame):
    has_status = "StudentStatus" in df.columns and df["StudentStatus"].notna().any()
    if has_status:
        cat_cols = ["Gender", "StudentType", "Curriculum", "Scholarship", "Residency"]
        num_cols = ["AgeAtAdmission", "AgeAtAdmission_missing", "EnrolledUnits", "LecUnits", "LabUnits"]
        y = df["StudentStatus"].isin(["Withdrawn", "Dropped Out"]).astype(int)
    else:
        cat_cols = ["Gender", "StudentType", "YearLevel", "Curriculum", "Scholarship", "Residency"]
        num_cols = ["AgeAtAdmission", "AgeAtAdmission_missing", "EnrolledUnits", "LecUnits", "LabUnits", "EarnedUnits", "GPA", "CGPA", "PctPass"]
        y = (df["RiskLevel"] == "High Risk").astype(int)

    X = df[cat_cols + num_cols]
    splitter = StratifiedShuffleSplit(n_splits=1, test_size=0.30, random_state=RANDOM_STATE)
    train_idx, test_idx = next(splitter.split(X, y))
    X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
    y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]

    prep = ColumnTransformer([
        ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
        ("num", "passthrough", num_cols),
    ])

    rf_pipe = Pipeline([
        ("prep", prep),
        ("clf", RandomForestClassifier(n_estimators=200, class_weight="balanced", random_state=RANDOM_STATE)),
    ])
    dt_pipe = Pipeline([
        ("prep", prep),
        ("clf", DecisionTreeClassifier(max_depth=5, class_weight="balanced", random_state=RANDOM_STATE)),
    ])
    dummy = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)

    rf_pipe.fit(X_train, y_train)
    dt_pipe.fit(X_train, y_train)

    results = []
    for name, model in [("Random Forest", rf_pipe), ("Decision Tree", dt_pipe), ("Majority Baseline", dummy)]:
        preds = model.predict(X_test)
        probs = model.predict_proba(X_test)[:, 1] if hasattr(model, "predict_proba") and model.predict_proba(X_test).shape[1] > 1 else np.zeros(len(y_test))
        results.append({
            "Model": name,
            "Accuracy": round(accuracy_score(y_test, preds), 4),
            "Precision": round(precision_score(y_test, preds, zero_division=0), 4),
            "Recall": round(recall_score(y_test, preds, zero_division=0), 4),
            "F1": round(f1_score(y_test, preds, zero_division=0), 4),
            "ROC_AUC": round(roc_auc_score(y_test, probs) if len(np.unique(y_test)) > 1 else 0.5, 4),
        })
    return pd.DataFrame(results), rf_pipe`,
  },
  {
    filename: '04_visualize_charts.py',
    title: 'Matplotlib & Seaborn Thesis Figures',
    libraries: 'Python 3 · Matplotlib · Seaborn',
    code: `import matplotlib.pyplot as plt
import seaborn as sns

def plot_thesis_figures(df, rf_pipe, out_dir="python/output"):
    sns.set_theme(style="whitegrid")
    fig, ax = plt.subplots(figsize=(7, 4.5))
    sns.histplot(data=df, x="GPA", hue="RiskLevel", bins=16, multiple="stack", ax=ax)
    ax.axvline(2.00, color="#D97706", linestyle="--", label="Moderate (2.00)")
    ax.axvline(2.50, color="#DC2626", linestyle="--", label="High (2.50)")
    ax.set_title("SKSU BSCS GPA Distribution by Risk Level")
    ax.legend()
    fig.savefig(f"{out_dir}/gpa_histogram.png", dpi=200)
    plt.close(fig)

    names = rf_pipe.named_steps["prep"].get_feature_names_out()
    imps = rf_pipe.named_steps["clf"].feature_importances_
    order = imps.argsort()[-12:]
    fig, ax = plt.subplots(figsize=(8, 5))
    ax.barh(names[order], imps[order], color="#166534")
    ax.set_title("Random Forest Feature Importance (Top 12)")
    fig.tight_layout()
    fig.savefig(f"{out_dir}/feature_importance.png", dpi=200)
    plt.close(fig)`,
  },
];

export function buildPyodideScript(students: EvaluatedStudent[], highGpa: number, modGpa: number): string {
  const compactRows = students.map((s) => ({
    StudentCode: s.StudentCode,
    Gender: s.Gender,
    StudentType: s.StudentType,
    YearLevel: s.YearLevel,
    Curriculum: s.Curriculum,
    Scholarship: s.Scholarship,
    Residency: s.Residency,
    AgeAtAdmission: s.AgeAtAdmission,
    AgeAtAdmission_missing: s.AgeAtAdmission_missing,
    EnrolledUnits: s.EnrolledUnits,
    LecUnits: s.LecUnits,
    LabUnits: s.LabUnits,
    EarnedUnits: s.EarnedUnits,
    GPA: s.GPA,
    CGPA: s.CGPA,
    PctPass: s.PctPass,
    ...(s.StudentStatus ? { StudentStatus: s.StudentStatus } : {}),
  }));

  return `import json
import numpy as np
import pandas as pd
from scipy import stats
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import StratifiedShuffleSplit
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sklearn.tree import DecisionTreeClassifier

records = json.loads(${JSON.stringify(JSON.stringify(compactRows))})
df = pd.DataFrame(records)

is_high = (df["PctPass"] < 100.0) | (df["GPA"] > ${highGpa}) | (df["CGPA"] > ${highGpa})
is_mod = (~is_high) & ((df["GPA"] > ${modGpa}) | (df["CGPA"] > ${modGpa}))
df["RiskLevel"] = np.select([is_high, is_mod], ["High Risk", "Moderate Risk"], default="Low Risk")

print("=== SKSU BSCS Risk Distribution (Python 3 / pandas) ===")
print(df["RiskLevel"].value_counts().to_string())

has_status = "StudentStatus" in df.columns and df["StudentStatus"].notna().any()
if has_status:
    cat_cols = ["Gender", "StudentType", "Curriculum", "Scholarship", "Residency"]
    num_cols = ["AgeAtAdmission", "AgeAtAdmission_missing", "EnrolledUnits", "LecUnits", "LabUnits"]
    y = df["StudentStatus"].isin(["Withdrawn", "Dropped Out"]).astype(int)
else:
    cat_cols = ["Gender", "StudentType", "YearLevel", "Curriculum", "Scholarship", "Residency"]
    num_cols = ["AgeAtAdmission", "AgeAtAdmission_missing", "EnrolledUnits", "LecUnits", "LabUnits", "EarnedUnits", "GPA", "CGPA", "PctPass"]
    y = (df["RiskLevel"] == "High Risk").astype(int)

X = df[cat_cols + num_cols]
splitter = StratifiedShuffleSplit(n_splits=1, test_size=0.30, random_state=42)
train_idx, test_idx = next(splitter.split(X, y))
X_train, X_test = X.iloc[train_idx], X.iloc[test_idx]
y_train, y_test = y.iloc[train_idx], y.iloc[test_idx]

prep = ColumnTransformer([
    ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
    ("num", "passthrough", num_cols),
])

rf = Pipeline([("prep", prep), ("clf", RandomForestClassifier(n_estimators=100, class_weight="balanced", random_state=42))]).fit(X_train, y_train)
dt = Pipeline([("prep", prep), ("clf", DecisionTreeClassifier(max_depth=5, class_weight="balanced", random_state=42))]).fit(X_train, y_train)
dummy = DummyClassifier(strategy="most_frequent").fit(X_train, y_train)

print("\\n=== scikit-learn Stratified 70/30 Test Metrics (seed=42) ===")
for name, model in [("Random Forest", rf), ("Decision Tree", dt), ("Majority Baseline", dummy)]:
    preds = model.predict(X_test)
    probs = model.predict_proba(X_test)[:, 1] if hasattr(model, "predict_proba") and model.predict_proba(X_test).shape[1] > 1 else np.zeros(len(y_test))
    auc = roc_auc_score(y_test, probs) if len(np.unique(y_test)) > 1 else 0.5
    print(f"{name:18s} | Acc={accuracy_score(y_test, preds):.3f} | Prec={precision_score(y_test, preds, zero_division=0):.3f} | Rec={recall_score(y_test, preds, zero_division=0):.3f} | F1={f1_score(y_test, preds, zero_division=0):.3f} | AUC={auc:.3f}")

print("\\n=== SciPy Mann-Whitney U (At-Risk vs Low Risk) ===")
is_at_risk = df["RiskLevel"] != "Low Risk"
for col in ["GPA", "CGPA", "PctPass", "EarnedUnits", "EnrolledUnits"]:
    u, p = stats.mannwhitneyu(df.loc[is_at_risk, col], df.loc[~is_at_risk, col], alternative="two-sided")
    print(f"{col:15s} | U={u:7.1f} | p={p:.6f}")
`;
}
