import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  AlertTriangle,
  Check,
  Lock,
  Flame,
} from 'lucide-react';
import { isReleasedR25Semester } from '../data/r25Curriculum';
import { getGradeClassification } from '../lib/vnrR25Math';
import type {
  CalculatorMode,
  CourseEntry,
  EvaluatedCourse,
  LetterGrade,
  Se2ProjectionMode,
  SemesterCode,
} from '../types/r25';

interface CourseCalculatorTableProps {
  semester: SemesterCode;
  mode: CalculatorMode;
  se2Mode: Se2ProjectionMode;
  evaluatedCourses: EvaluatedCourse[];
  onUpdateCourse: (id: string, patch: Partial<CourseEntry>) => void;
  onAddCustomCourse: (course: {
    courseCode: string;
    courseTitle: string;
    credits: number;
    isLab: boolean;
  }) => void;
  onRemoveCourse: (id: string) => void;
}

const GRADE_OPTIONS: Array<LetterGrade | ''> = [
  '',
  'O',
  'A+',
  'A',
  'B+',
  'B',
  'C',
  'F',
  'Ab',
];

const SUPPLY_CLEAR_OPTIONS: Array<LetterGrade | ''> = [
  '',
  'O',
  'A+',
  'A',
  'B+',
  'B',
  'C',
];

function parseNumericInput(raw: string, max: number): number | '' {
  if (raw.trim() === '') return '';
  const num = Number(raw);
  if (!Number.isFinite(num)) return '';
  return Math.min(max, Math.max(0, num));
}

function getGradeBadgeClasses(grade: LetterGrade | null): string {
  if (grade === 'O' || grade === 'A+') {
    return 'border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]';
  }
  if (grade === 'A' || grade === 'B+') {
    return 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]';
  }
  if (grade === 'B' || grade === 'C') {
    return 'border-[#A1A1AA] bg-[#1F1F1F] text-white';
  }
  if (grade === 'F' || grade === 'Ab') {
    return 'border-[#FF4B26] bg-[#FF4B26]/20 text-[#FF4B26]';
  }
  return 'border-[#2E2E2E] bg-[#1F1F1F] text-[#A1A1AA]';
}

