import { useEffect, useMemo, useState } from 'react';
import { Layers, Info } from 'lucide-react';
import { lookupR25CourseByCode } from './data/r25Curriculum';
import {
  comparePredictionVsReality,
  createEmptyCoursesFor,
  evaluateSemester,
} from './lib/vnrR25Math';
import {
  decodeSharePayload,
  encodeSharePayload,
  loadMidSemPredictions,
  loadSavedSemesters,
  loadWorkspaceState,
  saveMidSemPrediction,
  saveSavedSemesters,
  saveWorkspaceState,
} from './lib/urlShare';
import { TopControlBar } from './components/TopControlBar';
import { ScreenshotDropzone } from './components/ScreenshotDropzone';
import { CourseCalculatorTable } from './components/CourseCalculatorTable';
import { RoastVerdictCard } from './components/RoastVerdictCard';
import { CookedReceiptModal } from './components/CookedReceiptModal';
import { CgpaStackerDrawer } from './components/CgpaStackerDrawer';
import type {
  BranchCode,
  CalculatorMode,
  CourseEntry,
  EduprimeParseResponse,
  MidSemPredictionSnapshot,
  SavedSemesterRecord,
  Se2ProjectionMode,
  SemesterCode,
} from './types/r25';

function makeSemKey(branch: BranchCode, semester: SemesterCode): string {
  return `${branch}::${semester}`;
}

