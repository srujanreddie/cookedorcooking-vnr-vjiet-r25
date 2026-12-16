import React from 'react';
import { RotateCcw, BookmarkCheck, Sparkles, ShieldCheck } from 'lucide-react';
import { VNR_R25_BRANCHES, VNR_R25_SEMESTERS } from '../data/r25Curriculum';
import type {
  BranchCode,
  CalculatorMode,
  Se2ProjectionMode,
  SemesterCode,
} from '../types/r25';

interface TopControlBarProps {
  branch: BranchCode;
  semester: SemesterCode;
  mode: CalculatorMode;
  se2Mode: Se2ProjectionMode;
  onBranchChange: (branch: BranchCode) => void;
  onSemesterChange: (semester: SemesterCode) => void;
  onModeChange: (mode: CalculatorMode) => void;
  onSe2ModeChange: (se2Mode: Se2ProjectionMode) => void;
  onFillPassFloor: () => void;
  onSavePrediction: () => void;
  onResetSemester: () => void;
  predictionSavedBanner: string | null;
}

export const TopControlBar: React.FC<TopControlBarProps> = ({
  branch,
  semester,
  mode,
  se2Mode,
  onBranchChange,
  onSemesterChange,
  onModeChange,
  onSe2ModeChange,
  onFillPassFloor,
  onSavePrediction,
  onResetSemester,
  predictionSavedBanner,
}) => {
  return (
    <section
      aria-label="Branch, semester, and mode controls"
      className="bg-[#161616] border-2 border-[#2E2E2E] p-4 sm:p-5 shadow-brutal"
    >
      <div className="space-y-3">
        {/* Top Row: Branch, Semester, and Mode Controls */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label
              htmlFor="r25-branch-select"
              className="block text-xs font-semibold text-[#A1A1AA] mb-1.5"
            >
              R25 Branch
            </label>
            <select
              id="r25-branch-select"
              value={branch}
              onChange={(e) => onBranchChange(e.target.value as BranchCode)}
              className="w-full h-11 px-3 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-sm font-medium focus:outline-none focus:border-[#FF4B26] transition-colors cursor-pointer"
            >
              {VNR_R25_BRANCHES.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.shortName} — {b.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <label
              htmlFor="r25-semester-select"
              className="block text-xs font-semibold text-[#A1A1AA] mb-1.5"
            >
              Semester
            </label>
            <select
              id="r25-semester-select"
              value={semester}
              onChange={(e) => onSemesterChange(e.target.value as SemesterCode)}
              className="w-full h-11 px-3 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-sm font-mono tabular-nums font-medium focus:outline-none focus:border-[#FF4B26] transition-colors cursor-pointer"
            >
              {VNR_R25_SEMESTERS.map((sem) => (
                <option key={sem} value={sem}>
                  Semester {sem}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <span className="block text-xs font-semibold text-[#A1A1AA] mb-1.5">
              Calculator Mode
            </span>
            <div
              role="group"
              aria-label="Calculator Mode"
              className="grid grid-cols-2 h-11 bg-[#1F1F1F] border-2 border-[#2E2E2E] p-0.5"
            >
              <button
                type="button"
                aria-pressed={mode === 'CIE_PREDICTOR'}
                onClick={() => onModeChange('CIE_PREDICTOR')}
                className={`px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'CIE_PREDICTOR'
                    ? 'bg-[#FF4B26] text-black'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                Mid-Sem CIE
              </button>
              <button
                type="button"
                aria-pressed={mode === 'SEM_RESULT'}
                onClick={() => onModeChange('SEM_RESULT')}
                className={`px-3 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'SEM_RESULT'
                    ? 'bg-[#FF4B26] text-black'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                Sem Result Card
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Row: Quick Action Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#2E2E2E]">
          <div className="flex flex-wrap items-center gap-2.5">
            {mode === 'CIE_PREDICTOR' && (
              <>
                <button
                  type="button"
                  aria-pressed={se2Mode === 'MIRROR_SE1'}
                  onClick={() =>
                    onSe2ModeChange(
                      se2Mode === 'MIRROR_SE1' ? 'MANUAL' : 'MIRROR_SE1'
                    )
                  }
                  className={`h-9 px-3.5 border-2 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    se2Mode === 'MIRROR_SE1'
                      ? 'bg-[#22C55E]/15 border-[#22C55E] text-[#22C55E]'
                      : 'bg-[#1F1F1F] border-[#2E2E2E] text-white hover:border-[#FF4B26]'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {se2Mode === 'MIRROR_SE1' ? 'SE-2 = SE-1 Active' : 'Assume SE-2 = SE-1'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onFillPassFloor}
                  className="h-9 px-3.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white hover:border-[#FF4B26] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Set SEE sliders to 21/60 minimum pass floor for entered CIE courses"
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-[#22C55E]" aria-hidden="true" />
                  <span>Set 21/60 SEE Floor</span>
                </button>

                <button
                  type="button"
                  onClick={onSavePrediction}
                  className="h-9 px-3.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white hover:border-[#FF4B26] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Save mid-sem prediction to compare against final Semester Result later"
                >
                  <BookmarkCheck className="w-3.5 h-3.5 shrink-0 text-[#FF4B26]" aria-hidden="true" />
                  <span>Save Prediction</span>
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onResetSemester}
            className="h-9 px-3.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-[#A1A1AA] hover:text-white hover:border-[#FF4B26] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Reset Marks</span>
          </button>
        </div>
      </div>

      {predictionSavedBanner && (
        <div
          role="status"
          className="mt-3 px-3 py-2 bg-[#22C55E]/10 border-2 border-[#22C55E] text-[#22C55E] text-xs font-medium"
        >
          {predictionSavedBanner}
        </div>
      )}
    </section>
  );
};
