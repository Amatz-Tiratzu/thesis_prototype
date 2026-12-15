"""
01_clean_deidentify.py
SKSU BSCS Early-Warning System — Data Ingestion, RA 10173 De-identification,
Missing-Value Imputation, and Academic Risk Labeling (Python 3 + pandas + NumPy).
"""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Tuple

import numpy as np
import pandas as pd

PII_COLUMNS = [
    "Last Name", "First Name", "Middle Name", "Ext. Name", "ID Number",
    "Street", "Barangay", "Municipality/City", "Zip Code", "Date of Birth",
    "Place of Birth", "Guardian", "Guardian Address", "Guardian Contact No.",
    "Email Address", "Mobile Number", "DEPED Number", "Father", "Mother",
    "Ref. Number", "COR Printed",
]

NUMERIC_COLUMNS = [
    "AgeAtAdmission", "EnrolledUnits", "LecUnits", "LabUnits",
    "EarnedUnits", "GPA", "CGPA", "PctPass",
]

CATEGORICAL_COLUMNS = [
    "Gender", "StudentType", "YearLevel", "Curriculum", "Scholarship", "Residency"
]


def make_student_code(raw_id: str | int, index: int, salt: str = "SKSU-BSCS-2023") -> str:
    """Create a deterministic, irreversible de-identified StudentCode (RA 10173)."""
    token = f"{salt}:{raw_id}:{index}".encode("utf-8")
    digest = hashlib.sha256(token).hexdigest()[:6].upper()
    return f"BSCS-{index:03d}-{digest}"


def compute_age_at_admission(df: pd.DataFrame) -> pd.Series:
    """Derive AgeAtAdmission from Year Admitted and Date of Birth when raw Registrar columns exist."""
    if "AgeAtAdmission" in df.columns:
        return pd.to_numeric(df["AgeAtAdmission"], errors="coerce")

    dob = pd.to_datetime(df.get("Date of Birth"), errors="coerce")
    year_admitted = pd.to_numeric(df.get("Year Admitted"), errors="coerce")
    ages = year_admitted - dob.dt.year
    return ages.where((ages >= 14) & (ages <= 60), np.nan)


