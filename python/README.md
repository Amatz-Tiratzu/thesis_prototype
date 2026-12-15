# SKSU BSCS Early-Warning System — Python 3 Thesis Pipeline (VS Code)

**Researchers:** Daniel G. Perez & Gabriel Rolly G. Pillos  
**Adviser:** Cyrus B. Rael, MIT  
**Program:** Bachelor of Science in Computer Science, Sultan Kudarat State University

## Technology Stack
- **Python 3** — primary language for data processing and modeling
- **pandas & NumPy** — RA 10173 de-identification, median imputation + missing flags, feature transformation
- **SciPy & statsmodels** — Mann-Whitney U tests, Spearman rank correlations, Chi-square tests, Logistic Regression
- **scikit-learn (Pedregosa et al., 2011)** — `RandomForestClassifier`, `DecisionTreeClassifier`, stratified 70/30 split, `StratifiedKFold`, `GridSearchCV`, class weighting, evaluation metrics
- **Matplotlib & Seaborn** — risk distributions, GPA histograms, confusion matrices, feature importance plots
- **Microsoft Excel (`openpyxl`)** — initial inspection, tabulation, and storage of de-identified records

## Running in VS Code
```bash
python -m venv .venv
source .venv/bin/activate   # Windows: .venv\Scripts\activate
pip install -r python/requirements.txt
python python/run_pipeline.py
```

> **Note:** Upon acquisition of the full longitudinal Registrar dataset containing `StudentStatus` (`Retained`, `Graduated`, `Withdrawn`, `Dropped Out`), `03_train_models.py` automatically switches out of Pilot Mode and restricts predictors to first-year admission features to prevent data leakage.
