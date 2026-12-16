import React, { useState } from 'react';
import {
  Flame,
  Trophy,
  AlertTriangle,
  Share2,
  Receipt,
  Layers,
  CheckCircle2,
  XCircle,
  TrendingDown,
  GitCompareArrows,
} from 'lucide-react';
import {
  formatBiggestAuraDrainText,
  generateRoastVerdict,
  getPerspectiveHeadline,
} from '../lib/roastEngine';
import type {
  BranchCode,
  CalculatorMode,
  PredictionRealityDiff,
  RoastPerspective,
  SemesterCode,
  SemesterEvaluation,
} from '../types/r25';

interface RoastVerdictCardProps {
  branch: BranchCode;
  semester: SemesterCode;
  mode: CalculatorMode;
  evaluation: SemesterEvaluation;
  predictionDiffs: PredictionRealityDiff[];
  onSaveToStacker: () => void;
  onOpenReceipt: () => void;
  onCopyShareLink: () => Promise<boolean>;
}

export const RoastVerdictCard: React.FC<RoastVerdictCardProps> = ({
  branch,
  semester,
  mode,
  evaluation,
  predictionDiffs,
  onSaveToStacker,
  onOpenReceipt,
  onCopyShareLink,
}) => {
  const [perspective, setPerspective] = useState<RoastPerspective>('genz');
  const [copiedShare, setCopiedShare] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const verdict = generateRoastVerdict(evaluation);
  const activeCopy = getPerspectiveHeadline(verdict, perspective);

  const cardAccentClass =
    verdict.accentTone === 'green'
      ? 'border-[#22C55E] shadow-brutal-green'
      : verdict.accentTone === 'amber'
        ? 'border-[#F59E0B] shadow-brutal-amber'
        : verdict.accentTone === 'rage'
          ? 'border-[#FF4B26] shadow-brutal-rage'
          : 'border-[#2E2E2E] shadow-brutal';

  const badgeAccentClass =
    verdict.accentTone === 'green'
      ? 'bg-[#22C55E] text-black'
      : verdict.accentTone === 'amber'
        ? 'bg-[#F59E0B] text-black'
        : verdict.accentTone === 'rage'
          ? 'bg-[#FF4B26] text-black'
          : 'bg-[#1F1F1F] text-[#A1A1AA] border border-[#2E2E2E]';

  const handleShare = async () => {
    const ok = await onCopyShareLink();
    if (ok) {
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    }
  };

  const handleSave = () => {
    onSaveToStacker();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const hasSupplySimulation =
    evaluation.backlogCount > 0 && evaluation.simulatedSgpa > evaluation.sgpa;

  return (
    <section
      id="verdict"
      aria-label="Live Verdict and Gen-Z Reality Check"
      className={`bg-[#161616] border-2 p-5 sm:p-6 transition-shadow ${cardAccentClass}`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Hero SGPA & Aura Metrics */}
        <div className="lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`px-2.5 py-1 text-xs font-extrabold tracking-wide inline-flex items-center gap-1.5 ${badgeAccentClass}`}
            >
              {verdict.accentTone === 'green' ? (
                <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : verdict.accentTone === 'rage' ? (
                <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              )}
              <span>{verdict.verdictBadge}</span>
            </span>

            <span className="text-xs font-mono text-[#A1A1AA]">
              {branch} · Sem {semester} ·{' '}
              {mode === 'CIE_PREDICTOR' ? 'Projected' : 'Official'}
            </span>
          </div>

          <div className="flex items-baseline gap-4">
            <div>
              <div className="text-xs font-semibold text-[#A1A1AA] mb-0.5">
                {mode === 'CIE_PREDICTOR' ? 'Projected SGPA' : 'Semester SGPA'}
              </div>
              <div
                data-testid="sgpa-readout"
                className="font-mono tabular-nums text-5xl sm:text-6xl font-bold tracking-tight text-white"
              >
                {evaluation.hasAnyActiveInput ? evaluation.sgpa.toFixed(2) : '--'}
              </div>
            </div>

            {hasSupplySimulation && (
              <div className="border-2 border-[#22C55E] bg-[#22C55E]/10 px-3 py-1.5">
                <div className="text-[10px] font-bold text-[#22C55E]">
                  IF SUPPLY CLEARED
                </div>
                <div className="font-mono tabular-nums text-2xl font-bold text-[#22C55E]">
                  {evaluation.simulatedSgpa.toFixed(2)}
                </div>
              </div>
            )}
          </div>

          {/* Unboxed Metadata Metrics Row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[#A1A1AA] pt-1 border-t border-[#2E2E2E]">
            <span>
              Aura:{' '}
              <strong
                className={
                  verdict.auraDelta > 0
                    ? 'text-[#22C55E]'
                    : verdict.auraDelta < 0
                      ? 'text-[#FF4B26]'
                      : 'text-white'
                }
              >
                {verdict.auraLabel}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Credits: <strong className="text-white">{evaluation.earnedCredits}</strong>/{evaluation.attemptedCredits || evaluation.totalCredits}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Backlogs:{' '}
              <strong
                className={
                  evaluation.backlogCount > 0 ? 'text-[#FF4B26]' : 'text-[#22C55E]'
                }
              >
                {evaluation.backlogCount}
              </strong>
            </span>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleSave}
              disabled={!evaluation.hasAnyActiveInput}
              className="h-10 px-3.5 bg-[#FF4B26] text-black hover:bg-[#ff603f] disabled:opacity-40 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{savedNotice ? 'Saved to Stacker' : 'Save Sem to Stacker'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenReceipt}
              className="h-10 px-3.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] hover:border-[#FF4B26] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5 text-[#FF4B26] shrink-0" aria-hidden="true" />
              <span>9:16 Receipt</span>
            </button>

            <button
              type="button"
              onClick={() => void handleShare()}
              className="h-10 px-3.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] hover:border-[#FF4B26] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{copiedShare ? 'Link Copied' : 'Share Link'}</span>
            </button>
          </div>
        </div>

        {/* Right: 3-Way Perspective Lens + Biggest Aura Drain */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#A1A1AA]">
              Reality Check Perspective
            </span>
            <div
              role="group"
              aria-label="Roast Perspective Lens"
              className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex bg-[#0D0D0D] border-2 border-[#2E2E2E] p-0.5"
            >
              {(
                [
                  { id: 'genz', label: 'Gen-Z Brutal' },
                  { id: 'placement', label: 'Placement Filter' },
                  { id: 'relatives', label: "Relatives' Chat" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={perspective === tab.id}
                  onClick={() => setPerspective(tab.id)}
                  className={`px-1.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap text-center cursor-pointer ${
                    perspective === tab.id
                      ? 'bg-[#FF4B26] text-black'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#0D0D0D] border-2 border-[#2E2E2E] p-4 space-y-3">
            <p className="font-display text-lg sm:text-xl font-bold text-white leading-snug text-balance">
              {activeCopy}
            </p>

            {perspective === 'placement' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-[#2E2E2E]">
                {verdict.perspectiveCopy.placement.eligibility.map((item) => (
                  <div
                    key={item.tier}
                    className={`p-2.5 border ${
                      item.eligible
                        ? 'border-[#22C55E] bg-[#22C55E]/10'
                        : 'border-[#2E2E2E] bg-[#161616]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-xs font-bold">
                      <span className="text-white truncate">{item.tier}</span>
                      {item.eligible ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#22C55E] shrink-0" aria-hidden="true" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 text-[#FF4B26] shrink-0" aria-hidden="true" />
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-[#A1A1AA] mt-1">
                      {item.cutoff}
                    </div>
                    <div
                      className={`text-[10px] font-bold mt-1 ${
                        item.eligible ? 'text-[#22C55E]' : 'text-[#FF4B26]'
                      }`}
                    >
                      {item.eligible ? 'ELIGIBLE' : 'BLOCKED'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#A1A1AA]">
                {perspective === 'genz'
                  ? verdict.perspectiveCopy.genz
                  : 'Forwarded from Family Group · Seen by 24 relatives'}
              </p>
            )}
          </div>

          {/* Biggest Aura Drain */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#0D0D0D] border-2 border-[#2E2E2E] px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#A1A1AA]">
              <TrendingDown className="w-4 h-4 text-[#FF4B26] shrink-0" aria-hidden="true" />
              <span>Biggest Aura Drain</span>
            </div>
            <div className="font-mono text-xs font-bold text-white tabular-nums">
              {formatBiggestAuraDrainText(evaluation.biggestAuraDrain)}
            </div>
          </div>

          {/* Prediction vs Reality Comparator */}
          {predictionDiffs.length > 0 && (
            <div className="bg-[#0D0D0D] border-2 border-[#22C55E] p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#22C55E]">
                <GitCompareArrows className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Prediction vs. Reality Diff ({branch} Sem {semester})</span>
              </div>
              <ul className="space-y-1.5 text-xs">
                {predictionDiffs.slice(0, 4).map((diff) => (
                  <li key={diff.courseCode} className="text-[#A1A1AA] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="font-semibold text-white truncate">
                      {diff.courseTitle}
                    </span>
                    <span className="font-mono text-[11px]">{diff.verdict}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
