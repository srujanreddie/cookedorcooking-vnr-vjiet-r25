import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, UploadCloud, Target } from 'lucide-react';
import { VNR_R25_BRANCHES, VNR_R25_SEMESTERS } from '../data/r25Curriculum';
import {
  computeCumulativeCgpa,
  solveReverseTargetCgpa,
} from '../lib/vnrR25Math';
import type {
  BranchCode,
  SavedSemesterRecord,
  SemesterCode,
} from '../types/r25';

interface CgpaStackerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentBranch: BranchCode;
  currentSemester: SemesterCode;
  currentSgpa: number;
  currentHasInput: boolean;
  savedSemesters: SavedSemesterRecord[];
  onSaveCurrentSemester: () => void;
  onAddManualSemester: (record: {
    branch: BranchCode;
    semester: SemesterCode;
    sgpa: number;
    credits: number;
    backlogCount: number;
  }) => void;
  onDeleteSemester: (key: string) => void;
  onLoadSemesterIntoWorkspace: (record: SavedSemesterRecord) => void;
}

export const CgpaStackerDrawer: React.FC<CgpaStackerDrawerProps> = ({
  isOpen,
  onClose,
  currentBranch,
  currentSemester,
  currentSgpa,
  currentHasInput,
  savedSemesters,
  onSaveCurrentSemester,
  onAddManualSemester,
  onDeleteSemester,
  onLoadSemesterIntoWorkspace,
}) => {
  const [targetCgpa, setTargetCgpa] = useState('9.00');
  const [remainingCreditsInput, setRemainingCreditsInput] = useState('');

  const [quickBranch, setQuickBranch] = useState<BranchCode>(currentBranch);
  const [quickSem, setQuickSem] = useState<SemesterCode>('1-1');
  const [quickSgpa, setQuickSgpa] = useState('');
  const [quickCredits, setQuickCredits] = useState('20');
  const [quickBacklogs, setQuickBacklogs] = useState('0');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const cumulative = computeCumulativeCgpa(savedSemesters);
  const autoRemaining = Math.max(0, 160 - cumulative.totalCreditsAttempted);
  const effectiveRemaining =
    remainingCreditsInput.trim() !== ''
      ? Math.max(0, Number(remainingCreditsInput) || 0)
      : autoRemaining;

  const parsedTarget = Math.min(10, Math.max(0, Number(targetCgpa) || 9.0));
  const solver = solveReverseTargetCgpa(
    cumulative.cgpa,
    cumulative.totalCreditsAttempted,
    effectiveRemaining,
    parsedTarget
  );

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const sgpaVal = Number(quickSgpa);
    const crVal = Number(quickCredits);
    if (!Number.isFinite(sgpaVal) || sgpaVal < 0 || sgpaVal > 10) return;
    if (!Number.isFinite(crVal) || crVal <= 0) return;

    onAddManualSemester({
      branch: quickBranch,
      semester: quickSem,
      sgpa: Math.round(sgpaVal * 100) / 100,
      credits: crVal,
      backlogCount: Math.max(0, Math.floor(Number(quickBacklogs) || 0)),
    });
    setQuickSgpa('');
    setQuickBacklogs('0');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Multi-Semester CGPA Stacker and Target Solver"
      className="fixed inset-0 z-50 bg-black/75 flex justify-end"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-lg bg-[#161616] border-l-2 border-[#2E2E2E] h-full overflow-y-auto p-5 sm:p-6 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b-2 border-[#2E2E2E]">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              Multi-Sem CGPA Stacker
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Saved locally in your browser. Stack Sem 1-1 through 4-2 for cumulative CGPA & target math.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close CGPA Stacker drawer"
            onClick={onClose}
            className="p-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white hover:border-[#FF4B26] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Cumulative CGPA Hero */}
        <div className="bg-[#0D0D0D] border-2 border-[#FF4B26] shadow-brutal-rage p-4">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#A1A1AA]">
                Cumulative CGPA
              </div>
              <div
                data-testid="cumulative-cgpa-readout"
                className="font-mono tabular-nums text-4xl font-bold text-white mt-0.5"
              >
                {savedSemesters.length > 0 ? cumulative.cgpa.toFixed(2) : '--'}
              </div>
            </div>
            <div className="text-right font-mono tabular-nums text-xs text-[#A1A1AA] space-y-1">
              <div>
                Semesters: <strong className="text-white">{cumulative.semestersCount}</strong>
              </div>
              <div>
                Credits: <strong className="text-white">{cumulative.totalCreditsEarned}</strong>/{cumulative.totalCreditsAttempted}
              </div>
              <div>
                Backlogs:{' '}
                <strong
                  className={
                    cumulative.totalBacklogs > 0 ? 'text-[#FF4B26]' : 'text-[#22C55E]'
                  }
                >
                  {cumulative.totalBacklogs}
                </strong>
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={!currentHasInput}
            onClick={onSaveCurrentSemester}
            className="mt-4 w-full h-10 bg-[#FF4B26] text-black hover:bg-[#ff603f] disabled:opacity-40 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" aria-hidden="true" />
            <span>
              Save Active {currentBranch} Sem {currentSemester} (
              {currentHasInput ? currentSgpa.toFixed(2) : 'No Marks'})
            </span>
          </button>
        </div>

        {/* Reverse Target Solver */}
        <div className="bg-[#0D0D0D] border-2 border-[#2E2E2E] p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-white">
            <Target className="w-4 h-4 text-[#FF4B26]" aria-hidden="true" />
            <span>Reverse Target CGPA Solver</span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="solver-target-cgpa"
                className="block text-[11px] text-[#A1A1AA] mb-1"
              >
                Target CGPA
              </label>
              <input
                id="solver-target-cgpa"
                type="number"
                step="0.05"
                min="4"
                max="10"
                value={targetCgpa}
                onChange={(e) => setTargetCgpa(e.target.value)}
                className="w-full h-10 px-2.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#FF4B26]"
              />
            </div>

            <div>
              <label
                htmlFor="solver-remaining-credits"
                className="block text-[11px] text-[#A1A1AA] mb-1"
              >
                Remaining Credits
              </label>
              <input
                id="solver-remaining-credits"
                type="number"
                step="0.5"
                min="0"
                max="160"
                placeholder={String(autoRemaining)}
                value={remainingCreditsInput}
                onChange={(e) => setRemainingCreditsInput(e.target.value)}
                className="w-full h-10 px-2.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#FF4B26]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {['8.00', '8.50', '9.00', '9.50'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTargetCgpa(preset)}
                className={`px-2.5 py-1 border text-[11px] font-mono tabular-nums cursor-pointer ${
                  targetCgpa === preset
                    ? 'border-[#FF4B26] bg-[#FF4B26]/15 text-[#FF4B26] font-bold'
                    : 'border-[#2E2E2E] bg-[#1F1F1F] text-[#A1A1AA] hover:text-white'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div
            data-testid="reverse-solver-output"
            className={`p-3 border-2 text-xs font-medium ${
              !solver.feasible
                ? 'border-[#FF4B26] bg-[#FF4B26]/10 text-[#FF4B26]'
                : solver.alreadyAchieved
                  ? 'border-[#22C55E] bg-[#22C55E]/10 text-[#22C55E]'
                  : 'border-[#2E2E2E] bg-[#161616] text-white'
            }`}
          >
            {solver.message}
          </div>
        </div>

        {/* Saved Semesters List */}
        <div className="space-y-2.5">
          <h3 className="text-xs font-semibold text-[#A1A1AA]">
            Stacked Semesters ({savedSemesters.length})
          </h3>
          {savedSemesters.length === 0 ? (
            <div className="p-4 bg-[#0D0D0D] border-2 border-[#2E2E2E] text-xs text-[#A1A1AA]">
              No semesters stacked yet. Calculate a semester or add a past SGPA below.
            </div>
          ) : (
            <div className="space-y-2">
              {savedSemesters.map((rec) => (
                <div
                  key={rec.key}
                  className="bg-[#0D0D0D] border-2 border-[#2E2E2E] p-3 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-white">
                      {rec.branch} · Semester {rec.semester}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-[#A1A1AA] mt-0.5">
                      SGPA <strong className="text-white">{rec.sgpa.toFixed(2)}</strong> ·{' '}
                      {rec.credits} Cr · {rec.backlogCount} Backlogs
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {rec.courses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onLoadSemesterIntoWorkspace(rec);
                          onClose();
                        }}
                        className="px-2.5 py-1.5 bg-[#1F1F1F] border border-[#2E2E2E] hover:border-[#FF4B26] text-[11px] font-semibold text-white cursor-pointer"
                      >
                        Load
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`Delete saved semester ${rec.branch} ${rec.semester}`}
                      onClick={() => onDeleteSemester(rec.key)}
                      className="p-1.5 text-[#A1A1AA] hover:text-[#FF4B26] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quick Past Semester Add */}
        <form
          onSubmit={handleQuickAdd}
          className="bg-[#0D0D0D] border-2 border-[#2E2E2E] p-4 space-y-3"
        >
          <h3 className="text-xs font-bold text-white">
            Quick Add Past Semester SGPA
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="quick-branch" className="block text-[10px] text-[#A1A1AA] mb-1">
                Branch
              </label>
              <select
                id="quick-branch"
                value={quickBranch}
                onChange={(e) => setQuickBranch(e.target.value as BranchCode)}
                className="w-full h-9 px-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs"
              >
                {VNR_R25_BRANCHES.map((b) => (
                  <option key={b.code} value={b.code}>
                    {b.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quick-sem" className="block text-[10px] text-[#A1A1AA] mb-1">
                Semester
              </label>
              <select
                id="quick-sem"
                value={quickSem}
                onChange={(e) => setQuickSem(e.target.value as SemesterCode)}
                className="w-full h-9 px-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono"
              >
                {VNR_R25_SEMESTERS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="quick-sgpa" className="block text-[10px] text-[#A1A1AA] mb-1">
                SGPA (0–10)
              </label>
              <input
                id="quick-sgpa"
                type="number"
                step="0.01"
                min="0"
                max="10"
                required
                placeholder="e.g. 8.85"
                value={quickSgpa}
                onChange={(e) => setQuickSgpa(e.target.value)}
                className="w-full h-9 px-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="quick-credits" className="block text-[10px] text-[#A1A1AA] mb-1">
                Credits
              </label>
              <input
                id="quick-credits"
                type="number"
                step="0.5"
                min="1"
                max="30"
                required
                value={quickCredits}
                onChange={(e) => setQuickCredits(e.target.value)}
                className="w-full h-9 px-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-end gap-2.5">
            <div className="w-28">
              <label htmlFor="quick-backlogs" className="block text-[10px] text-[#A1A1AA] mb-1">
                Backlogs
              </label>
              <input
                id="quick-backlogs"
                type="number"
                min="0"
                max="12"
                value={quickBacklogs}
                onChange={(e) => setQuickBacklogs(e.target.value)}
                className="w-full h-9 px-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="flex-1 h-9 bg-[#1F1F1F] border-2 border-[#2E2E2E] hover:border-[#FF4B26] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#FF4B26]" aria-hidden="true" />
              <span>Add to Stack</span>
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
