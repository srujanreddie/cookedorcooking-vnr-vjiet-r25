import React, { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Download, X, Loader2 } from 'lucide-react';
import {
  formatBiggestAuraDrainText,
  generateRoastVerdict,
} from '../lib/roastEngine';
import type {
  BranchCode,
  CalculatorMode,
  SemesterCode,
  SemesterEvaluation,
} from '../types/r25';

interface CookedReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  branch: BranchCode;
  semester: SemesterCode;
  mode: CalculatorMode;
  evaluation: SemesterEvaluation;
}

export const CookedReceiptModal: React.FC<CookedReceiptModalProps> = ({
  isOpen,
  onClose,
  branch,
  semester,
  mode,
  evaluation,
}) => {
  const receiptRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const verdict = generateRoastVerdict(evaluation);
  const activeRows = evaluation.evaluatedCourses.filter((ev) => ev.hasInputs);
  const previewRows = activeRows.slice(0, 7);

  const handleDownloadPng = async () => {
    if (!receiptRef.current) return;
    setExporting(true);
    setExportError(null);
    try {
      // 360x640 at pixelRatio 3 produces a crisp 1080x1920 (9:16) Instagram Story PNG
      const dataUrl = await toPng(receiptRef.current, {
        cacheBust: true,
        pixelRatio: 3,
        width: 360,
        height: 640,
        backgroundColor: '#0D0D0D',
      });
      const link = document.createElement('a');
      link.download = `CookedOrCooking-${branch}-Sem${semester}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : 'Failed to render receipt PNG.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Cooked Receipt 9:16 Export"
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[#161616] border-2 border-[#2E2E2E] shadow-brutal w-full max-w-md max-h-[92vh] overflow-y-auto p-4 sm:p-5 space-y-3.5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              9:16 Thermal Receipt Export
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              Exports at 1080×1920 PNG for Instagram Stories & WhatsApp Status.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close receipt modal"
            onClick={onClose}
            className="p-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white hover:border-[#FF4B26] cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Receipt Canvas (360 x 640 fixed 9:16 aspect) */}
        <div className="flex justify-center bg-[#0D0D0D] p-3 border-2 border-[#2E2E2E] overflow-x-auto">
          <div
            ref={receiptRef}
            style={{ width: 360, height: 640 }}
            className="bg-[#0D0D0D] border-2 border-[#2E2E2E] p-5 flex flex-col justify-between text-white shrink-0 font-mono"
          >
            {/* Header */}
            <div>
              <div className="border-b-2 border-dashed border-[#2E2E2E] pb-3 text-center">
                <div className="font-display text-xl font-extrabold tracking-tight text-white">
                  COOKED OR COOKING
                </div>
                <div className="text-[11px] text-[#FF4B26] font-bold mt-0.5">
                  VNR VJIET R25 · 9POINTERORNOTHING
                </div>
                <div className="text-[10px] text-[#A1A1AA] mt-1">
                  {branch} · SEM {semester} ·{' '}
                  {mode === 'CIE_PREDICTOR' ? 'MID-SEM PROJECTION' : 'FINAL RESULT'}
                </div>
              </div>

              {/* Hero SGPA & Stamp */}
              <div className="py-3.5 border-b-2 border-dashed border-[#2E2E2E] flex items-center justify-between">
                <div>
                  <div className="text-[10px] text-[#A1A1AA]">SEMESTER SGPA</div>
                  <div className="text-4xl font-bold tabular-nums text-white">
                    {evaluation.hasAnyActiveInput ? evaluation.sgpa.toFixed(2) : '0.00'}
                  </div>
                </div>
                <div className="text-right">
                  <div
                    className={`inline-block px-2 py-1 text-[10px] font-bold border-2 ${
                      verdict.accentTone === 'green'
                        ? 'border-[#22C55E] text-[#22C55E]'
                        : verdict.accentTone === 'amber'
                          ? 'border-[#F59E0B] text-[#F59E0B]'
                          : 'border-[#FF4B26] text-[#FF4B26]'
                    }`}
                  >
                    {verdict.verdictBadge}
                  </div>
                  <div className="text-xs font-bold mt-1.5 text-white tabular-nums">
                    {verdict.auraLabel}
                  </div>
                </div>
              </div>

              {/* Itemized Courses */}
              <div className="py-3 border-b-2 border-dashed border-[#2E2E2E] space-y-1.5">
                <div className="flex justify-between text-[10px] text-[#A1A1AA] pb-1">
                  <span>COURSE</span>
                  <span>CR · GRD</span>
                </div>
                {previewRows.length === 0 ? (
                  <div className="text-[11px] text-[#A1A1AA] py-4 text-center">
                    No course marks entered yet.
                  </div>
                ) : (
                  previewRows.map((ev) => (
                    <div
                      key={ev.course.id}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="truncate text-white max-w-[220px]">
                        {ev.course.courseTitle}
                      </span>
                      <span className="tabular-nums shrink-0 font-bold text-white">
                        {ev.course.credits} ·{' '}
                        <span
                          className={
                            ev.isBacklog
                              ? 'text-[#FF4B26]'
                              : ev.grade === 'O' || ev.grade === 'A+'
                                ? 'text-[#22C55E]'
                                : 'text-white'
                          }
                        >
                          {ev.grade}
                        </span>
                      </span>
                    </div>
                  ))
                )}
                {activeRows.length > previewRows.length && (
                  <div className="text-[10px] text-[#A1A1AA] pt-0.5">
                    +{activeRows.length - previewRows.length} more subject(s)
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Roast & Drain */}
            <div className="space-y-3 pt-2">
              <div className="bg-[#161616] border border-[#2E2E2E] p-2.5">
                <div className="text-[9px] text-[#FF4B26] font-bold">
                  BIGGEST AURA DRAIN
                </div>
                <div className="text-[11px] text-white mt-0.5 truncate">
                  {formatBiggestAuraDrainText(evaluation.biggestAuraDrain)}
                </div>
              </div>

              <p className="text-[11px] leading-snug text-white font-sans font-semibold">
                "{verdict.headline}"
              </p>

              <div className="border-t-2 border-dashed border-[#2E2E2E] pt-2.5 flex items-center justify-between text-[10px] text-[#A1A1AA]">
                <span>EARNED: {evaluation.earnedCredits}/{evaluation.attemptedCredits || evaluation.totalCredits} CR</span>
                <span>BACKLOGS: {evaluation.backlogCount}</span>
              </div>
            </div>
          </div>
        </div>

        {exportError && (
          <div role="alert" className="text-xs text-[#FF4B26]">
            {exportError}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-semibold cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownloadPng()}
            className="h-10 px-4 bg-[#FF4B26] text-black hover:bg-[#ff603f] disabled:opacity-60 text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{exporting ? 'Rendering PNG...' : 'Download 1080×1920 PNG'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
