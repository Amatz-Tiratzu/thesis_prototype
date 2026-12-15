import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import sampleRawJson from '../data/sampleStudentsRaw.json';
import {
  CleanedStudentRecord,
  ColumnValidationSummary,
  DatasetQualityReport,
  RawStudentRow,
} from '../types/student';

export const EXPECTED_COLUMNS: Array<{
  key: keyof RawStudentRow;
  type: 'identifier' | 'categorical' | 'numeric' | 'optional_target';
  aliases: string[];
}> = [
  { key: 'StudentCode', type: 'identifier', aliases: ['StudentCode', 'student_code'] },
  { key: 'Gender', type: 'categorical', aliases: ['Gender'] },
  { key: 'StudentType', type: 'categorical', aliases: ['StudentType', 'Student Type'] },
  { key: 'YearLevel', type: 'categorical', aliases: ['YearLevel', 'Year Level'] },
  { key: 'Curriculum', type: 'categorical', aliases: ['Curriculum'] },
  { key: 'Scholarship', type: 'categorical', aliases: ['Scholarship'] },
  { key: 'Residency', type: 'categorical', aliases: ['Residency', 'Province'] },
  { key: 'AgeAtAdmission', type: 'numeric', aliases: ['AgeAtAdmission'] },
  { key: 'EnrolledUnits', type: 'numeric', aliases: ['EnrolledUnits', 'Enrolled'] },
  { key: 'LecUnits', type: 'numeric', aliases: ['LecUnits', 'Lec. Unit', 'Lec Unit'] },
  { key: 'LabUnits', type: 'numeric', aliases: ['LabUnits', 'Lab. Unit', 'Lab Unit'] },
  { key: 'EarnedUnits', type: 'numeric', aliases: ['EarnedUnits', 'Earned Units'] },
  { key: 'GPA', type: 'numeric', aliases: ['GPA'] },
  { key: 'CGPA', type: 'numeric', aliases: ['CGPA'] },
  { key: 'PctPass', type: 'numeric', aliases: ['PctPass', '% Pass', 'PassPct'] },
  { key: 'StudentStatus', type: 'optional_target', aliases: ['StudentStatus', 'Student Status'] },
];

const PII_COLUMN_NAMES = [
  'Last Name',
  'First Name',
  'Middle Name',
  'Ext. Name',
  'ID Number',
  'Street',
  'Barangay',
  'Municipality/City',
  'Zip Code',
  'Date of Birth',
  'Place of Birth',
  'Guardian',
  'Guardian Address',
  'Guardian Contact No.',
  'Email Address',
  'Mobile Number',
  'DEPED Number',
  'Father',
  'Mother',
  'Ref. Number',
  'COR Printed',
];

function cleanStr(val: unknown): string | null {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || s.toLowerCase() === 'nan' || s.toLowerCase() === 'null' || s === 'N/A') return null;
  return s;
}

function cleanNum(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const s = String(val).trim().replace('%', '');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0
    ? sorted[mid]
    : Number(((sorted[mid - 1] + sorted[mid]) / 2).toFixed(4));
}

function deriveAgeFromRegistrarRow(row: Record<string, unknown>): number | null {
  const direct = cleanNum(row['AgeAtAdmission']);
  if (direct !== null) return direct;
  const dob = cleanStr(row['Date of Birth']);
  const yad = cleanNum(row['Year Admitted']);
  if (!dob || yad === null) return null;
  const parts = dob.split('/');
  const birthYear = Number(parts[parts.length - 1]);
  if (!Number.isFinite(birthYear)) return null;
  const age = yad - birthYear;
  return age >= 14 && age <= 60 ? age : null;
}

function getField(row: Record<string, unknown>, aliases: string[]): unknown {
  for (const alias of aliases) {
    if (alias in row) return row[alias];
    const matchKey = Object.keys(row).find(
      (k) => k.trim().toLowerCase() === alias.trim().toLowerCase()
    );
    if (matchKey) return row[matchKey];
  }
  return undefined;
}