export default function App() {
  const [branch, setBranch] = useState<BranchCode>('CSE');
  const [semester, setSemester] = useState<SemesterCode>('1-1');
  const [mode, setMode] = useState<CalculatorMode>('CIE_PREDICTOR');
  const [se2Mode, setSe2Mode] = useState<Se2ProjectionMode>('MANUAL');
  const [coursesBySem, setCoursesBySem] = useState<Record<string, CourseEntry[]>>(() => ({
    'CSE::1-1': createEmptyCoursesFor('CSE', '1-1'),
  }));
  const [savedSemesters, setSavedSemesters] = useState<SavedSemesterRecord[]>([]);
  const [predictions, setPredictions] = useState<Record<string, MidSemPredictionSnapshot>>({});
  const [hydrated, setHydrated] = useState(false);

  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isStackerOpen, setIsStackerOpen] = useState(false);
  const [sharedBanner, setSharedBanner] = useState(false);
  const [predictionSavedBanner, setPredictionSavedBanner] = useState<string | null>(null);

  // Hydrate from URL ?share= or localStorage on initial mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shareParam = params.get('share');
    const storedStack = loadSavedSemesters();
    const storedPreds = loadMidSemPredictions();
    setSavedSemesters(storedStack);
    setPredictions(storedPreds);

    if (shareParam) {
      const decoded = decodeSharePayload(shareParam);
      if (decoded) {
        const key = makeSemKey(decoded.branch, decoded.semester);
        setBranch(decoded.branch);
        setSemester(decoded.semester);
        setMode(decoded.mode);
        setSe2Mode(decoded.se2Mode);
        setCoursesBySem({ [key]: decoded.courses });
        setSharedBanner(true);
        setHydrated(true);
        return;
      }
    }

    const savedState = loadWorkspaceState();
    if (savedState) {
      setBranch(savedState.branch);
      setSemester(savedState.semester);
      setMode(savedState.mode);
      setSe2Mode(savedState.se2Mode || 'MANUAL');
      setCoursesBySem(savedState.coursesBySem || {});
    }
    setHydrated(true);
  }, []);

  // Persist workspace to localStorage whenever state updates after hydration
  useEffect(() => {
    if (!hydrated || sharedBanner) return;
    saveWorkspaceState({
      branch,
      semester,
      mode,
      se2Mode,
      coursesBySem,
    });
  }, [branch, semester, mode, se2Mode, coursesBySem, hydrated, sharedBanner]);

  const activeKey = makeSemKey(branch, semester);
  const activeCourses = useMemo(() => {
    return coursesBySem[activeKey] ?? createEmptyCoursesFor(branch, semester);
  }, [coursesBySem, activeKey, branch, semester]);

  const setActiveCourses = (updater: (prev: CourseEntry[]) => CourseEntry[]) => {
    if (sharedBanner) setSharedBanner(false);
    setCoursesBySem((prev) => {
      const current = prev[activeKey] ?? createEmptyCoursesFor(branch, semester);
      return {
        ...prev,
        [activeKey]: updater(current),
      };
    });
  };

  const handleBranchChange = (nextBranch: BranchCode) => {
    if (sharedBanner) setSharedBanner(false);
    const nextKey = makeSemKey(nextBranch, semester);
    setBranch(nextBranch);
    setCoursesBySem((prev) =>
      prev[nextKey]
        ? prev
        : { ...prev, [nextKey]: createEmptyCoursesFor(nextBranch, semester) }
    );
  };

  const handleSemesterChange = (nextSemester: SemesterCode) => {
    if (sharedBanner) setSharedBanner(false);
    const nextKey = makeSemKey(branch, nextSemester);
    setSemester(nextSemester);
    setCoursesBySem((prev) =>
      prev[nextKey]
        ? prev
        : { ...prev, [nextKey]: createEmptyCoursesFor(branch, nextSemester) }
    );
  };

  const evaluation = useMemo(() => {
    return evaluateSemester(activeCourses, mode, se2Mode);
  }, [activeCourses, mode, se2Mode]);

  const predictionDiffs = useMemo(() => {
    if (mode !== 'SEM_RESULT') return [];
    const snap = predictions[activeKey] || null;
    return comparePredictionVsReality(snap, activeCourses);
  }, [mode, predictions, activeKey, activeCourses]);

  const handleUpdateCourse = (id: string, patch: Partial<CourseEntry>) => {
    setActiveCourses((prev) =>
      prev.map((course) => (course.id === id ? { ...course, ...patch } : course))
    );
  };

  const handleAddCustomCourse = (custom: {
    courseCode: string;
    courseTitle: string;
    credits: number;
    isLab: boolean;
  }) => {
    setActiveCourses((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        courseCode: custom.courseCode,
        courseTitle: custom.courseTitle,
        credits: custom.credits,
        isLab: custom.isLab,
        se1: '',
        se2: '',
        ca1: '',
        ca2: '',
        ela: '',
        directCie40: '',
        seeMarks: '',
        actualGrade: '',
        attendancePct: '',
        simulatedClearGrade: '',
        isCustom: true,
      },
    ]);
  };

  const handleRemoveCourse = (id: string) => {
    setActiveCourses((prev) => prev.filter((c) => c.id !== id));
  };

  const handleResetSemester = () => {
    if (sharedBanner) setSharedBanner(false);
    setCoursesBySem((prev) => ({
      ...prev,
      [activeKey]: createEmptyCoursesFor(branch, semester),
    }));
  };

  const handleFillPassFloor = () => {
    setActiveCourses((prev) =>
      prev.map((c) =>
        c.credits === 0 || c.evalScheme === 'AUDIT'
          ? c
          : {
              ...c,
              seeMarks: c.seeMarks === '' ? 21 : c.seeMarks,
            }
      )
    );
  };

  const handleSaveMidSemPrediction = () => {
    const snapshot: MidSemPredictionSnapshot = {
      key: activeKey,
      branch,
      semester,
      savedAt: new Date().toISOString(),
      courses: evaluation.evaluatedCourses
        .filter((ev) => ev.course.credits > 0 && ev.course.evalScheme !== 'AUDIT')
        .map((ev) => {
          const aPlus = ev.clutchTargets.find((t) => t.grade === 'A+');
          const oTarget = ev.clutchTargets.find((t) => t.grade === 'O');
          return {
            courseCode: ev.course.courseCode,
            courseTitle: ev.course.courseTitle,
            credits: ev.course.credits,
            cie40: ev.cie40,
            projectedSee: ev.see60,
            projectedGrade: ev.grade ?? 'A',
            neededForAPlus: aPlus ? aPlus.requiredSee : 40,
            neededForO: oTarget ? oTarget.requiredSee : 50,
          };
        }),
    };
    saveMidSemPrediction(snapshot);
    setPredictions((prev) => ({ ...prev, [activeKey]: snapshot }));
    setPredictionSavedBanner(
      `Saved ${branch} Sem ${semester} Mid-Sem Prediction. Switch to Sem Result Card later to view your Prediction vs. Reality diff.`
    );
    window.setTimeout(() => setPredictionSavedBanner(null), 4000);
  };

  const handleParsedEduprime = (result: EduprimeParseResponse) => {
    if (sharedBanner) setSharedBanner(false);
    const targetBranch =
      result.detectedBranch !== 'UNKNOWN' ? result.detectedBranch : branch;
    const targetSem =
      result.detectedSemester !== 'UNKNOWN' ? result.detectedSemester : semester;
    const targetMode: CalculatorMode =
      result.screenshotType === 'SEMESTER_RESULT'
        ? 'SEM_RESULT'
        : 'CIE_PREDICTOR';

    const mappedCourses: CourseEntry[] = result.courses.map((parsed, idx) => {
      const ref = lookupR25CourseByCode(parsed.courseCode);
      const credits = parsed.credits ?? ref?.credits ?? 3;
      const isLab = parsed.isLab ?? ref?.isLab ?? false;
      return {
        id: `vision-${targetBranch}-${targetSem}-${parsed.courseCode}-${idx}`,
        courseCode: parsed.courseCode,
        courseTitle: ref?.courseTitle || parsed.courseTitle,
        credits,
        isLab,
        evalScheme: ref?.evalScheme ?? (credits === 0 ? 'AUDIT' : isLab ? 'LAB' : 'THEORY'),
        se1: parsed.se1 ?? '',
        se2: parsed.se2 ?? '',
        ca1: parsed.ca1 ?? '',
        ca2: parsed.ca2 ?? '',
        ela: parsed.ela ?? '',
        directCie40: parsed.directCie40 ?? '',
        seeMarks: '',
        actualGrade: parsed.actualGrade ?? '',
        attendancePct: '',
        simulatedClearGrade: '',
        confidence: parsed.confidence,
      };
    });

    const targetKey = makeSemKey(targetBranch, targetSem);
    setBranch(targetBranch);
    setSemester(targetSem);
    setMode(targetMode);
    setCoursesBySem((prev) => ({
      ...prev,
      [targetKey]: mappedCourses,
    }));
  };

  const handleSaveCurrentToStacker = () => {
    if (!evaluation.hasAnyActiveInput) return;
    const newRecord: SavedSemesterRecord = {
      key: activeKey,
      branch,
      semester,
      mode,
      courses: activeCourses,
      sgpa: evaluation.sgpa,
      credits: evaluation.attemptedCredits,
      earnedCredits: evaluation.earnedCredits,
      backlogCount: evaluation.backlogCount,
      updatedAt: new Date().toISOString(),
    };
    setSavedSemesters((prev) => {
      const filtered = prev.filter((item) => item.key !== activeKey);
      const next = [...filtered, newRecord].sort((a, b) =>
        a.semester.localeCompare(b.semester)
      );
      saveSavedSemesters(next);
      return next;
    });
  };

  const handleAddManualSemester = (manual: {
    branch: BranchCode;
    semester: SemesterCode;
    sgpa: number;
    credits: number;
    backlogCount: number;
  }) => {
    const key = makeSemKey(manual.branch, manual.semester);
    const newRecord: SavedSemesterRecord = {
      key,
      branch: manual.branch,
      semester: manual.semester,
      mode: 'SEM_RESULT',
      courses: [],
      sgpa: manual.sgpa,
      credits: manual.credits,
      earnedCredits: manual.backlogCount > 0 ? Math.max(0, manual.credits - 3) : manual.credits,
      backlogCount: manual.backlogCount,
      updatedAt: new Date().toISOString(),
    };
    setSavedSemesters((prev) => {
      const filtered = prev.filter((item) => item.key !== key);
      const next = [...filtered, newRecord].sort((a, b) =>
        a.semester.localeCompare(b.semester)
      );
      saveSavedSemesters(next);
      return next;
    });
  };

  const handleDeleteSavedSemester = (key: string) => {
    setSavedSemesters((prev) => {
      const next = prev.filter((item) => item.key !== key);
      saveSavedSemesters(next);
      return next;
    });
  };

  const handleLoadSemesterIntoWorkspace = (record: SavedSemesterRecord) => {
    setBranch(record.branch);
    setSemester(record.semester);
    setMode(record.mode);
    if (record.courses.length > 0) {
      setCoursesBySem((prev) => ({
        ...prev,
        [record.key]: record.courses,
      }));
    }
  };

  const handleCopyShareLink = async (): Promise<boolean> => {
    try {
      const encoded = encodeSharePayload(
        branch,
        semester,
        mode,
        se2Mode,
        activeCourses
      );
      const url = `${window.location.origin}${window.location.pathname}?share=${encoded}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        window.history.replaceState(null, '', `?share=${encoded}`);
      }
      return true;
    } catch {
      return false;
    }
  };

  return (
    <div id="top" className="min-h-screen bg-[#0D0D0D] text-white flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="border-b-2 border-[#2E2E2E] bg-[#0D0D0D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            CookedOrCooking
          </a>

          <nav
            aria-label="Primary sections"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#A1A1AA]"
          >
            <a
              href="#dropzone"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Vision Dropzone
            </a>
            <a
              href="#calculator"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              R25 Calculator
            </a>
            <a
              href="#verdict"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Verdict
            </a>
            <a
              href="#r25-rules"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              R25 Rules
            </a>
          </nav>

          <button
            type="button"
            onClick={() => setIsStackerOpen(true)}
            className="h-9 px-3.5 bg-[#FF4B26] text-black hover:bg-[#ff603f] text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              CGPA Stacker{savedSemesters.length > 0 ? ` (${savedSemesters.length})` : ''}
            </span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Hero Header */}
        <section aria-label="Introduction" className="space-y-2">
          <div className="text-xs font-semibold text-[#FF4B26] tracking-wide">
            VNR VJIET R25 Edition · 9PointerOrNothing
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white text-balance max-w-3xl leading-[1.12]">
            Know if you&apos;re cooking or cooked before Eduprime drops the bomb.
          </h1>
          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-4xl">
            40 CIE + 60 SEE engine · 21/60 external floor · 17 B.Tech R25 branches · Instant SGPA &amp; placement filter check
          </p>
        </section>

        {sharedBanner && (
          <div
            role="status"
            className="px-4 py-3 bg-[#161616] border-2 border-[#FF4B26] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 text-white">
              <Info className="w-4 h-4 text-[#FF4B26] shrink-0" aria-hidden="true" />
              <span>
                Viewing a shared marks receipt. Edit any field to save into your own browser workspace.
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setSharedBanner(false);
                window.history.replaceState(null, '', window.location.pathname);
              }}
              className="text-xs font-bold text-[#FF4B26] hover:underline self-start sm:self-auto cursor-pointer"
            >
              Exit Shared Mode
            </button>
          </div>
        )}

        {/* Branch / Sem / Mode Control Bar */}
        <TopControlBar
          branch={branch}
          semester={semester}
          mode={mode}
          se2Mode={se2Mode}
          onBranchChange={handleBranchChange}
          onSemesterChange={handleSemesterChange}
          onModeChange={setMode}
          onSe2ModeChange={setSe2Mode}
          onFillPassFloor={handleFillPassFloor}
          onSavePrediction={handleSaveMidSemPrediction}
          onResetSemester={handleResetSemester}
          predictionSavedBanner={predictionSavedBanner}
        />

        {/* Dual Eduprime Screenshot Vision Dropzone */}
        <ScreenshotDropzone onParsedSuccess={handleParsedEduprime} />

        {/* Live Roast Verdict & SGPA Hero */}
        <RoastVerdictCard
          branch={branch}
          semester={semester}
          mode={mode}
          evaluation={evaluation}
          predictionDiffs={predictionDiffs}
          onSaveToStacker={() => {
            handleSaveCurrentToStacker();
            setIsStackerOpen(true);
          }}
          onOpenReceipt={() => setIsReceiptOpen(true)}
          onCopyShareLink={handleCopyShareLink}
        />

        {/* Course Calculator Table & Clutch Mode Matrix */}
        <CourseCalculatorTable
          semester={semester}
          mode={mode}
          se2Mode={se2Mode}
          evaluatedCourses={evaluation.evaluatedCourses}
          onUpdateCourse={handleUpdateCourse}
          onAddCustomCourse={handleAddCustomCourse}
          onRemoveCourse={handleRemoveCourse}
        />

        {/* VNR VJIET R25 Academic Regulations Quick Reference */}
        <section
          id="r25-rules"
          aria-label="VNR VJIET R25 Rules Reference"
          className="bg-[#161616] border-2 border-[#2E2E2E] p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-6"
        >
          <div className="lg:col-span-5 space-y-2.5">
            <h2 className="font-display text-lg font-bold text-white">
              VNR VJIET R25 Math Rules
            </h2>
            <ul className="space-y-2 text-xs text-[#A1A1AA]">
              <li>
                <strong className="text-white">Theory CIE (40 Marks):</strong>{' '}
                <span className="font-mono">((SE-1 + SE-2) / 2) + ((CA-1 + CA-2) / 2) + ELA</span>, capped at 40.
              </li>
              <li>
                <strong className="text-white">Lab / Drawing / Design CIE (40 Marks):</strong> Labs use D-D (10) + PE (10) + LR (10) + CP (10); Engineering Drawing/Graphics uses D-D (10) + SE (20) + CP (10); 0-credit mandatory audit courses (Induction, EVS, Happiness) are excluded from SGPA.
              </li>
              <li>
                <strong className="text-white">Dual Passing Cutoff:</strong> Must score at least{' '}
                <span className="font-mono text-white">21 / 60</span> (35%) in SEE AND{' '}
                <span className="font-mono text-white">40 / 100</span> overall aggregate. Failing either results in <span className="font-mono text-[#FF4B26]">F</span>.
              </li>
              <li>
                <strong className="text-white">Clutch Mode Required SEE:</strong>{' '}
                <span className="font-mono">max(21, ceil(Target - CIE_40))</span>. Anything above 60 is locked out.
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs border-2 border-[#2E2E2E]">
              <thead>
                <tr className="bg-[#0D0D0D] border-b-2 border-[#2E2E2E] text-[#A1A1AA]">
                  <th className="py-2 px-3">Total /100</th>
                  <th className="py-2 px-3">Grade</th>
                  <th className="py-2 px-3 text-right">Points</th>
                  <th className="py-2 px-3">Classification</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2E2E2E] font-mono tabular-nums">
                <tr>
                  <td className="py-1.5 px-3">90 – 100</td>
                  <td className="py-1.5 px-3 font-bold text-[#22C55E]">O</td>
                  <td className="py-1.5 px-3 text-right">10</td>
                  <td className="py-1.5 px-3 font-sans text-[#A1A1AA]">Academic Weapon — Curve Ruiner</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-3">80 – 89</td>
                  <td className="py-1.5 px-3 font-bold text-[#22C55E]">A+</td>
                  <td className="py-1.5 px-3 text-right">9</td>
                  <td className="py-1.5 px-3 font-sans text-[#A1A1AA]">9-Pointer Safe — Minimal Aura Loss</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-3">70 – 79</td>
                  <td className="py-1.5 px-3 font-bold text-[#F59E0B]">A</td>
                  <td className="py-1.5 px-3 text-right">8</td>
                  <td className="py-1.5 px-3 font-sans text-[#A1A1AA]">Danger Zone — The 8.9 CGPA Trap</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-3">60 – 69</td>
                  <td className="py-1.5 px-3 font-bold text-[#F59E0B]">B+</td>
                  <td className="py-1.5 px-3 text-right">7</td>
                  <td className="py-1.5 px-3 font-sans text-[#A1A1AA]">Aggressively Mid — Backbench Survivor</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-3">50 – 59</td>
                  <td className="py-1.5 px-3 font-bold text-white">B</td>
                  <td className="py-1.5 px-3 text-right">6</td>
                  <td className="py-1.5 px-3 font-sans text-[#A1A1AA]">Barely Breathing — Lock In Next Sem</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-3">40 – 49</td>
                  <td className="py-1.5 px-3 font-bold text-white">C</td>
                  <td className="py-1.5 px-3 text-right">5</td>
                  <td className="py-1.5 px-3 font-sans text-[#A1A1AA]">Borderline Pass — Pure Luck</td>
                </tr>
                <tr>
                  <td className="py-1.5 px-3">&lt; 40 or SEE &lt; 21</td>
                  <td className="py-1.5 px-3 font-bold text-[#FF4B26]">F / Ab</td>
                  <td className="py-1.5 px-3 text-right">0</td>
                  <td className="py-1.5 px-3 font-sans text-[#FF4B26]">COOKED — Supply Exam Arc</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </main>

      <footer className="border-t-2 border-[#2E2E2E] py-4 px-4 sm:px-6 text-xs text-[#A1A1AA]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>CookedOrCooking · 9PointerOrNothing · VNR VJIET R25 Edition</span>
          <span>Marks saved locally in browser · Screenshots parsed in memory only</span>
        </div>
      </footer>

      <CookedReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        branch={branch}
        semester={semester}
        mode={mode}
        evaluation={evaluation}
      />

      <CgpaStackerDrawer
        isOpen={isStackerOpen}
        onClose={() => setIsStackerOpen(false)}
        currentBranch={branch}
        currentSemester={semester}
        currentSgpa={evaluation.sgpa}
        currentHasInput={evaluation.hasAnyActiveInput}
        savedSemesters={savedSemesters}
        onSaveCurrentSemester={handleSaveCurrentToStacker}
        onAddManualSemester={handleAddManualSemester}
        onDeleteSemester={handleDeleteSavedSemester}
        onLoadSemesterIntoWorkspace={handleLoadSemesterIntoWorkspace}
      />
    </div>
  );
}