def load_and_deidentify(input_path: str | Path) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Load raw Registrar CSV/Excel or pre-deidentified file, strip PII immediately,
    impute missing values (median + missing flag for numerics, 'Unknown' for categories),
    and return (cleaned_df, missing_report_df).
    """
    path = Path(input_path)
    if path.suffix.lower() in {".xlsx", ".xls"}:
        raw_df = pd.read_excel(path, engine="openpyxl")
    else:
        raw_df = pd.read_csv(path, encoding="utf-8-sig")

    raw_df = raw_df.dropna(how="all").copy()

    # Map Registrar column names -> canonical schema if needed
    if "StudentCode" in raw_df.columns:
        student_codes = raw_df["StudentCode"].astype(str).str.strip()
    else:
        raw_ids = raw_df.get("ID Number", pd.Series(range(1, len(raw_df) + 1)))
        student_codes = pd.Series(
            [make_student_code(rid, idx + 1) for idx, rid in enumerate(raw_ids)],
            index=raw_df.index,
        )

    df = pd.DataFrame(index=raw_df.index)
    df["StudentCode"] = student_codes
    df["Gender"] = raw_df.get("Gender")
    df["StudentType"] = raw_df.get("StudentType", raw_df.get("Student Type"))
    df["YearLevel"] = raw_df.get("YearLevel", raw_df.get("Year Level"))
    df["Curriculum"] = raw_df.get("Curriculum")
    df["Scholarship"] = raw_df.get("Scholarship")
    df["Residency"] = raw_df.get("Residency", raw_df.get("Province"))
    df["AgeAtAdmission"] = compute_age_at_admission(raw_df)
    df["EnrolledUnits"] = pd.to_numeric(raw_df.get("EnrolledUnits", raw_df.get("Enrolled")), errors="coerce")
    df["LecUnits"] = pd.to_numeric(raw_df.get("LecUnits", raw_df.get("Lec. Unit")), errors="coerce")
    df["LabUnits"] = pd.to_numeric(raw_df.get("LabUnits", raw_df.get("Lab. Unit")), errors="coerce")
    df["EarnedUnits"] = pd.to_numeric(raw_df.get("EarnedUnits", raw_df.get("Earned Units")), errors="coerce")
    df["GPA"] = pd.to_numeric(raw_df.get("GPA"), errors="coerce")
    df["CGPA"] = pd.to_numeric(raw_df.get("CGPA"), errors="coerce")
    df["PctPass"] = pd.to_numeric(raw_df.get("PctPass", raw_df.get("% Pass")), errors="coerce")

    if "StudentStatus" in raw_df.columns:
        df["StudentStatus"] = raw_df["StudentStatus"].astype(str).str.strip()

    # Clean whitespace & blank strings to NaN before auditing missingness
    for col in CATEGORICAL_COLUMNS:
        df[col] = (
            df[col]
            .astype(str)
            .str.strip()
            .replace({"": np.nan, "nan": np.nan, "None": np.nan, "N/A": np.nan})
        )
    df["Curriculum"] = df["Curriculum"].apply(
        lambda v: str(int(float(v))) if pd.notna(v) and str(v).replace(".", "", 1).isdigit() else v
    )

    missing_report = pd.DataFrame({
        "Column": df.columns,
        "MissingCount": [int(df[c].isna().sum()) for c in df.columns],
        "MissingPct": [round(float(df[c].isna().mean() * 100), 2) for c in df.columns],
    })

    # Impute missing numeric values with median + explicit missingness indicator flag
    for col in NUMERIC_COLUMNS:
        missing_mask = df[col].isna()
        df[f"{col}_missing"] = missing_mask.astype(int)
        median_val = df[col].median()
        df[col] = df[col].fillna(0.0 if pd.isna(median_val) else float(median_val))

    # Treat missing categories as "Unknown"
    for col in CATEGORICAL_COLUMNS:
        df[col] = df[col].fillna("Unknown")

    return df, missing_report


def assign_academic_risk(
    df: pd.DataFrame,
    high_gpa_threshold: float = 2.50,
    mod_gpa_threshold: float = 2.00,
) -> pd.DataFrame:
    """
    Apply SKSU grading rules (1.00 best, 3.00 lowest pass, 5.00 fail):
      - High Risk: PctPass < 100 or GPA > high_gpa_threshold or CGPA > high_gpa_threshold
      - Moderate Risk: not High, and (GPA > mod_gpa_threshold or CGPA > mod_gpa_threshold)
      - Low Risk: PctPass == 100 and GPA <= mod_gpa_threshold and CGPA <= mod_gpa_threshold
    """
    out = df.copy()
    is_high = (
        (out["PctPass"] < 100.0)
        | (out["GPA"] > high_gpa_threshold)
        | (out["CGPA"] > high_gpa_threshold)
    )
    is_mod = (~is_high) & (
        (out["GPA"] > mod_gpa_threshold) | (out["CGPA"] > mod_gpa_threshold)
    )
    out["RiskLevel"] = np.select(
        [is_high, is_mod],
        ["High Risk", "Moderate Risk"],
        default="Low Risk",
    )
    return out


def match_retention_programs(df: pd.DataFrame) -> pd.DataFrame:
    """Assign evidence-based retention interventions to Moderate and High Risk students."""
    expected_min_units = {"1st year": 25, "2nd year": 55, "3rd year": 95, "4th year": 125}

    def _programs_for_row(row: pd.Series) -> str:
        if row["RiskLevel"] == "Low Risk":
            return "None (Routine Advising)"
        programs: list[str] = []
        if row["PctPass"] < 100:
            programs.append("Academic Recovery & Tutoring")
        if row["GPA"] > 2.00:
            programs.append("Peer Study Groups")
        programs.append("Adviser Check-ins")
        if row["EnrolledUnits"] >= 20 and (row["GPA"] > 2.00 or row["CGPA"] > 2.00):
            programs.append("Course Load Review")
        min_units = expected_min_units.get(str(row["YearLevel"]), 30)
        if row["EarnedUnits"] < min_units:
            programs.append("Progress Recovery Advising")
        if row["StudentType"] in {"New", "Transferee"}:
            programs.append("Transition Mentoring")
        if row["Residency"] == "Unknown" or "sultan kudarat" not in str(row["Residency"]).lower():
            programs.append("Community Support")
        if row["RiskLevel"] == "High Risk" and row["Scholarship"] in {"Unknown", "None", ""}:
            programs.append("Financial Aid Screening")
        return "; ".join(programs)

    out = df.copy()
    out["RecommendedPrograms"] = out.apply(_programs_for_row, axis=1)
    return out


if __name__ == "__main__":
    source_csv = Path(__file__).resolve().parent.parent / "public" / "assets" / "aistudio" / "2023_FirstSemester_ComputerScience_cf1f8fab.csv"
    out_dir = Path(__file__).resolve().parent / "output"
    out_dir.mkdir(parents=True, exist_ok=True)

    cleaned, missing_df = load_and_deidentify(source_csv)
    cleaned = assign_academic_risk(cleaned)
    cleaned = match_retention_programs(cleaned)

    cleaned.to_csv(out_dir / "sksu_bscs_deidentified.csv", index=False)
    with pd.ExcelWriter(out_dir / "sksu_bscs_deidentified.xlsx", engine="openpyxl") as writer:
        cleaned.to_excel(writer, sheet_name="Deidentified_Records", index=False)
        missing_df.to_excel(writer, sheet_name="Missing_Data_Audit", index=False)

    print("De-identified records:", len(cleaned))
    print(cleaned["RiskLevel"].value_counts())
