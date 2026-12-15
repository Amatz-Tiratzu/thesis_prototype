import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Cpu,
  Download,
  GraduationCap,
  HeartHandshake,
  Info,
  Menu,
  Moon,
  Sun,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { AboutModal } from './components/AboutModal';
import { AtRiskPage } from './components/AtRiskPage';
import { DashboardPage } from './components/DashboardPage';
import { ExportPage } from './components/ExportPage';
import { ModelLabPage } from './components/ModelLabPage';
import { RetentionProgramsPage } from './components/RetentionProgramsPage';
import { UploadQualityPage } from './components/UploadQualityPage';
import { CleanedStudentRecord, DatasetQualityReport, RiskThresholds } from './types/student';
import { loadSampleCohort, parseUploadedFile } from './utils/dataParser';
import { DEFAULT_THRESHOLDS, evaluateCohort } from './utils/riskAndPrograms';

type NavPageId =
  | 'upload'
  | 'dashboard'
  | 'at-risk'
  | 'model-lab'
  | 'retention'
  | 'export';

const NAV_ITEMS: Array<{ id: NavPageId; label: string; icon: typeof Upload }> = [
  { id: 'upload', label: 'Upload & Data Quality', icon: Upload },
  { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
  { id: 'at-risk', label: 'At-Risk Students', icon: Users },
  { id: 'model-lab', label: 'Model Lab', icon: Cpu },
  { id: 'retention', label: 'Retention Programs', icon: HeartHandshake },
  { id: 'export', label: 'Export', icon: Download },
];

export default function App() {
  const initialSample = useMemo(() => loadSampleCohort(), []);
  const [records, setRecords] = useState<CleanedStudentRecord[]>(initialSample.records);
  const [report, setReport] = useState<DatasetQualityReport>(initialSample.report);
  const [thresholds, setThresholds] = useState<RiskThresholds>(DEFAULT_THRESHOLDS);
  const [activePage, setActivePage] = useState<NavPageId>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  const evaluatedStudents = useMemo(
    () => evaluateCohort(records, thresholds),
    [records, thresholds]
  );

  const handleUploadFile = async (file: File) => {
    setIsParsing(true);
    setUploadError(null);
    try {
      const parsed = await parseUploadedFile(file);
      if (parsed.records.length === 0) {
        setUploadError('The uploaded file contains zero student rows.');
        return;
      }
      setRecords(parsed.records);
      setReport(parsed.report);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Unable to parse the selected CSV/Excel file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSample = () => {
    const sample = loadSampleCohort();
    setRecords(sample.records);
    setReport(sample.report);
    setUploadError(null);
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activePage) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
          <div className="flex items-center gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-800 text-amber-300">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                SKSU BSCS EWS
              </p>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                Academic Risk Prototype
              </p>
            </div>
          </div>

          <nav className="flex-1 space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActivePage(item.id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                      : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setAboutOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Info className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span>About Thesis &amp; Team</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {darkMode ? (
                <>
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span>Switch to Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-slate-600" />
                  <span>Switch to Dark Mode</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileNavOpen && (
          <div
            className="fixed inset-0 z-50 flex bg-slate-950/50 lg:hidden"
            onClick={() => setMobileNavOpen(false)}
          >
            <aside
              className="flex h-full w-64 flex-col bg-white p-4 dark:bg-slate-900"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  SKSU BSCS EWS
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <nav className="mt-3 flex-1 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActivePage(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium ${
                        isActive
                          ? 'bg-emerald-800 text-white dark:bg-emerald-600'
                          : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
              <div className="space-y-2 border-t border-slate-200 pt-3 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNavOpen(false);
                    setAboutOpen(true);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <Info className="h-4 w-4 text-amber-600" />
                  <span>About Thesis &amp; Team</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDarkMode(!darkMode)}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
                  <span>{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Menu className="h-5 w-5" />
              </button>
              <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-slate-100">
                SKSU BSCS Early-Warning System
              </h1>
              <span className="hidden text-xs text-slate-400 sm:inline" aria-hidden="true">
                /
              </span>
              <span className="hidden truncate text-sm font-medium text-emerald-800 sm:inline dark:text-emerald-400">
                {activeNav.label}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setDarkMode(!darkMode)}
                aria-label="Toggle color theme"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                {darkMode ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => setAboutOpen(true)}
                className="rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-900 whitespace-nowrap shrink-0 dark:bg-emerald-600 dark:hover:bg-emerald-500"
              >
                About
              </button>
            </div>
          </header>

          {/* Privacy Strip */}
          <div className="border-b border-slate-200 bg-slate-100/70 px-4 py-2 text-xs text-slate-600 sm:px-6 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
            <span>Files are processed in your browser and are not transmitted. Upload de-identified data only (RA 10173).</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-mono">{report.rowCount} students loaded ({report.sourceFormat})</span>
          </div>

          <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
            {activePage === 'upload' && (
              <UploadQualityPage
                report={report}
                students={evaluatedStudents}
                onUploadFile={handleUploadFile}
                onLoadSample={handleLoadSample}
                uploadError={uploadError}
                isParsing={isParsing}
              />
            )}
            {activePage === 'dashboard' && (
              <DashboardPage
                students={evaluatedStudents}
                thresholds={thresholds}
                onChangeThresholds={setThresholds}
              />
            )}
            {activePage === 'at-risk' && <AtRiskPage students={evaluatedStudents} />}
            {activePage === 'model-lab' && (
              <ModelLabPage students={evaluatedStudents} thresholds={thresholds} />
            )}
            {activePage === 'retention' && (
              <RetentionProgramsPage students={evaluatedStudents} />
            )}
            {activePage === 'export' && (
              <ExportPage students={evaluatedStudents} report={report} />
            )}
          </main>

          <footer className="border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 sm:px-6 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                Sultan Kudarat State University · Bachelor of Science in Computer Science · Thesis Prototype
              </span>
              <span>
                Prototype will be retrained on the full Registrar dataset · Researchers: Daniel G. Perez &amp; Gabriel Rolly G. Pillos · Adviser: Cyrus B. Rael, MIT
              </span>
            </div>
          </footer>
        </div>
      </div>

      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
