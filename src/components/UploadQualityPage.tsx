import React, { useRef, useState } from 'react';
import { Upload, FileSpreadsheet, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import { DatasetQualityReport, EvaluatedStudent } from '../types/student';

interface UploadQualityPageProps {
  report: DatasetQualityReport;
  students: EvaluatedStudent[];
  onUploadFile: (file: File) => Promise<void>;
  onLoadSample: () => void;
  uploadError: string | null;
  isParsing: boolean;
}

export const UploadQualityPage: React.FC<UploadQualityPageProps> = ({
  report,
  students,
  onUploadFile,
  onLoadSample,
  uploadError,
  isParsing,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    await onUploadFile(files[0]);
  };

  const totalMissing = report.columns.reduce((sum, c) => sum + c.missingCount, 0);
  const matchedColumns = report.columns.filter(
    (c) => c.presentInSource && c.expectedType !== 'optional_target'
  ).length;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-emerald-950 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
          <div>
            <p className="font-semibold">Browser-Only Processing &amp; Data Privacy Notice (RA 10173)</p>
            <p className="mt-1 text-emerald-900/90 dark:text-emerald-200/90">
              Files are processed in your browser and are not transmitted. Upload de-identified data only (RA 10173).
              If a raw Registrar CSV/Excel file is loaded, personal identifiers (names, emails, addresses, phone numbers, IDs) are stripped immediately in memory and mapped to anonymous StudentCode keys.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            void handleFiles(e.dataTransfer.files);
          }}
          className={`lg:col-span-2 flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
            isDragging
              ? 'border-emerald-600 bg-emerald-50/60 dark:border-emerald-400 dark:bg-emerald-950/30'
              : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-900'
          }`}
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300">
            <Upload className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            Drop CSV or Excel (.xlsx) dataset here
          </h2>
          <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
            Supports pre-deidentified schema (StudentCode, Gender, StudentType, YearLevel, Curriculum, Scholarship, Residency, AgeAtAdmission, EnrolledUnits, LecUnits, LabUnits, EarnedUnits, GPA, CGPA, PctPass, optional StudentStatus) or raw SKSU Registrar CSV/Excel exports.
          </p>

          <input
            ref={inputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => void handleFiles(e.target.files)}
          />

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isParsing}
              className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-900 disabled:opacity-50 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            >
              {isParsing ? 'Parsing file...' : 'Select CSV / Excel File'}
            </button>
            <button
              type="button"
              onClick={onLoadSample}
              className="rounded-lg border border-amber-600/40 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-900 transition-colors hover:bg-amber-100 whitespace-nowrap shrink-0 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200 dark:hover:bg-amber-900/50"
            >
              Load sample data (71 students)
            </button>
          </div>

          {uploadError && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <FileSpreadsheet className="h-4 w-4 text-emerald-700 dark:text-emerald-400" />
            <span>Active Dataset Summary</span>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Source File</dt>
              <dd className="max-w-[180px] truncate font-mono text-xs text-slate-900 dark:text-slate-100" title={report.fileName}>
                {report.fileName}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Row Count</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {report.rowCount}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Schema Match</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {matchedColumns} / 15 required
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">Missing Cells Imputed</dt>
              <dd className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                {totalMissing}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
              <dt className="text-slate-500 dark:text-slate-400">StudentStatus Target</dt>
              <dd className="text-xs font-medium text-slate-900 dark:text-slate-100">
                {report.hasStudentStatus ? 'Present (Outcome Mode)' : 'Absent (Pilot Mode)'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500 dark:text-slate-400">PII Columns Stripped</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {report.piiColumnsStripped.length}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Column Validation &amp; Imputation Audit
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Missing numeric values are imputed with column medians alongside binary missingness flags; missing categories are coded as &ldquo;Unknown&rdquo;.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">Column</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Validation</th>
                <th className="px-4 py-3 text-right">Missing Count</th>
                <th className="px-4 py-3 text-right">Missing %</th>
                <th className="px-4 py-3">Imputation / Handling</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.columns.map((col) => (
                <tr key={col.column} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-2.5 font-mono text-xs font-medium text-slate-900 dark:text-slate-100">
                    {col.column}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-600 dark:text-slate-400">
                    {col.expectedType === 'optional_target' ? 'optional target' : col.expectedType}
                  </td>
                  <td className="px-4 py-2.5 text-xs">
                    {col.presentInSource ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Valid
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        {col.expectedType === 'optional_target' ? 'Not provided' : 'Missing column'}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                    {col.missingCount}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {col.missingPct.toFixed(1)}%
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-700 dark:text-slate-300">
                    {col.imputationApplied}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            De-identified Cleaned Record Preview (First 10 Rows)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Students are identified strictly by StudentCode; all names and contact fields are excluded.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5">StudentCode</th>
                <th className="px-3 py-2.5">Gender</th>
                <th className="px-3 py-2.5">StudentType</th>
                <th className="px-3 py-2.5">YearLevel</th>
                <th className="px-3 py-2.5">Curriculum</th>
                <th className="px-3 py-2.5">Residency</th>
                <th className="px-3 py-2.5 text-right">AgeAdm</th>
                <th className="px-3 py-2.5 text-right">Enrolled</th>
                <th className="px-3 py-2.5 text-right">Earned</th>
                <th className="px-3 py-2.5 text-right">GPA</th>
                <th className="px-3 py-2.5 text-right">CGPA</th>
                <th className="px-3 py-2.5 text-right">PctPass</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {students.slice(0, 10).map((s) => (
                <tr key={s.StudentCode} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-3 py-2 font-mono font-medium text-emerald-800 dark:text-emerald-300">
                    {s.StudentCode}
                  </td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{s.Gender}</td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{s.StudentType}</td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{s.YearLevel}</td>
                  <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300">{s.Curriculum}</td>
                  <td className="px-3 py-2 text-slate-700 dark:text-slate-300">{s.Residency}</td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {s.AgeAtAdmission}
                    {s.AgeAtAdmission_missing ? '*' : ''}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {s.EnrolledUnits}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {s.EarnedUnits}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {s.GPA.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {s.CGPA.toFixed(2)}
                  </td>
                  <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {s.PctPass.toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
