export type RiskLevel = 'High Risk' | 'Moderate Risk' | 'Low Risk';

export type StudentStatusValue =
  | 'Retained'
  | 'Graduated'
  | 'Withdrawn'
  | 'Dropped Out';

export interface RawStudentRow {
  StudentCode: string;
  Gender: string | null;
  StudentType: string | null;
  YearLevel: string | null;
  Curriculum: string | null;
  Scholarship: string | null;
  Residency: string | null;
  AgeAtAdmission: number | null;
  EnrolledUnits: number | null;
  LecUnits: number | null;
  LabUnits: number | null;
  EarnedUnits: number | null;
  GPA: number | null;
  CGPA: number | null;
  PctPass: number | null;
  StudentStatus?: string | null;
}

export interface CleanedStudentRecord {
  StudentCode: string;
  Gender: string;
  StudentType: string;
  YearLevel: string;
  Curriculum: string;
  Scholarship: string;
  Residency: string;
  AgeAtAdmission: number;
  EnrolledUnits: number;
  LecUnits: number;
  LabUnits: number;
  EarnedUnits: number;
  GPA: number;
  CGPA: number;
  PctPass: number;
  StudentStatus?: StudentStatusValue | string;
  // Missingness flags created during median imputation
  AgeAtAdmission_missing: number;
  EnrolledUnits_missing: number;
  LecUnits_missing: number;
  LabUnits_missing: number;
  EarnedUnits_missing: number;
  GPA_missing: number;
  CGPA_missing: number;
  PctPass_missing: number;
}

export interface ColumnValidationSummary {
  column: string;
  expectedType: 'identifier' | 'categorical' | 'numeric' | 'optional_target';
  presentInSource: boolean;
  missingCount: number;
  missingPct: number;
  imputationApplied: string;
  imputedMedian?: number;
}

export interface DatasetQualityReport {
  fileName: string;
  sourceFormat: 'Sample 71-Student Cohort' | 'Pre-Deidentified CSV/Excel' | 'Registrar Export (Auto De-identified)';
  rowCount: number;
  hasStudentStatus: boolean;
  piiColumnsStripped: string[];
  missingExpectedColumns: string[];
  columns: ColumnValidationSummary[];
}

export interface RiskThresholds {
  highGpa: number;
  modGpa: number;
}

export type RetentionProgramName =
  | 'Academic Recovery & Tutoring'
  | 'Peer Study Groups'
  | 'Adviser Check-ins'
  | 'Course Load Review'
  | 'Progress Recovery Advising'
  | 'Transition Mentoring'
  | 'Community Support'
  | 'Financial Aid Screening';

export interface RetentionMatch {
  program: RetentionProgramName;
  reason: string;
}

export interface EvaluatedStudent extends CleanedStudentRecord {
  riskLevel: RiskLevel;
  flagReasons: string[];
  matchedPrograms: RetentionMatch[];
}

export interface ProgramSummaryItem {
  program: RetentionProgramName;
  description: string;
  criteria: string;
  count: number;
  studentCodes: string[];
}
