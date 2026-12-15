import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import { EvaluatedStudent, RiskThresholds } from '../types/student';
import { DEFAULT_THRESHOLDS } from '../utils/riskAndPrograms';

interface DashboardPageProps {
  students: EvaluatedStudent[];
  thresholds: RiskThresholds;
  onChangeThresholds: (next: RiskThresholds) => void;
}

const RISK_COLORS: Record<string, string> = {
  'High Risk': '#DC2626',
  'Moderate Risk': '#D97706',
  'Low Risk': '#16A34A',
};

interface GroupedRiskRow {
  label: string;
  fullLabel: string;
  'High Risk': number;
  'Moderate Risk': number;
  'Low Risk': number;
  total: number;
  atRiskCount: number;
  sharePct: string;
}

function groupRiskByField(
  students: EvaluatedStudent[],
  field: keyof EvaluatedStudent,
  maxLabelLength = 34
): GroupedRiskRow[] {
  const map = new Map<string, GroupedRiskRow>();
  for (const s of students) {
    const rawVal = String(s[field] || 'Unknown').trim() || 'Unknown';
    const label =
      rawVal.length > maxLabelLength
        ? `${rawVal.slice(0, maxLabelLength - 1)}…`
        : rawVal;
    const entry = map.get(rawVal) ?? {
      label,
      fullLabel: rawVal,
      'High Risk': 0,
      'Moderate Risk': 0,
      'Low Risk': 0,
      total: 0,
      atRiskCount: 0,
      sharePct: '0.0%',
    };
    entry[s.riskLevel] += 1;
    entry.total += 1;
    if (s.riskLevel !== 'Low Risk') {
      entry.atRiskCount += 1;
    }
    map.set(rawVal, entry);
  }
  const totalCohort = students.length || 1;
  return Array.from(map.values())
    .map((row) => ({
      ...row,
      sharePct: `${((row.total / totalCohort) * 100).toFixed(1)}%`,
    }))
    .sort((a, b) => b.total - a.total);
}

const CHART_TOOLTIP_STYLE = {
  borderRadius: '10px',
  border: '1px solid rgba(148, 163, 184, 0.35)',
  fontSize: '13px',
  fontWeight: 500,
};

