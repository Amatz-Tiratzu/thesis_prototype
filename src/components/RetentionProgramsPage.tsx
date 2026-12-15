import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ChevronDown, ChevronUp, Users } from 'lucide-react';
import { EvaluatedStudent } from '../types/student';
import { summarizeRetentionPrograms } from '../utils/riskAndPrograms';

interface RetentionProgramsPageProps {
  students: EvaluatedStudent[];
}

export const RetentionProgramsPage: React.FC<RetentionProgramsPageProps> = ({
  students,
}) => {
  const summaries = useMemo(() => summarizeRetentionPrograms(students), [students]);
  const [expandedProgram, setExpandedProgram] = useState<string | null>(
    'Adviser Check-ins'
  );

  const atRiskTotal = students.filter((s) => s.riskLevel !== 'Low Risk').length;

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Student Demand Across Retention Programs
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Matched across {atRiskTotal} Moderate &amp; High Risk BSCS students (students may qualify for multiple interventions)
          </p>
          <div className="mt-4 h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={summaries}
                layout="vertical"
                margin={{ top: 8, right: 44, left: 20, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 13, fontWeight: 500 }} />
                <YAxis
                  type="category"
                  dataKey="program"
                  width={220}
                  tick={{ fontSize: 13, fontWeight: 600 }}
                  interval={0}
                />
                <Tooltip contentStyle={{ borderRadius: '10px', fontSize: '13px', fontWeight: 500 }} />
                <Bar dataKey="count" name="Matched Students" fill="#B45309" radius={[0, 6, 6, 0]} barSize={24}>
                  <LabelList
                    dataKey="count"
                    position="right"
                    style={{ fontSize: 13, fill: '#475569', fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Matching Policy Summary
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Low Risk students receive routine advising only. Moderate and High Risk students are matched deterministically based on record triggers:
          </p>
          <ul className="mt-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Academic Recovery &amp; Tutoring:</span> failed subject or PctPass &lt; 100%
            </li>
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Peer Study Groups:</span> Semester GPA &gt; 2.00
            </li>
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Adviser Check-ins:</span> any Moderate or High Risk student
            </li>
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Course Load Review:</span> high EnrolledUnits (&ge; 20) with weak GPA/CGPA
            </li>
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Progress Recovery Advising:</span> low EarnedUnits for YearLevel
            </li>
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Transition Mentoring:</span> StudentType is New or Transferee
            </li>
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Community Support:</span> Unknown residency or outside Sultan Kudarat
            </li>
            <li>
              <span className="font-semibold text-slate-900 dark:text-slate-100">Financial Aid Screening:</span> no scholarship with High Risk
            </li>
          </ul>
        </div>
      </div>

      {/* Program Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {summaries.map((item) => {
          const isOpen = expandedProgram === item.program;
          return (
            <div
              key={item.program}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                    {item.program}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                  <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                    Trigger rule: <span className="font-medium text-slate-700 dark:text-slate-300">{item.criteria}</span>
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-mono text-2xl font-bold tabular-nums text-emerald-800 dark:text-emerald-400">
                    {item.count}
                  </span>
                  <p className="text-xs text-slate-500 dark:text-slate-400">matched</p>
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedProgram(isOpen ? null : item.program)
                  }
                  className="inline-flex w-full items-center justify-between text-xs font-medium text-emerald-800 hover:text-emerald-950 dark:text-emerald-400 dark:hover:text-emerald-300"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" />
                    {isOpen ? 'Hide matched StudentCodes' : `View matched StudentCodes (${item.count})`}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                {isOpen && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.studentCodes.length > 0 ? (
                      item.studentCodes.map((code) => (
                        <span
                          key={code}
                          className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                        >
                          {code}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        No students currently matched to this program.
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
