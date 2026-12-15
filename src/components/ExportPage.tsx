import React from 'react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { Code2, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { DatasetQualityReport, EvaluatedStudent } from '../types/student';
import { PYTHON_REQUIREMENTS, PYTHON_SCRIPTS } from '../utils/pythonBundle';

interface ExportPageProps {
  students: EvaluatedStudent[];
  report: DatasetQualityReport;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const ExportPage: React.FC<ExportPageProps> = ({ students, report }) => {
  const buildRiskRows = () =>
    students.map((s) => ({
      StudentCode: s.StudentCode,
      RiskLevel: s.riskLevel,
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
      FlagReasons: s.flagReasons.join(' | '),
      RecommendedPrograms: s.matchedPrograms.map((m) => m.program).join('; '),
    }));

  const buildProgramMatchRows = () => {
    const rows: Array<{
      StudentCode: string;
      RiskLevel: string;
      YearLevel: string;
      GPA: number;
      CGPA: number;
      PctPass: number;
      Program: string;
      MatchReason: string;
    }> = [];
    for (const s of students) {
      for (const m of s.matchedPrograms) {
        rows.push({
          StudentCode: s.StudentCode,
          RiskLevel: s.riskLevel,
          YearLevel: s.YearLevel,
          GPA: s.GPA,
          CGPA: s.CGPA,
          PctPass: s.PctPass,
          Program: m.program,
          MatchReason: m.reason,
        });
      }
    }
    return rows;
  };

  const handleDownloadRiskCsv = () => {
    const csv = Papa.unparse(buildRiskRows());
    triggerDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      'sksu_bscs_risk_table.csv'
    );
  };

  const handleDownloadProgramsCsv = () => {
    const csv = Papa.unparse(buildProgramMatchRows());
    triggerDownload(
      new Blob([csv], { type: 'text/csv;charset=utf-8;' }),
      'sksu_bscs_retention_matches.csv'
    );
  };

  const handleDownloadExcelWorkbook = () => {
    const wb = XLSX.utils.book_new();
    const riskSheet = XLSX.utils.json_to_sheet(buildRiskRows());
    const matchSheet = XLSX.utils.json_to_sheet(buildProgramMatchRows());
    const auditSheet = XLSX.utils.json_to_sheet(
      report.columns.map((c) => ({
        Column: c.column,
        Type: c.expectedType,
        PresentInSource: c.presentInSource,
        MissingCount: c.missingCount,
        MissingPct: c.missingPct,
        Imputation: c.imputationApplied,
      }))
    );
    XLSX.utils.book_append_sheet(wb, riskSheet, 'Deidentified_Risk_Table');
    XLSX.utils.book_append_sheet(wb, matchSheet, 'Retention_Matches');
    XLSX.utils.book_append_sheet(wb, auditSheet, 'Missing_Audit');
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    triggerDownload(
      new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      'sksu_bscs_deidentified_records.xlsx'
    );
  };

  const matchCount = students.reduce((acc, s) => acc + s.matchedPrograms.length, 0);

  return (
    <div className="space-y-6">
      <div className="grid gap-5 md:grid-cols-3">
        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300">
              <FileText className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
              Risk Classification Table (CSV)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              All {students.length} de-identified records identified by StudentCode with RiskLevel, flag reasons, and matched programs.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadRiskCsv}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-900 whitespace-nowrap dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Download className="h-4 w-4" />
            Download Risk Table CSV
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
              <FileText className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
              Retention Program Matches (CSV)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Long-format intervention roster ({matchCount} student-program assignments) with exact rule triggers for adviser distribution.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadProgramsCsv}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-800 whitespace-nowrap dark:bg-amber-600 dark:hover:bg-amber-500"
          >
            <Download className="h-4 w-4" />
            Download Program Matches CSV
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
              De-identified Excel Workbook (.xlsx)
            </h2>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
              Multi-sheet Microsoft Excel workbook (Deidentified_Risk_Table, Retention_Matches, Missing_Audit) ready for Excel inspection.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadExcelWorkbook}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <Download className="h-4 w-4" />
            Download Excel (.xlsx)
          </button>
        </div>
      </div>

      {/* Python 3 VS Code Bundle Downloads */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
          <Code2 className="mt-0.5 h-5 w-5 text-emerald-700 dark:text-emerald-400" />
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              VS Code Python 3 Modeling &amp; Analysis Scripts
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Download the standalone Python 3 scripts (pandas, NumPy, SciPy, statsmodels, scikit-learn, Matplotlib, Seaborn, openpyxl) for reproducible VS Code execution.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PYTHON_SCRIPTS.map((script) => (
            <div
              key={script.filename}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5 dark:border-slate-800"
            >
              <div className="min-w-0">
                <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {script.filename}
                </p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                  {script.libraries}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  triggerDownload(
                    new Blob([script.code], { type: 'text/x-python;charset=utf-8;' }),
                    script.filename
                  )
                }
                className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Download
              </button>
            </div>
          ))}

          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3.5 dark:border-slate-800">
            <div className="min-w-0">
              <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                requirements.txt
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                pip dependencies for VS Code
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                triggerDownload(
                  new Blob([PYTHON_REQUIREMENTS], { type: 'text/plain;charset=utf-8;' }),
                  'requirements.txt'
                )
              }
              className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