export function processRawObjects(
  rawObjects: Array<Record<string, unknown>>,
  fileName: string,
  sourceFormat: DatasetQualityReport['sourceFormat']
): { records: CleanedStudentRecord[]; report: DatasetQualityReport } {
  const nonEmptyRows = rawObjects.filter((r) =>
    Object.values(r).some((v) => v !== null && v !== undefined && String(v).trim() !== '')
  );

  const sourceHeaders = nonEmptyRows.length > 0 ? Object.keys(nonEmptyRows[0]) : [];
  const piiColumnsStripped = sourceHeaders.filter((h) =>
    PII_COLUMN_NAMES.some((pii) => pii.toLowerCase() === h.trim().toLowerCase())
  );

  const isRegistrarExport =
    !sourceHeaders.some((h) => h.trim().toLowerCase() === 'studentcode') &&
    sourceHeaders.some((h) => h.trim().toLowerCase() === 'id number' || h.trim().toLowerCase() === 'last name');

  const resolvedFormat: DatasetQualityReport['sourceFormat'] =
    sourceFormat === 'Sample 71-Student Cohort'
      ? sourceFormat
      : isRegistrarExport
        ? 'Registrar Export (Auto De-identified)'
        : 'Pre-Deidentified CSV/Excel';

  const normalizedRows: RawStudentRow[] = nonEmptyRows.map((row, index) => {
    const rawStudentCode = cleanStr(getField(row, ['StudentCode', 'student_code']));
    const studentCode = rawStudentCode || `BSCS-${String(index + 1).padStart(3, '0')}`;

    const rawCurriculum = cleanStr(getField(row, ['Curriculum']));
    const curriculum =
      rawCurriculum && /^\d+(\.0+)?$/.test(rawCurriculum)
        ? String(parseInt(rawCurriculum, 10))
        : rawCurriculum;

    const statusVal = cleanStr(getField(row, ['StudentStatus', 'Student Status']));

    return {
      StudentCode: studentCode,
      Gender: cleanStr(getField(row, ['Gender'])),
      StudentType: cleanStr(getField(row, ['StudentType', 'Student Type'])),
      YearLevel: cleanStr(getField(row, ['YearLevel', 'Year Level'])),
      Curriculum: curriculum,
      Scholarship: cleanStr(getField(row, ['Scholarship'])),
      Residency: cleanStr(getField(row, ['Residency', 'Province'])),
      AgeAtAdmission: deriveAgeFromRegistrarRow(row),
      EnrolledUnits: cleanNum(getField(row, ['EnrolledUnits', 'Enrolled'])),
      LecUnits: cleanNum(getField(row, ['LecUnits', 'Lec. Unit', 'Lec Unit'])),
      LabUnits: cleanNum(getField(row, ['LabUnits', 'Lab. Unit', 'Lab Unit'])),
      EarnedUnits: cleanNum(getField(row, ['EarnedUnits', 'Earned Units'])),
      GPA: cleanNum(getField(row, ['GPA'])),
      CGPA: cleanNum(getField(row, ['CGPA'])),
      PctPass: cleanNum(getField(row, ['PctPass', '% Pass', 'PassPct'])),
      ...(statusVal ? { StudentStatus: statusVal } : {}),
    };
  });

  const numericKeys = [
    'AgeAtAdmission',
    'EnrolledUnits',
    'LecUnits',
    'LabUnits',
    'EarnedUnits',
    'GPA',
    'CGPA',
    'PctPass',
  ] as const;

  const medians: Record<string, number> = {};
  for (const key of numericKeys) {
    const vals = normalizedRows
      .map((r) => r[key])
      .filter((v): v is number => v !== null && Number.isFinite(v));
    medians[key] = median(vals);
  }

  const hasStudentStatus = normalizedRows.some((r) => Boolean(r.StudentStatus));
  const rowCount = normalizedRows.length;

  const missingExpectedColumns: string[] = [];
  const columnSummaries: ColumnValidationSummary[] = EXPECTED_COLUMNS.map((spec) => {
    const presentInSource =
      spec.key === 'AgeAtAdmission' && isRegistrarExport
        ? sourceHeaders.some((h) => h.trim().toLowerCase() === 'year admitted') ||
          sourceHeaders.some((h) => h.trim().toLowerCase() === 'ageatadmission')
        : spec.key === 'StudentCode' && isRegistrarExport
          ? true
          : spec.aliases.some((a) =>
              sourceHeaders.some((h) => h.trim().toLowerCase() === a.toLowerCase())
            ) || sourceFormat === 'Sample 71-Student Cohort';

    if (!presentInSource && spec.type !== 'optional_target') {
      missingExpectedColumns.push(spec.key);
    }

    const missingCount = normalizedRows.filter((r) => {
      const val = r[spec.key];
      return val === null || val === undefined || val === '';
    }).length;

    const missingPct = rowCount > 0 ? Number(((missingCount / rowCount) * 100).toFixed(1)) : 0;

    let imputationApplied = 'None';
    if (spec.type === 'numeric') {
      imputationApplied =
        missingCount > 0
          ? `Median (${medians[spec.key]}) + missing flag`
          : 'No missing values';
    } else if (spec.type === 'categorical') {
      imputationApplied = missingCount > 0 ? 'Filled with "Unknown"' : 'No missing values';
    } else if (spec.type === 'optional_target') {
      imputationApplied = hasStudentStatus ? 'Target column active' : 'Absent (Pilot mode)';
    } else {
      imputationApplied = 'De-identified StudentCode';
    }

    return {
      column: spec.key,
      expectedType: spec.type,
      presentInSource,
      missingCount,
      missingPct,
      imputationApplied,
      ...(spec.type === 'numeric' ? { imputedMedian: medians[spec.key] } : {}),
    };
  });

  const records: CleanedStudentRecord[] = normalizedRows.map((r) => ({
    StudentCode: r.StudentCode,
    Gender: r.Gender ?? 'Unknown',
    StudentType: r.StudentType ?? 'Unknown',
    YearLevel: r.YearLevel ?? 'Unknown',
    Curriculum: r.Curriculum ?? 'Unknown',
    Scholarship: r.Scholarship ?? 'Unknown',
    Residency: r.Residency ?? 'Unknown',
    AgeAtAdmission: r.AgeAtAdmission ?? medians.AgeAtAdmission,
    EnrolledUnits: r.EnrolledUnits ?? medians.EnrolledUnits,
    LecUnits: r.LecUnits ?? medians.LecUnits,
    LabUnits: r.LabUnits ?? medians.LabUnits,
    EarnedUnits: r.EarnedUnits ?? medians.EarnedUnits,
    GPA: r.GPA ?? medians.GPA,
    CGPA: r.CGPA ?? medians.CGPA,
    PctPass: r.PctPass ?? medians.PctPass,
    ...(r.StudentStatus ? { StudentStatus: r.StudentStatus } : {}),
    AgeAtAdmission_missing: r.AgeAtAdmission === null ? 1 : 0,
    EnrolledUnits_missing: r.EnrolledUnits === null ? 1 : 0,
    LecUnits_missing: r.LecUnits === null ? 1 : 0,
    LabUnits_missing: r.LabUnits === null ? 1 : 0,
    EarnedUnits_missing: r.EarnedUnits === null ? 1 : 0,
    GPA_missing: r.GPA === null ? 1 : 0,
    CGPA_missing: r.CGPA === null ? 1 : 0,
    PctPass_missing: r.PctPass === null ? 1 : 0,
  }));

  return {
    records,
    report: {
      fileName,
      sourceFormat: resolvedFormat,
      rowCount,
      hasStudentStatus,
      piiColumnsStripped,
      missingExpectedColumns,
      columns: columnSummaries,
    },
  };
}

export function loadSampleCohort(): {
  records: CleanedStudentRecord[];
  report: DatasetQualityReport;
} {
  return processRawObjects(
    sampleRawJson as Array<Record<string, unknown>>,
    'sksu_bscs_2023_sem1_sample_71.csv',
    'Sample 71-Student Cohort'
  );
}

export async function parseUploadedFile(file: File): Promise<{
  records: CleanedStudentRecord[];
  report: DatasetQualityReport;
}> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array' });
    const firstSheet = workbook.SheetNames[0];
    const sheet = workbook.Sheets[firstSheet];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    return processRawObjects(rows, file.name, 'Pre-Deidentified CSV/Excel');
  }

  return new Promise((resolve, reject) => {
    Papa.parse<Record<string, unknown>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        if (results.errors.length > 0 && results.data.length === 0) {
          reject(new Error(results.errors[0].message));
          return;
        }
        resolve(processRawObjects(results.data, file.name, 'Pre-Deidentified CSV/Excel'));
      },
      error: (err) => reject(err),
    });
  });
}