export const CourseCalculatorTable: React.FC<CourseCalculatorTableProps> = ({
  semester,
  mode,
  se2Mode,
  evaluatedCourses,
  onUpdateCourse,
  onAddCustomCourse,
  onRemoveCourse,
}) => {
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [newCredits, setNewCredits] = useState('3');
  const [newIsLab, setNewIsLab] = useState(false);

  const lowConfidenceCount = evaluatedCourses.filter(
    (ev) => ev.course.confidence === 'LOW'
  ).length;

  const handleCreateCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    const parsedCredits = Number(newCredits);
    const credits =
      newCredits.trim() !== '' && Number.isFinite(parsedCredits)
        ? Math.min(12, Math.max(0, parsedCredits))
        : 3;
    onAddCustomCourse({
      courseCode: newCode.trim().toUpperCase() || `25OE${evaluatedCourses.length + 1}`,
      courseTitle: title,
      credits,
      isLab: newIsLab,
    });
    setNewCode('');
    setNewTitle('');
    setNewCredits('3');
    setNewIsLab(false);
    setShowAddForm(false);
  };

  const getTagLabel = (course: CourseEntry): string | null => {
    if (course.evalScheme === 'AUDIT' || course.credits === 0) return 'AUDIT · 0 CR';
    if (course.evalScheme === 'DRAWING') return 'DRAWING';
    if (course.evalScheme === 'CIE_DIRECT') return 'DESIGN CIE';
    if (course.isLab) return 'LAB';
    return null;
  };

  const getDirectCieLabel = (course: CourseEntry): string => {
    if (course.evalScheme === 'DRAWING') return 'Drawing CIE (0–40):';
    if (course.evalScheme === 'CIE_DIRECT') return 'Course CIE (0–40):';
    return 'Lab CIE (0–40):';
  };

  return (
    <section
      id="calculator"
      aria-label="R25 Course Calculator"
      className="bg-[#161616] border-2 border-[#2E2E2E] p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white">
            {mode === 'CIE_PREDICTOR'
              ? 'Mid-Sem CIE & SEE Clutch Matrix'
              : 'Semester End Result Grade Card'}
          </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              {mode === 'CIE_PREDICTOR'
                ? 'Enter SE/CA/ELA internals, drag SEE sliders, or click a Clutch badge (O / A+ / A / B+ / C) to auto-set target external marks.'
                : 'Select official letter grades. Click any F/Ab course to simulate clearing the supply exam.'}
            </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="h-10 px-3.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] hover:border-[#FF4B26] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-[#FF4B26]" aria-hidden="true" />
          <span>Add Custom Subject</span>
        </button>
      </div>

      {lowConfidenceCount > 0 && (
        <div
          role="status"
          className="mb-4 px-3.5 py-2.5 bg-[#F59E0B]/10 border-2 border-[#F59E0B] text-[#F59E0B] text-xs font-medium flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>
            {lowConfidenceCount} subject row(s) flagged in amber from blurry/cropped screenshot cells. Double-check and click Verify.
          </span>
        </div>
      )}

      {showAddForm && (
        <form
          onSubmit={handleCreateCustom}
          className="mb-4 p-4 bg-[#0D0D0D] border-2 border-[#2E2E2E] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
        >
          <div className="sm:col-span-3">
            <label
              htmlFor="custom-course-code"
              className="block text-xs font-medium text-[#A1A1AA] mb-1"
            >
              Course Code
            </label>
            <input
              id="custom-course-code"
              type="text"
              placeholder="e.g. 25OE1CS309"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              className="w-full h-10 px-2.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono focus:outline-none focus:border-[#FF4B26]"
            />
          </div>
          <div className="sm:col-span-4">
            <label
              htmlFor="custom-course-title"
              className="block text-xs font-medium text-[#A1A1AA] mb-1"
            >
              Subject Name
            </label>
            <input
              id="custom-course-title"
              type="text"
              required
              placeholder="e.g. Open Elective / Honors"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full h-10 px-2.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs focus:outline-none focus:border-[#FF4B26]"
            />
          </div>
          <div className="sm:col-span-2">
            <label
              htmlFor="custom-course-credits"
              className="block text-xs font-medium text-[#A1A1AA] mb-1"
            >
              Credits
            </label>
            <input
              id="custom-course-credits"
              type="number"
              step="0.5"
              min="0"
              max="12"
              value={newCredits}
              onChange={(e) => setNewCredits(e.target.value)}
              className="w-full h-10 px-2.5 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums focus:outline-none focus:border-[#FF4B26]"
            />
          </div>
          <div className="sm:col-span-3 flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs text-white cursor-pointer h-10 px-2.5 bg-[#1F1F1F] border-2 border-[#2E2E2E]">
              <input
                type="checkbox"
                checked={newIsLab}
                onChange={(e) => setNewIsLab(e.target.checked)}
                className="accent-[#FF4B26]"
              />
              <span>Lab</span>
            </label>
            <button
              type="submit"
              className="h-10 px-4 bg-[#FF4B26] text-black text-xs font-bold hover:bg-[#ff603f] transition-colors flex-1 cursor-pointer"
            >
              Add Row
            </button>
          </div>
        </form>
      )}

      {evaluatedCourses.length === 0 ? (
        <div className="bg-[#0D0D0D] border-2 border-dashed border-[#2E2E2E] p-6 text-center space-y-2">
          <div className="font-display text-sm font-bold text-white">
            {isReleasedR25Semester(semester)
              ? `No courses currently listed for Semester ${semester}`
              : `R25 Semester ${semester} syllabus is not published yet`}
          </div>
          <p className="text-xs text-[#A1A1AA] max-w-xl mx-auto">
            {isReleasedR25Semester(semester)
              ? 'Click "Add Custom Subject" above or upload an Eduprime screenshot to populate subjects.'
              : 'Official VNR VJIET R25 course structure PDFs are currently released for Semesters 1-1 through 2-2. Add subjects manually above or upload an Eduprime screenshot when available.'}
          </p>
        </div>
      ) : (
      <>
      {/* Desktop High-Density Table (hidden on <768px) */}
      <div className="hidden md:block overflow-x-auto border-2 border-[#2E2E2E]">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#0D0D0D] border-b-2 border-[#2E2E2E] text-[11px] font-semibold text-[#A1A1AA] whitespace-nowrap">
              <th className="py-2.5 px-3">Subject</th>
              <th className="py-2.5 px-2 text-right">Cr</th>
              {mode === 'CIE_PREDICTOR' ? (
                <>
                  <th className="py-2.5 px-1.5 text-center">SE-1 /30</th>
                  <th className="py-2.5 px-1.5 text-center">SE-2 /30</th>
                  <th className="py-2.5 px-1.5 text-center">CA-1 /5</th>
                  <th className="py-2.5 px-1.5 text-center">CA-2 /5</th>
                  <th className="py-2.5 px-1.5 text-center">ELA /5</th>
                  <th className="py-2.5 px-2 text-right">CIE /40</th>
                  <th className="py-2.5 px-1.5 text-center">Att %</th>
                  <th className="py-2.5 px-3 min-w-[175px]">SEE Slider /60</th>
                  <th className="py-2.5 px-3 min-w-[195px]">Clutch Targets</th>
                  <th className="py-2.5 px-3 text-right">Proj. Grade</th>
                </>
              ) : (
                <>
                  <th className="py-2.5 px-2 text-center">Att %</th>
                  <th className="py-2.5 px-3">Official Grade</th>
                  <th className="py-2.5 px-3">Status / Roast</th>
                  <th className="py-2.5 px-3 text-right">Credit Pts</th>
                </>
              )}
              <th className="py-2.5 px-2 text-center">
                <span className="sr-only">Row Actions</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-[#2E2E2E]">
            {evaluatedCourses.map((ev) => {
              const { course } = ev;
              const isLowConf = course.confidence === 'LOW';
              const rowBorderClass = isLowConf
                ? 'bg-[#F59E0B]/5 outline outline-2 -outline-offset-2 outline-[#F59E0B]'
                : 'hover:bg-[#1F1F1F]/60';

              return (
                <tr key={course.id} className={rowBorderClass}>
                  {/* Subject Info */}
                  <td className="py-2.5 px-3 align-middle max-w-[230px]">
                    <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#A1A1AA]">
                      <span>{course.courseCode}</span>
                      {getTagLabel(course) && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#FF4B26] font-semibold">
                            {getTagLabel(course)}
                          </span>
                        </>
                      )}
                      {isLowConf && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateCourse(course.id, { confidence: 'HIGH' })
                          }
                          className="ml-1 px-1.5 py-0.5 bg-[#F59E0B] text-black text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                          title="Mark scanned row as verified"
                        >
                          <Check className="w-2.5 h-2.5" aria-hidden="true" />
                          Verify
                        </button>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-white truncate" title={course.courseTitle}>
                      {course.courseTitle}
                    </div>
                    {ev.attendanceAlert !== 'NONE' && (
                      <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-[#FF4B26]">
                        <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>
                          {ev.attendanceAlert === 'DETAINED_COOKED'
                            ? 'DETAINED + COOKED'
                            : 'DETENTION RISK (<75%)'}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* Credits */}
                  <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs text-white align-middle">
                    {course.credits}
                  </td>

                  {mode === 'CIE_PREDICTOR' ? (
                    course.evalScheme === 'AUDIT' || course.credits === 0 ? (
                      <td colSpan={10} className="py-2.5 px-3 align-middle text-xs text-[#A1A1AA]">
                        Mandatory Non-Credit Audit Course (SE-I 50 + SE-II 50 · 0 Credits · Excluded from SGPA)
                      </td>
                    ) : (
                    <>
                      {course.isLab ? (
                        <td colSpan={5} className="py-2.5 px-2 align-middle">
                          <div className="flex items-center justify-center gap-2">
                            <label
                              htmlFor={`lab-cie-${course.id}`}
                              className="text-[11px] text-[#A1A1AA]"
                            >
                              {getDirectCieLabel(course)}
                            </label>
                            <input
                              id={`lab-cie-${course.id}`}
                              type="number"
                              min={0}
                              max={40}
                              step="0.5"
                              placeholder="0-40"
                              value={course.directCie40}
                              onChange={(e) =>
                                onUpdateCourse(course.id, {
                                  directCie40: parseNumericInput(e.target.value, 40),
                                })
                              }
                              className="w-20 h-9 px-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] focus:border-[#FF4B26] text-white text-xs font-mono tabular-nums text-center focus:outline-none"
                            />
                          </div>
                        </td>
                      ) : (
                        <>
                          <td className="py-2.5 px-1.5 text-center align-middle">
                            <input
                              aria-label={`${course.courseTitle} SE-1 marks`}
                              type="number"
                              min={0}
                              max={30}
                              step="0.5"
                              placeholder="0"
                              value={course.se1}
                              onChange={(e) =>
                                onUpdateCourse(course.id, {
                                  se1: parseNumericInput(e.target.value, 30),
                                })
                              }
                              className="w-14 h-9 px-1 bg-[#1F1F1F] border-2 border-[#2E2E2E] focus:border-[#FF4B26] text-white text-xs font-mono tabular-nums text-center focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 text-center align-middle">
                            <input
                              aria-label={`${course.courseTitle} SE-2 marks`}
                              type="number"
                              min={0}
                              max={30}
                              step="0.5"
                              disabled={se2Mode === 'MIRROR_SE1'}
                              placeholder={
                                se2Mode === 'MIRROR_SE1' && course.se1 !== ''
                                  ? String(course.se1)
                                  : '0'
                              }
                              value={se2Mode === 'MIRROR_SE1' ? course.se1 : course.se2}
                              onChange={(e) =>
                                onUpdateCourse(course.id, {
                                  se2: parseNumericInput(e.target.value, 30),
                                })
                              }
                              className="w-14 h-9 px-1 bg-[#1F1F1F] border-2 border-[#2E2E2E] focus:border-[#FF4B26] disabled:opacity-50 text-white text-xs font-mono tabular-nums text-center focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 text-center align-middle">
                            <input
                              aria-label={`${course.courseTitle} CA-1 marks`}
                              type="number"
                              min={0}
                              max={5}
                              step="0.5"
                              placeholder="0"
                              value={course.ca1}
                              onChange={(e) =>
                                onUpdateCourse(course.id, {
                                  ca1: parseNumericInput(e.target.value, 5),
                                })
                              }
                              className="w-12 h-9 px-1 bg-[#1F1F1F] border-2 border-[#2E2E2E] focus:border-[#FF4B26] text-white text-xs font-mono tabular-nums text-center focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 text-center align-middle">
                            <input
                              aria-label={`${course.courseTitle} CA-2 marks`}
                              type="number"
                              min={0}
                              max={5}
                              step="0.5"
                              placeholder="0"
                              value={course.ca2}
                              onChange={(e) =>
                                onUpdateCourse(course.id, {
                                  ca2: parseNumericInput(e.target.value, 5),
                                })
                              }
                              className="w-12 h-9 px-1 bg-[#1F1F1F] border-2 border-[#2E2E2E] focus:border-[#FF4B26] text-white text-xs font-mono tabular-nums text-center focus:outline-none"
                            />
                          </td>
                          <td className="py-2.5 px-1.5 text-center align-middle">
                            <input
                              aria-label={`${course.courseTitle} ELA marks`}
                              type="number"
                              min={0}
                              max={5}
                              step="0.5"
                              placeholder="0"
                              value={course.ela}
                              onChange={(e) =>
                                onUpdateCourse(course.id, {
                                  ela: parseNumericInput(e.target.value, 5),
                                })
                              }
                              className="w-12 h-9 px-1 bg-[#1F1F1F] border-2 border-[#2E2E2E] focus:border-[#FF4B26] text-white text-xs font-mono tabular-nums text-center focus:outline-none"
                            />
                          </td>
                        </>
                      )}

                      {/* CIE / 40 */}
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-xs font-bold text-white align-middle">
                        {ev.cie40.toFixed(1)}
                      </td>

                      {/* Attendance % */}
                      <td className="py-2.5 px-1.5 text-center align-middle">
                        <input
                          aria-label={`${course.courseTitle} attendance percentage`}
                          type="number"
                          min={0}
                          max={100}
                          placeholder="%"
                          value={course.attendancePct}
                          onChange={(e) =>
                            onUpdateCourse(course.id, {
                              attendancePct: parseNumericInput(e.target.value, 100),
                            })
                          }
                          className={`w-13 h-9 px-1 bg-[#1F1F1F] border-2 text-xs font-mono tabular-nums text-center focus:outline-none ${
                            ev.attendanceAlert !== 'NONE'
                              ? 'border-[#FF4B26] text-[#FF4B26]'
                              : 'border-[#2E2E2E] text-white focus:border-[#FF4B26]'
                          }`}
                        />
                      </td>

                      {/* SEE Slider /60 */}
                      <td className="py-2.5 px-3 align-middle">
                        <div className="flex items-center gap-2">
                          <input
                            aria-label={`${course.courseTitle} SEE marks slider`}
                            type="range"
                            min={0}
                            max={60}
                            step={1}
                            value={course.seeMarks === '' ? 0 : course.seeMarks}
                            onChange={(e) =>
                              onUpdateCourse(course.id, {
                                seeMarks: Number(e.target.value),
                              })
                            }
                            className="brutal-slider w-24 flex-1"
                          />
                          <input
                            aria-label={`${course.courseTitle} SEE marks value`}
                            type="number"
                            min={0}
                            max={60}
                            placeholder="--"
                            value={course.seeMarks}
                            onChange={(e) =>
                              onUpdateCourse(course.id, {
                                seeMarks: parseNumericInput(e.target.value, 60),
                              })
                            }
                            className={`w-12 h-8 px-1 bg-[#1F1F1F] border-2 text-xs font-mono tabular-nums text-center focus:outline-none ${
                              course.seeMarks !== '' && Number(course.seeMarks) < 21
                                ? 'border-[#FF4B26] text-[#FF4B26]'
                                : 'border-[#2E2E2E] text-white focus:border-[#FF4B26]'
                            }`}
                          />
                        </div>
                      </td>

                      {/* Clutch Mode Badges */}
                      <td className="py-2.5 px-3 align-middle">
                        <div className="grid grid-cols-5 gap-1">
                          {ev.clutchTargets
                            .filter((t) => ['O', 'A+', 'A', 'B+', 'C'].includes(t.grade))
                            .map((target) => (
                              <button
                                key={target.grade}
                                type="button"
                                disabled={target.lockedOut}
                                onClick={() =>
                                  onUpdateCourse(course.id, {
                                    seeMarks: target.requiredSee,
                                  })
                                }
                                title={
                                  target.lockedOut
                                    ? `${target.grade} locked out (requires ${target.requiredSee}/60)`
                                    : `Click to set SEE to ${target.requiredSee}/60 for ${target.grade}`
                                }
                                className={`px-1 py-1 border text-[10px] font-mono tabular-nums leading-tight text-center transition-colors ${
                                  target.lockedOut
                                    ? 'border-[#2E2E2E] bg-[#0D0D0D] text-[#52525B] cursor-not-allowed'
                                    : 'border-[#2E2E2E] bg-[#1F1F1F] text-white hover:border-[#FF4B26] cursor-pointer'
                                }`}
                              >
                                <div className="font-bold">{target.grade}</div>
                                <div className="text-[10px]">
                                  {target.lockedOut ? (
                                    <span className="inline-flex items-center gap-0.5 text-[#FF4B26]">
                                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                                    </span>
                                  ) : (
                                    `${target.requiredSee}`
                                  )}
                                </div>
                              </button>
                            ))}
                        </div>
                      </td>

                      {/* Projected Total + Grade */}
                      <td className="py-2.5 px-3 text-right align-middle">
                        {ev.hasInputs && ev.grade ? (
                          <div className="inline-flex flex-col items-end">
                            <span
                              className={`px-2 py-0.5 border-2 text-xs font-mono font-bold tabular-nums ${getGradeBadgeClasses(
                                ev.grade
                              )}`}
                            >
                              {ev.grade} · {ev.total100}
                            </span>
                            {ev.failReason === 'LOW_SEE' && (
                              <span className="text-[10px] text-[#FF4B26] mt-0.5 font-medium">
                                SEE &lt; 21
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs font-mono text-[#52525B]">--</span>
                        )}
                      </td>
                    </>
                    )
                  ) : (
                    <>
                      {/* Attendance % */}
                      <td className="py-2.5 px-2 text-center align-middle">
                        <input
                          aria-label={`${course.courseTitle} attendance percentage`}
                          type="number"
                          min={0}
                          max={100}
                          placeholder="%"
                          value={course.attendancePct}
                          onChange={(e) =>
                            onUpdateCourse(course.id, {
                              attendancePct: parseNumericInput(e.target.value, 100),
                            })
                          }
                          className="w-14 h-9 px-1 bg-[#1F1F1F] border-2 border-[#2E2E2E] focus:border-[#FF4B26] text-white text-xs font-mono tabular-nums text-center focus:outline-none"
                        />
                      </td>

                      {/* Official Grade Selector + Supply Simulator */}
                      <td className="py-2.5 px-3 align-middle">
                        <div className="flex items-center gap-2">
                          <select
                            aria-label={`${course.courseTitle} official grade`}
                            value={course.actualGrade}
                            onChange={(e) =>
                              onUpdateCourse(course.id, {
                                actualGrade: e.target.value as LetterGrade | '',
                                simulatedClearGrade: '',
                              })
                            }
                            className={`h-9 px-2.5 border-2 text-xs font-mono font-bold focus:outline-none cursor-pointer ${getGradeBadgeClasses(
                              course.actualGrade || null
                            )}`}
                          >
                            {GRADE_OPTIONS.map((g) => (
                              <option key={g || 'empty'} value={g} className="bg-[#161616] text-white">
                                {g || '-- Grade --'}
                              </option>
                            ))}
                          </select>

                          {ev.isBacklog && (
                            <select
                              aria-label={`Simulate clearing supply exam for ${course.courseTitle}`}
                              value={course.simulatedClearGrade}
                              onChange={(e) =>
                                onUpdateCourse(course.id, {
                                  simulatedClearGrade: e.target.value as LetterGrade | '',
                                })
                              }
                              className="h-9 px-2 bg-[#0D0D0D] border-2 border-[#FF4B26] text-[#FF4B26] text-xs font-mono font-semibold focus:outline-none cursor-pointer"
                            >
                              {SUPPLY_CLEAR_OPTIONS.map((g) => (
                                <option key={g || 'none'} value={g} className="bg-[#161616] text-white">
                                  {g ? `Supply → ${g}` : 'Simulate Clear'}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>

                      {/* Classification */}
                      <td className="py-2.5 px-3 text-xs text-[#A1A1AA] align-middle">
                        {getGradeClassification(ev.grade)}
                      </td>

                      {/* Credit Points */}
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-xs text-white align-middle">
                        {ev.hasInputs ? `${ev.creditPoints}/${ev.maxCreditPoints}` : '--'}
                      </td>
                    </>
                  )}

                  {/* Remove Row */}
                  <td className="py-2.5 px-2 text-center align-middle">
                    <button
                      type="button"
                      aria-label={`Delete ${course.courseTitle}`}
                      onClick={() => onRemoveCourse(course.id)}
                      className="p-1.5 text-[#A1A1AA] hover:text-[#FF4B26] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Neo-Brutalist Cards (<768px) */}
      <div className="md:hidden space-y-3">
        {evaluatedCourses.map((ev) => {
          const { course } = ev;
          const isLowConf = course.confidence === 'LOW';
          return (
            <div
              key={course.id}
              className={`bg-[#0D0D0D] border-2 p-3.5 ${
                isLowConf ? 'border-[#F59E0B]' : 'border-[#2E2E2E]'
              }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div>
                  <div className="text-[11px] font-mono text-[#A1A1AA] flex items-center gap-1.5">
                    <span>{course.courseCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{course.credits} Cr</span>
                    {getTagLabel(course) && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FF4B26] font-bold">
                          {getTagLabel(course)}
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-white mt-0.5">
                    {course.courseTitle}
                  </h3>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {isLowConf && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCourse(course.id, { confidence: 'HIGH' })
                      }
                      className="px-2 py-1 bg-[#F59E0B] text-black text-[11px] font-bold cursor-pointer"
                    >
                      Verify
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Delete ${course.courseTitle}`}
                    onClick={() => onRemoveCourse(course.id)}
                    className="p-2 text-[#A1A1AA] hover:text-[#FF4B26] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {mode === 'CIE_PREDICTOR' ? (
                course.evalScheme === 'AUDIT' || course.credits === 0 ? (
                  <div className="text-xs text-[#A1A1AA] py-2 border-t border-[#2E2E2E]">
                    Mandatory Non-Credit Audit Course (SE-I 50 + SE-II 50 · 0 Credits · Excluded from SGPA)
                  </div>
                ) : (
                <div className="space-y-3">
                  {course.isLab ? (
                    <div className="flex items-center justify-between gap-3">
                      <label
                        htmlFor={`m-lab-cie-${course.id}`}
                        className="text-xs text-[#A1A1AA]"
                      >
                        {getDirectCieLabel(course)}
                      </label>
                      <input
                        id={`m-lab-cie-${course.id}`}
                        type="number"
                        min={0}
                        max={40}
                        step="0.5"
                        placeholder="0-40"
                        value={course.directCie40}
                        onChange={(e) =>
                          onUpdateCourse(course.id, {
                            directCie40: parseNumericInput(e.target.value, 40),
                          })
                        }
                        className="w-24 h-11 px-2 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-sm font-mono tabular-nums text-center"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-5 gap-1.5">
                      <div>
                        <label
                          htmlFor={`m-se1-${course.id}`}
                          className="block text-[10px] text-[#A1A1AA] mb-1"
                        >
                          SE-1
                        </label>
                        <input
                          id={`m-se1-${course.id}`}
                          type="number"
                          min={0}
                          max={30}
                          step="0.5"
                          placeholder="0"
                          value={course.se1}
                          onChange={(e) =>
                            onUpdateCourse(course.id, {
                              se1: parseNumericInput(e.target.value, 30),
                            })
                          }
                          className="w-full h-11 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums text-center"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`m-se2-${course.id}`}
                          className="block text-[10px] text-[#A1A1AA] mb-1"
                        >
                          SE-2
                        </label>
                        <input
                          id={`m-se2-${course.id}`}
                          type="number"
                          min={0}
                          max={30}
                          step="0.5"
                          disabled={se2Mode === 'MIRROR_SE1'}
                          placeholder="0"
                          value={se2Mode === 'MIRROR_SE1' ? course.se1 : course.se2}
                          onChange={(e) =>
                            onUpdateCourse(course.id, {
                              se2: parseNumericInput(e.target.value, 30),
                            })
                          }
                          className="w-full h-11 bg-[#1F1F1F] border-2 border-[#2E2E2E] disabled:opacity-50 text-white text-xs font-mono tabular-nums text-center"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`m-ca1-${course.id}`}
                          className="block text-[10px] text-[#A1A1AA] mb-1"
                        >
                          CA-1
                        </label>
                        <input
                          id={`m-ca1-${course.id}`}
                          type="number"
                          min={0}
                          max={5}
                          step="0.5"
                          placeholder="0"
                          value={course.ca1}
                          onChange={(e) =>
                            onUpdateCourse(course.id, {
                              ca1: parseNumericInput(e.target.value, 5),
                            })
                          }
                          className="w-full h-11 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums text-center"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`m-ca2-${course.id}`}
                          className="block text-[10px] text-[#A1A1AA] mb-1"
                        >
                          CA-2
                        </label>
                        <input
                          id={`m-ca2-${course.id}`}
                          type="number"
                          min={0}
                          max={5}
                          step="0.5"
                          placeholder="0"
                          value={course.ca2}
                          onChange={(e) =>
                            onUpdateCourse(course.id, {
                              ca2: parseNumericInput(e.target.value, 5),
                            })
                          }
                          className="w-full h-11 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums text-center"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`m-ela-${course.id}`}
                          className="block text-[10px] text-[#A1A1AA] mb-1"
                        >
                          ELA
                        </label>
                        <input
                          id={`m-ela-${course.id}`}
                          type="number"
                          min={0}
                          max={5}
                          step="0.5"
                          placeholder="0"
                          value={course.ela}
                          onChange={(e) =>
                            onUpdateCourse(course.id, {
                              ela: parseNumericInput(e.target.value, 5),
                            })
                          }
                          className="w-full h-11 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums text-center"
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <span className="text-xs font-mono tabular-nums text-[#A1A1AA]">
                      CIE: <strong className="text-white">{ev.cie40.toFixed(1)}/40</strong>
                    </span>
                    <div className="flex items-center gap-2">
                      <label htmlFor={`m-att-${course.id}`} className="text-xs text-[#A1A1AA]">
                        Att %
                      </label>
                      <input
                        id={`m-att-${course.id}`}
                        type="number"
                        min={0}
                        max={100}
                        placeholder="%"
                        value={course.attendancePct}
                        onChange={(e) =>
                          onUpdateCourse(course.id, {
                            attendancePct: parseNumericInput(e.target.value, 100),
                          })
                        }
                        className="w-16 h-10 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums text-center"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-[#A1A1AA]">SEE Projection (/60)</span>
                      <span className="font-mono tabular-nums font-bold text-white">
                        {course.seeMarks === '' ? '--' : `${course.seeMarks}/60`}
                        {ev.hasInputs && ev.grade ? ` · ${ev.grade} (${ev.total100})` : ''}
                      </span>
                    </div>
                    <input
                      aria-label={`${course.courseTitle} SEE marks slider`}
                      type="range"
                      min={0}
                      max={60}
                      step={1}
                      value={course.seeMarks === '' ? 0 : course.seeMarks}
                      onChange={(e) =>
                        onUpdateCourse(course.id, {
                          seeMarks: Number(e.target.value),
                        })
                      }
                      className="brutal-slider w-full"
                    />
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {ev.clutchTargets
                      .filter((t) => ['O', 'A+', 'A', 'B+', 'C'].includes(t.grade))
                      .map((target) => (
                        <button
                          key={target.grade}
                          type="button"
                          disabled={target.lockedOut}
                          onClick={() =>
                            onUpdateCourse(course.id, {
                              seeMarks: target.requiredSee,
                            })
                          }
                          className={`py-2 border-2 text-xs font-mono tabular-nums text-center ${
                            target.lockedOut
                              ? 'border-[#2E2E2E] bg-[#161616] text-[#52525B]'
                              : 'border-[#2E2E2E] bg-[#1F1F1F] text-white active:border-[#FF4B26]'
                          }`}
                        >
                          {target.grade}: {target.lockedOut ? 'LOCK' : target.requiredSee}
                        </button>
                      ))}
                  </div>
                </div>
                )
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`${course.courseTitle} official grade`}
                      value={course.actualGrade}
                      onChange={(e) =>
                        onUpdateCourse(course.id, {
                          actualGrade: e.target.value as LetterGrade | '',
                          simulatedClearGrade: '',
                        })
                      }
                      className={`flex-1 h-11 px-3 border-2 text-xs font-mono font-bold ${getGradeBadgeClasses(
                        course.actualGrade || null
                      )}`}
                    >
                      {GRADE_OPTIONS.map((g) => (
                        <option key={g || 'empty'} value={g} className="bg-[#161616] text-white">
                          {g || '-- Select Grade --'}
                        </option>
                      ))}
                    </select>

                    <input
                      aria-label={`${course.courseTitle} attendance percentage`}
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Att %"
                      value={course.attendancePct}
                      onChange={(e) =>
                        onUpdateCourse(course.id, {
                          attendancePct: parseNumericInput(e.target.value, 100),
                        })
                      }
                      className="w-20 h-11 bg-[#1F1F1F] border-2 border-[#2E2E2E] text-white text-xs font-mono tabular-nums text-center"
                    />
                  </div>

                  {ev.isBacklog && (
                    <select
                      aria-label={`Simulate clearing supply exam for ${course.courseTitle}`}
                      value={course.simulatedClearGrade}
                      onChange={(e) =>
                        onUpdateCourse(course.id, {
                          simulatedClearGrade: e.target.value as LetterGrade | '',
                        })
                      }
                      className="w-full h-11 px-3 bg-[#161616] border-2 border-[#FF4B26] text-[#FF4B26] text-xs font-mono font-bold"
                    >
                      {SUPPLY_CLEAR_OPTIONS.map((g) => (
                        <option key={g || 'none'} value={g} className="bg-[#161616] text-white">
                          {g ? `Supply Clear → ${g}` : 'Simulate Supply Clear Grade'}
                        </option>
                      ))}
                    </select>
                  )}

                  <div className="text-xs text-[#A1A1AA]">
                    {getGradeClassification(ev.grade)}
                  </div>
                </div>
              )}

              {ev.attendanceAlert !== 'NONE' && (
                <div className="mt-2.5 text-xs font-bold text-[#FF4B26] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {ev.attendanceAlert === 'DETAINED_COOKED'
                      ? 'DETAINED + COOKED (<75% Attendance + Low Score)'
                      : 'DETENTION RISK (<75% Attendance)'}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      </>
      )}
    </section>
  );
};