export const DashboardPage: React.FC<DashboardPageProps> = ({
  students,
  thresholds,
  onChangeThresholds,
}) => {
  const total = students.length;
  const highCount = students.filter((s) => s.riskLevel === 'High Risk').length;
  const modCount = students.filter((s) => s.riskLevel === 'Moderate Risk').length;
  const lowCount = students.filter((s) => s.riskLevel === 'Low Risk').length;

  const pct = (n: number) => (total > 0 ? ((n / total) * 100).toFixed(1) : '0.0');

  const donutData = useMemo(
    () => [
      { name: 'High Risk', value: highCount, color: RISK_COLORS['High Risk'] },
      { name: 'Moderate Risk', value: modCount, color: RISK_COLORS['Moderate Risk'] },
      { name: 'Low Risk', value: lowCount, color: RISK_COLORS['Low Risk'] },
    ],
    [highCount, modCount, lowCount]
  );

  const gpaHistogram = useMemo(() => {
    const bins = [
      { range: '1.00–1.50', min: 1.0, max: 1.5 },
      { range: '1.51–1.75', min: 1.5001, max: 1.75 },
      { range: '1.76–2.00', min: 1.7501, max: 2.0 },
      { range: '2.01–2.25', min: 2.0001, max: 2.25 },
      { range: '2.26–2.50', min: 2.2501, max: 2.5 },
      { range: '2.51–3.00', min: 2.5001, max: 3.0 },
      { range: '> 3.00 (Fail)', min: 3.0001, max: 5.5 },
    ];
    return bins.map((b) => {
      const inBin = students.filter((s) => s.GPA >= b.min && s.GPA <= b.max);
      return {
        range: b.range,
        'Low Risk': inBin.filter((s) => s.riskLevel === 'Low Risk').length,
        'Moderate Risk': inBin.filter((s) => s.riskLevel === 'Moderate Risk').length,
        'High Risk': inBin.filter((s) => s.riskLevel === 'High Risk').length,
        total: inBin.length,
      };
    });
  }, [students]);

  const byGender = useMemo(() => groupRiskByField(students, 'Gender', 20), [students]);
  const byYear = useMemo(() => groupRiskByField(students, 'YearLevel', 20), [students]);
  const byCurriculum = useMemo(() => groupRiskByField(students, 'Curriculum', 20), [students]);
  const byScholarship = useMemo(() => groupRiskByField(students, 'Scholarship', 36), [students]);
  const byResidency = useMemo(() => groupRiskByField(students, 'Residency', 36), [students]);

  const residencyStats = useMemo(() => {
    const inSK = students.filter((s) => s.Residency.toLowerCase().includes('sultan kudarat')).length;
    const unknown = students.filter((s) => s.Residency === 'Unknown').length;
    const outsideSK = Math.max(0, students.length - inSK - unknown);
    return { inSK, outsideSK, unknown };
  }, [students]);

  const verticalCharts = [
    { title: 'Risk by Gender', subtitle: 'Student distribution by biological sex', data: byGender },
    { title: 'Risk by Year Level', subtitle: 'Standing across BSCS year levels', data: byYear },
    { title: 'Risk by Curriculum', subtitle: '2018 vs 2023 curriculum cohorts', data: byCurriculum },
  ];

  return (
    <div className="space-y-6">
      {/* Threshold Sliders */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-5 w-5 text-emerald-700 dark:text-emerald-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Academic Risk Threshold Controls (SKSU Scale: 1.00 best · 3.00 lowest pass · 5.00 fail)
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                High Risk triggers on PctPass &lt; 100%, GPA &gt; {thresholds.highGpa.toFixed(2)}, or CGPA &gt; {thresholds.highGpa.toFixed(2)}. Moderate Risk triggers above {thresholds.modGpa.toFixed(2)}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onChangeThresholds(DEFAULT_THRESHOLDS)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Defaults (2.50 / 2.00)
          </button>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <div>
            <div className="flex items-center justify-between text-sm font-medium">
              <span className="text-slate-700 dark:text-slate-300">High Risk GPA / CGPA Cutoff</span>
              <span className="font-mono text-base font-bold text-red-600 dark:text-red-400">
                &gt; {thresholds.highGpa.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={1.75}
              max={3.5}
              step={0.05}
              value={thresholds.highGpa}
              onChange={(e) => {
                const nextHigh = Number(e.target.value);
                onChangeThresholds({
                  highGpa: nextHigh,
                  modGpa: Math.min(thresholds.modGpa, nextHigh),
                });
              }}
              className="mt-2 w-full accent-red-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-sm font-medium">
              <span className="text-slate-700 dark:text-slate-300">Moderate Risk GPA / CGPA Cutoff</span>
              <span className="font-mono text-base font-bold text-amber-600 dark:text-amber-400">
                &gt; {thresholds.modGpa.toFixed(2)}
              </span>
            </div>
            <input
              type="range"
              min={1.25}
              max={thresholds.highGpa}
              step={0.05}
              value={thresholds.modGpa}
              onChange={(e) =>
                onChangeThresholds({
                  ...thresholds,
                  modGpa: Number(e.target.value),
                })
              }
              className="mt-2 w-full accent-amber-600"
            />
          </div>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">Total Students</p>
          <p className="mt-2 font-mono text-4xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
            {total}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">De-identified BSCS cohort</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-red-700 dark:text-red-400">High Risk</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-4xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {pct(highCount)}%
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-slate-500 dark:text-slate-400">
              ({highCount})
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Immediate intervention priority</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-amber-700 dark:text-amber-400">Moderate Risk</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-4xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {pct(modCount)}%
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-slate-500 dark:text-slate-400">
              ({modCount})
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Proactive advising &amp; study groups</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">Low Risk</p>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="font-mono text-4xl font-bold tabular-nums text-slate-900 dark:text-slate-100">
              {pct(lowCount)}%
            </span>
            <span className="font-mono text-base font-semibold tabular-nums text-slate-500 dark:text-slate-400">
              ({lowCount})
            </span>
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">Good academic standing</p>
        </div>
      </div>

      {/* Primary Elevated Charts: Donut + GPA Histogram */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Academic Risk Level Distribution
          </h3>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Share of students across risk tiers ({total} total)
          </p>
          <div className="mt-4 h-80 sm:h-96">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={donutData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={74}
                  outerRadius={116}
                  paddingAngle={3}
                  label={({ name, value }) => `${value} (${pct(Number(value ?? 0))}%)`}
                  labelLine={{ strokeWidth: 1.5 }}
                >
                  {donutData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  formatter={(value) => {
                    const num = Number(value ?? 0);
                    return [`${num} students (${pct(num)}%)`, 'Count'];
                  }}
                />
                <Legend
                  verticalAlign="bottom"
                  height={40}
                  wrapperStyle={{ fontSize: '13px', fontWeight: 500 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg lg:col-span-3 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Semester GPA Histogram by Risk Tier
          </h3>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            1.00 highest grade · 3.00 lowest pass · &gt; 3.00 failing range (numbers above bars show bin totals)
          </p>
          <div className="mt-4 h-80 sm:h-96">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={gpaHistogram} margin={{ top: 24, right: 16, left: -4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis dataKey="range" tick={{ fontSize: 13, fontWeight: 500 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 13, fontWeight: 500 }} />
                <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '13px', fontWeight: 500, paddingTop: '8px' }} />
                <Bar dataKey="Low Risk" stackId="a" fill="#16A34A" />
                <Bar dataKey="Moderate Risk" stackId="a" fill="#D97706" />
                <Bar dataKey="High Risk" stackId="a" fill="#DC2626">
                  <LabelList
                    dataKey="total"
                    position="top"
                    style={{ fontSize: 13, fill: '#475569', fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Demographic & Academic Breakdown Bars */}
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {verticalCharts.map((chart) => (
          <div
            key={chart.title}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              {chart.title}
            </h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {chart.subtitle}
            </p>
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart.data} margin={{ top: 24, right: 12, left: -8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 13, fontWeight: 500 }} interval={0} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 13, fontWeight: 500 }} />
                  <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                  <Legend wrapperStyle={{ fontSize: '13px', fontWeight: 500, paddingTop: '6px' }} />
                  <Bar dataKey="Low Risk" stackId="r" fill="#16A34A" barSize={44} />
                  <Bar dataKey="Moderate Risk" stackId="r" fill="#D97706" barSize={44} />
                  <Bar dataKey="High Risk" stackId="r" fill="#DC2626" barSize={44}>
                    <LabelList
                      dataKey="total"
                      position="top"
                      style={{ fontSize: 13, fill: '#475569', fontWeight: 700 }}
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))}
      </div>

      {/* Scholarship (Elevated Horizontal) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Risk by Scholarship
            </h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Financial aid distribution across risk tiers (students without a scholarship in High Risk qualify for Financial Aid Screening)
            </p>
          </div>
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-5">
          <div className="h-72 lg:col-span-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byScholarship}
                layout="vertical"
                margin={{ top: 8, right: 24, left: 12, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 13, fontWeight: 500 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={215}
                  tick={{ fontSize: 13, fontWeight: 500 }}
                  interval={0}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelFormatter={(_, payload) =>
                    String(payload?.[0]?.payload?.fullLabel ?? '')
                  }
                />
                <Legend wrapperStyle={{ fontSize: '13px', fontWeight: 500 }} />
                <Bar dataKey="Low Risk" stackId="s" fill="#16A34A" barSize={28} />
                <Bar dataKey="Moderate Risk" stackId="s" fill="#D97706" barSize={28} />
                <Bar dataKey="High Risk" stackId="s" fill="#DC2626" barSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-2">Scholarship</th>
                  <th className="py-2 text-right">Students</th>
                  <th className="py-2 text-right">At-Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {byScholarship.map((row) => (
                  <tr key={row.fullLabel}>
                    <td className="py-2.5 pr-3 font-medium text-slate-800 dark:text-slate-200">
                      {row.fullLabel}
                    </td>
                    <td className="py-2.5 text-right font-mono text-sm font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                      {row.total} ({row.sharePct})
                    </td>
                    <td className="py-2.5 text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {row.atRiskCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Risk by Residency (Full-Width Elevated Spotlight Card) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-md transition-shadow hover:shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Risk by Residency (Province)
            </h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Sultan Kudarat: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{residencyStats.inSK}</span> · Outside Sultan Kudarat: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{residencyStats.outsideSK}</span> · Unknown: <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">{residencyStats.unknown}</span>
            </p>
          </div>
          <span className="text-sm font-medium text-amber-700 dark:text-amber-400">
            Outside SK &amp; Unknown qualify for Community Support
          </span>
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-5">
          <div className="h-80 sm:h-96 lg:col-span-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={byResidency}
                layout="vertical"
                margin={{ top: 8, right: 28, left: 14, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 13, fontWeight: 500 }} />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={175}
                  tick={{ fontSize: 14, fontWeight: 600 }}
                  interval={0}
                />
                <Tooltip
                  contentStyle={CHART_TOOLTIP_STYLE}
                  labelFormatter={(_, payload) =>
                    String(payload?.[0]?.payload?.fullLabel ?? '')
                  }
                />
                <Legend wrapperStyle={{ fontSize: '13px', fontWeight: 500, paddingTop: '8px' }} />
                <Bar dataKey="Low Risk" stackId="res" fill="#16A34A" barSize={30} />
                <Bar dataKey="Moderate Risk" stackId="res" fill="#D97706" barSize={30} />
                <Bar dataKey="High Risk" stackId="res" fill="#DC2626" barSize={30} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex flex-col justify-center lg:col-span-2">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <tr>
                  <th className="py-2.5">Province</th>
                  <th className="py-2.5 text-right">Students</th>
                  <th className="py-2.5 text-right">Low</th>
                  <th className="py-2.5 text-right">Mod</th>
                  <th className="py-2.5 text-right">High</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {byResidency.map((row) => (
                  <tr key={row.fullLabel}>
                    <td className="py-3 pr-2 font-semibold text-slate-900 dark:text-slate-100">
                      {row.fullLabel}
                    </td>
                    <td className="py-3 text-right font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {row.total} <span className="text-xs font-normal text-slate-500">({row.sharePct})</span>
                    </td>
                    <td className="py-3 text-right font-mono text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {row['Low Risk']}
                    </td>
                    <td className="py-3 text-right font-mono text-sm font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                      {row['Moderate Risk']}
                    </td>
                    <td className="py-3 text-right font-mono text-sm font-semibold tabular-nums text-red-600 dark:text-red-400">
                      {row['High Risk']}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
