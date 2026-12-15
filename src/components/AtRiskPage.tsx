import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Search,
  ShieldAlert,
  X,
} from 'lucide-react';
import { EvaluatedStudent, RiskLevel } from '../types/student';

interface AtRiskPageProps {
  students: EvaluatedStudent[];
}

type SortKey = 'StudentCode' | 'riskLevel' | 'GPA' | 'CGPA' | 'PctPass' | 'EarnedUnits';

const RISK_ORDER: Record<RiskLevel, number> = {
  'High Risk': 3,
  'Moderate Risk': 2,
  'Low Risk': 1,
};

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  if (risk === 'High Risk') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-800 whitespace-nowrap dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-300">
        <ShieldAlert className="h-3.5 w-3.5" />
        High Risk
      </span>
    );
  }
  if (risk === 'Moderate Risk') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800 whitespace-nowrap dark:border-amber-900/70 dark:bg-amber-950/50 dark:text-amber-300">
        <AlertTriangle className="h-3.5 w-3.5" />
        Moderate Risk
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-800 whitespace-nowrap dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300">
      <CheckCircle2 className="h-3.5 w-3.5" />
      Low Risk
    </span>
  );
}

export const AtRiskPage: React.FC<AtRiskPageProps> = ({ students }) => {
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<'All' | RiskLevel>('All');
  const [sortKey, setSortKey] = useState<SortKey>('riskLevel');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<EvaluatedStudent | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => (riskFilter === 'All' ? true : s.riskLevel === riskFilter))
      .filter((s) => {
        if (!q) return true;
        return (
          s.StudentCode.toLowerCase().includes(q) ||
          s.YearLevel.toLowerCase().includes(q) ||
          s.Residency.toLowerCase().includes(q) ||
          s.matchedPrograms.some((m) => m.program.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'StudentCode') {
          cmp = a.StudentCode.localeCompare(b.StudentCode);
        } else if (sortKey === 'riskLevel') {
          cmp = RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel];
        } else {
          cmp = Number(a[sortKey]) - Number(b[sortKey]);
        }
        return sortAsc ? cmp : -cmp;
      });
  }, [students, search, riskFilter, sortKey, sortAsc]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'StudentCode');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by StudentCode, YearLevel, Residency, or Program..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(['All', 'High Risk', 'Moderate Risk', 'Low Risk'] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setRiskFilter(level)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                riskFilter === level
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Student Roster ({filtered.length} shown)
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any row to inspect why the student was flagged
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('StudentCode')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    StudentCode <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => toggleSort('riskLevel')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    Risk Level <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('GPA')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    GPA <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('CGPA')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    CGPA <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('PctPass')}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                  >
                    PctPass <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="px-4 py-3">Recommended Retention Programs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => (
                <tr
                  key={s.StudentCode}
                  onClick={() => setSelectedStudent(s)}
                  className="cursor-pointer transition-colors hover:bg-emerald-50/50 dark:hover:bg-slate-800/50"
                >
                  <td className="px-4 py-3 font-mono text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                    {s.StudentCode}
                  </td>
                  <td className="px-4 py-3">
                    <RiskBadge risk={s.riskLevel} />
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                    {s.GPA.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                    {s.CGPA.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-900 dark:text-slate-100">
                    {s.PctPass.toFixed(1)}%
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {s.matchedPrograms.length > 0
                      ? s.matchedPrograms.map((m) => m.program).join(' · ')
                      : 'Routine advising only'}
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-500">
                    No matching de-identified student records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student Detail Drawer */}
      {selectedStudent && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs"
          onClick={() => setSelectedStudent(null)}
        >
          <aside
            className="h-full w-full max-w-lg overflow-y-auto border-l border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  De-identified Student Profile
                </p>
                <div className="mt-1 flex items-center gap-3">
                  <h3 className="font-mono text-xl font-bold text-slate-900 dark:text-slate-100">
                    {selectedStudent.StudentCode}
                  </h3>
                  <RiskBadge risk={selectedStudent.riskLevel} />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Close detail drawer"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-6">
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Why This Student Was Flagged
                </h4>
                <ul className="mt-2 space-y-2">
                  {selectedStudent.flagReasons.map((reason, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                    >
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Academic &amp; Baseline Indicators
                </h4>
                <dl className="mt-2 grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Semester GPA / CGPA</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {selectedStudent.GPA.toFixed(2)} / {selectedStudent.CGPA.toFixed(2)}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Pass Rate (PctPass)</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {selectedStudent.PctPass.toFixed(1)}%
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Enrolled / Earned Units</dt>
                    <dd className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {selectedStudent.EnrolledUnits} / {selectedStudent.EarnedUnits}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Year &amp; Curriculum</dt>
                    <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                      {selectedStudent.YearLevel} · {selectedStudent.Curriculum}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">StudentType / Gender</dt>
                    <dd className="mt-0.5 font-medium text-slate-900 dark:text-slate-100">
                      {selectedStudent.StudentType} · {selectedStudent.Gender}
                    </dd>
                  </div>
                  <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                    <dt className="text-xs text-slate-500 dark:text-slate-400">Scholarship / Residency</dt>
                    <dd className="mt-0.5 text-xs font-medium text-slate-900 dark:text-slate-100">
                      {selectedStudent.Scholarship} · {selectedStudent.Residency}
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Matched Retention Programs ({selectedStudent.matchedPrograms.length})
                </h4>
                {selectedStudent.matchedPrograms.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {selectedStudent.matchedPrograms.map((m) => (
                      <div
                        key={m.program}
                        className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 dark:border-emerald-900/60 dark:bg-emerald-950/30"
                      >
                        <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                          {m.program}
                        </p>
                        <p className="mt-0.5 text-xs text-emerald-800/90 dark:text-emerald-300/90">
                          Match trigger: {m.reason}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                    Low Risk student — no intensive retention interventions triggered.
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
