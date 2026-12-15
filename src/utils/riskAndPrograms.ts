import {
  CleanedStudentRecord,
  EvaluatedStudent,
  ProgramSummaryItem,
  RetentionMatch,
  RetentionProgramName,
  RiskLevel,
  RiskThresholds,
} from '../types/student';

export const DEFAULT_THRESHOLDS: RiskThresholds = {
  highGpa: 2.5,
  modGpa: 2.0,
};

export const PROGRAM_METADATA: Record<
  RetentionProgramName,
  { description: string; criteria: string }
> = {
  'Academic Recovery & Tutoring': {
    description: 'Targeted subject remediation and faculty-led tutoring in core CS courses.',
    criteria: 'Failed subject or PctPass < 100%',
  },
  'Peer Study Groups': {
    description: 'Structured upperclassman peer-assisted study circles for core computing labs.',
    criteria: 'Semester GPA > 2.00',
  },
  'Adviser Check-ins': {
    description: 'Bi-weekly academic advising and early-alert progress monitoring.',
    criteria: 'Any student in Moderate Risk or High Risk',
  },
  'Course Load Review': {
    description: 'Unit-load adjustment counseling before midterms and succeeding enrollment.',
    criteria: 'High EnrolledUnits (>= 20) paired with weak GPA/CGPA (> 2.00)',
  },
  'Progress Recovery Advising': {
    description: 'Curriculum pacing plan to address accumulated unit deficits.',
    criteria: 'Low EarnedUnits relative to YearLevel expectation',
  },
  'Transition Mentoring': {
    description: 'First-year / transferee onboarding and study-skills integration.',
    criteria: 'StudentType is New or Transferee',
  },
  'Community Support': {
    description: 'Commuter/boarding wellness check-ins and campus support referrals.',
    criteria: 'Residency is Unknown or outside Sultan Kudarat',
  },
  'Financial Aid Screening': {
    description: 'Assessment for CHED TDP, tertiary education subsidies, or emergency aid.',
    criteria: 'High Risk with no active Scholarship recorded',
  },
};

const EXPECTED_MIN_EARNED_BY_YEAR: Record<string, number> = {
  '1st year': 25,
  '2nd year': 55,
  '3rd year': 95,
  '4th year': 125,
};

export function classifyRisk(
  record: CleanedStudentRecord,
  thresholds: RiskThresholds
): { riskLevel: RiskLevel; flagReasons: string[] } {
  const reasons: string[] = [];
  const hasFail = record.PctPass < 100;
  const highGpa = record.GPA > thresholds.highGpa;
  const highCgpa = record.CGPA > thresholds.highGpa;

  if (hasFail) {
    reasons.push(`Passing rate below 100% (PctPass = ${record.PctPass.toFixed(1)}%)`);
  }
  if (highGpa) {
    reasons.push(`Semester GPA ${record.GPA.toFixed(2)} exceeds High Risk threshold (> ${thresholds.highGpa.toFixed(2)})`);
  }
  if (highCgpa) {
    reasons.push(`Cumulative CGPA ${record.CGPA.toFixed(2)} exceeds High Risk threshold (> ${thresholds.highGpa.toFixed(2)})`);
  }

  if (hasFail || highGpa || highCgpa) {
    return { riskLevel: 'High Risk', flagReasons: reasons };
  }

  const modGpa = record.GPA > thresholds.modGpa;
  const modCgpa = record.CGPA > thresholds.modGpa;

  if (modGpa) {
    reasons.push(`Semester GPA ${record.GPA.toFixed(2)} exceeds Moderate threshold (> ${thresholds.modGpa.toFixed(2)})`);
  }
  if (modCgpa) {
    reasons.push(`Cumulative CGPA ${record.CGPA.toFixed(2)} exceeds Moderate threshold (> ${thresholds.modGpa.toFixed(2)})`);
  }

  if (modGpa || modCgpa) {
    return { riskLevel: 'Moderate Risk', flagReasons: reasons };
  }

  return {
    riskLevel: 'Low Risk',
    flagReasons: [
      `100% pass rate with GPA (${record.GPA.toFixed(2)}) and CGPA (${record.CGPA.toFixed(2)}) within <= ${thresholds.modGpa.toFixed(2)}`,
    ],
  };
}

export function matchProgramsForStudent(
  record: CleanedStudentRecord,
  riskLevel: RiskLevel
): RetentionMatch[] {
  if (riskLevel === 'Low Risk') {
    return [];
  }

  const matches: RetentionMatch[] = [];

  if (record.PctPass < 100) {
    matches.push({
      program: 'Academic Recovery & Tutoring',
      reason: `PctPass is ${record.PctPass.toFixed(1)}% (< 100%)`,
    });
  }

  if (record.GPA > 2.0) {
    matches.push({
      program: 'Peer Study Groups',
      reason: `Semester GPA is ${record.GPA.toFixed(2)} (> 2.00)`,
    });
  }

  matches.push({
    program: 'Adviser Check-ins',
    reason: `Flagged as ${riskLevel}`,
  });

  if (record.EnrolledUnits >= 20 && (record.GPA > 2.0 || record.CGPA > 2.0)) {
    matches.push({
      program: 'Course Load Review',
      reason: `Carrying ${record.EnrolledUnits} enrolled units with GPA ${record.GPA.toFixed(2)} / CGPA ${record.CGPA.toFixed(2)}`,
    });
  }

  const expectedMin = EXPECTED_MIN_EARNED_BY_YEAR[record.YearLevel.toLowerCase()] ?? 30;
  if (record.EarnedUnits < expectedMin) {
    matches.push({
      program: 'Progress Recovery Advising',
      reason: `${record.EarnedUnits} earned units is below ${record.YearLevel} benchmark (${expectedMin} units)`,
    });
  }

  if (record.StudentType === 'New' || record.StudentType === 'Transferee') {
    matches.push({
      program: 'Transition Mentoring',
      reason: `StudentType is ${record.StudentType}`,
    });
  }

  if (
    record.Residency === 'Unknown' ||
    !record.Residency.toLowerCase().includes('sultan kudarat')
  ) {
    matches.push({
      program: 'Community Support',
      reason: `Residency recorded as ${record.Residency}`,
    });
  }

  const hasNoScholarship =
    record.Scholarship === 'Unknown' ||
    record.Scholarship === 'None' ||
    record.Scholarship.trim() === '';

  if (riskLevel === 'High Risk' && hasNoScholarship) {
    matches.push({
      program: 'Financial Aid Screening',
      reason: 'High Risk student without an active scholarship on file',
    });
  }

  return matches;
}

export function evaluateCohort(
  records: CleanedStudentRecord[],
  thresholds: RiskThresholds
): EvaluatedStudent[] {
  return records.map((record) => {
    const { riskLevel, flagReasons } = classifyRisk(record, thresholds);
    const matchedPrograms = matchProgramsForStudent(record, riskLevel);
    return {
      ...record,
      riskLevel,
      flagReasons,
      matchedPrograms,
    };
  });
}

export function summarizeRetentionPrograms(
  evaluated: EvaluatedStudent[]
): ProgramSummaryItem[] {
  const orderedNames = Object.keys(PROGRAM_METADATA) as RetentionProgramName[];
  return orderedNames.map((program) => {
    const studentCodes = evaluated
      .filter((s) => s.matchedPrograms.some((m) => m.program === program))
      .map((s) => s.StudentCode);
    return {
      program,
      description: PROGRAM_METADATA[program].description,
      criteria: PROGRAM_METADATA[program].criteria,
      count: studentCodes.length,
      studentCodes,
    };
  });
}
