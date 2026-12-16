import { getCurriculumFor } from '../data/r25Curriculum';
import type {
  BranchCode,
  CalculatorMode,
  ClutchTarget,
  CourseEntry,
  EvaluatedCourse,
  LetterGrade,
  MidSemPredictionSnapshot,
  PredictionRealityDiff,
  SavedSemesterRecord,
  Se2ProjectionMode,
  SemesterCode,
  SemesterEvaluation,
} from '../types/r25';

export const GRADE_POINTS: Record<LetterGrade, number> = {
  O: 10,
  'A+': 9,
  A: 8,
  'B+': 7,
  B: 6,
  C: 5,
  F: 0,
  Ab: 0,
};

export const CLUTCH_BANDS: Array<{
  grade: 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C';
  minTotal: number;
  gradePoints: number;
}> = [
  { grade: 'O', minTotal: 90, gradePoints: 10 },
  { grade: 'A+', minTotal: 80, gradePoints: 9 },
  { grade: 'A', minTotal: 70, gradePoints: 8 },
  { grade: 'B+', minTotal: 60, gradePoints: 7 },
  { grade: 'B', minTotal: 50, gradePoints: 6 },
  { grade: 'C', minTotal: 40, gradePoints: 5 },
];

export const R25_PASS_SEE_MIN = 21; // 35% of 60
export const R25_PASS_TOTAL_MIN = 40; // 40% of 100

export function clampNumber(value: number, min: number, max: number): number {
  if (Number.isNaN(value) || !Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function numOrZero(val: number | '' | null | undefined): number {
  if (val === '' || val === null || val === undefined) return 0;
  const parsed = Number(val);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function hasCieInputs(course: CourseEntry): boolean {
  return (
    course.se1 !== '' ||
    course.se2 !== '' ||
    course.ca1 !== '' ||
    course.ca2 !== '' ||
    course.ela !== '' ||
    course.directCie40 !== ''
  );
}

/**
 * Exact VNR VJIET R25 CIE calculation out of 40:
 * - Theory: ((SE1 + SE2) / 2) + ((CA1 + CA2) / 2) + ELA, capped at 40
 * - Lab: Direct CIE (0-40) capped at 40
 */
export function computeCourseCie40(
  course: CourseEntry,
  se2Mode: Se2ProjectionMode = 'MANUAL'
): number {
  if (course.isLab) {
    if (course.directCie40 !== '') {
      return round2(clampNumber(numOrZero(course.directCie40), 0, 40));
    }
    // Fallback if individual components were parsed into a lab row
    const se1 = clampNumber(numOrZero(course.se1), 0, 30);
    const se2 =
      se2Mode === 'MIRROR_SE1' && course.se2 === ''
        ? se1
        : clampNumber(numOrZero(course.se2), 0, 30);
    const ca1 = clampNumber(numOrZero(course.ca1), 0, 5);
    const ca2 = clampNumber(numOrZero(course.ca2), 0, 5);
    const ela = clampNumber(numOrZero(course.ela), 0, 5);
    return round2(Math.min(40, (se1 + se2) / 2 + (ca1 + ca2) / 2 + ela));
  }

  // If directCie40 was supplied without component breakdown
  if (
    course.directCie40 !== '' &&
    course.se1 === '' &&
    course.se2 === '' &&
    course.ca1 === '' &&
    course.ca2 === '' &&
    course.ela === ''
  ) {
    return round2(clampNumber(numOrZero(course.directCie40), 0, 40));
  }

  const se1 = clampNumber(numOrZero(course.se1), 0, 30);
  const se2 =
    se2Mode === 'MIRROR_SE1'
      ? se1
      : clampNumber(numOrZero(course.se2), 0, 30);
  const ca1 = clampNumber(numOrZero(course.ca1), 0, 5);
  const ca2 = clampNumber(numOrZero(course.ca2), 0, 5);
  const ela = clampNumber(numOrZero(course.ela), 0, 5);

  const raw = (se1 + se2) / 2 + (ca1 + ca2) / 2 + ela;
  return round2(Math.min(40, raw));
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Computes Clutch Mode Required SEE targets for O, A+, A, B+, B, C:
 * Required_SEE = max(21, ceil(T - CIE_40)).
 * If > 60, lockedOut = true.
 */
export function computeClutchTargets(cie40: number): ClutchTarget[] {
  const clampedCie = clampNumber(cie40, 0, 40);
  return CLUTCH_BANDS.map((band) => {
    const requiredSee = Math.max(
      R25_PASS_SEE_MIN,
      Math.ceil(band.minTotal - clampedCie)
    );
    return {
      grade: band.grade,
      minTotal: band.minTotal,
      gradePoints: band.gradePoints,
      requiredSee,
      lockedOut: requiredSee > 60,
    };
  });
}

/**
 * Evaluates R25 letter grade and pass/fail status from CIE (0-40) and SEE (0-60).
 * Enforces BOTH SEE >= 21 (35%) AND Total >= 40 (40%).
 */
export function evaluateMarksToGrade(
  cie40: number,
  see60: number
): {
  total100: number;
  grade: LetterGrade;
  gradePoints: number;
  passed: boolean;
  failReason: 'NONE' | 'LOW_SEE' | 'LOW_TOTAL' | 'BOTH';
} {
  const clampedCie = clampNumber(cie40, 0, 40);
  const clampedSee = clampNumber(see60, 0, 60);
  const total100 = round2(clampedCie + clampedSee);

  const lowSee = clampedSee < R25_PASS_SEE_MIN;
  const lowTotal = total100 < R25_PASS_TOTAL_MIN;

  if (lowSee || lowTotal) {
    return {
      total100,
      grade: 'F',
      gradePoints: 0,
      passed: false,
      failReason: lowSee && lowTotal ? 'BOTH' : lowSee ? 'LOW_SEE' : 'LOW_TOTAL',
    };
  }

  let grade: LetterGrade = 'C';
  if (total100 >= 90) grade = 'O';
  else if (total100 >= 80) grade = 'A+';
  else if (total100 >= 70) grade = 'A';
  else if (total100 >= 60) grade = 'B+';
  else if (total100 >= 50) grade = 'B';
  else grade = 'C';

  return {
    total100,
    grade,
    gradePoints: GRADE_POINTS[grade],
    passed: true,
    failReason: 'NONE',
  };
}

export function getGradeClassification(grade: LetterGrade | null): string {
  switch (grade) {
    case 'O':
      return 'Academic Weapon — Curve Ruiner';
    case 'A+':
      return '9-Pointer Safe — Minimal Aura Loss';
    case 'A':
      return 'Danger Zone — The 8.9 CGPA Trap';
    case 'B+':
      return 'Aggressively Mid — Backbench Survivor';
    case 'B':
      return 'Barely Breathing — Lock In Next Sem';
    case 'C':
      return 'Borderline Pass — Pure Luck';
    case 'F':
    case 'Ab':
      return 'COOKED — Supply Exam Arc';
    default:
      return 'Awaiting Marks';
  }
}

export function computeAttendanceAlert(
  attendancePct: number | '',
  cie40: number,
  hasCie: boolean,
  grade: LetterGrade | null
): 'NONE' | 'DETENTION_RISK' | 'DETAINED_COOKED' {
  if (attendancePct === '') return 'NONE';
  const pct = clampNumber(numOrZero(attendancePct), 0, 100);
  if (pct >= 75) return 'NONE';

  const isLowCie = hasCie && cie40 < 20;
  const isFailing = grade === 'F' || grade === 'Ab';
  if (isLowCie || isFailing) {
    return 'DETAINED_COOKED';
  }
  return 'DETENTION_RISK';
}

export function evaluateSemester(
  courses: CourseEntry[],
  mode: CalculatorMode,
  se2Mode: Se2ProjectionMode = 'MANUAL'
): SemesterEvaluation {
  let totalCredits = 0;
  let attemptedCredits = 0;
  let earnedCredits = 0;
  let weightedPoints = 0;
  let simulatedWeightedPoints = 0;
  let backlogCount = 0;
  let detainedCount = 0;
  let totalCreditPointsLost = 0;
  let hasAnyActiveInput = false;

  const evaluatedCourses: EvaluatedCourse[] = courses.map((course) => {
    const credits = Math.max(0, Number(course.credits) || 0);
    const isAudit = course.evalScheme === 'AUDIT' || credits === 0;
    totalCredits = round2(totalCredits + credits);

    const ciePresent = hasCieInputs(course);
    const cie40 = computeCourseCie40(course, se2Mode);
    const clutchTargets = computeClutchTargets(cie40);

    let hasInputs = false;
    let see60 = 0;
    let total100 = cie40;
    let grade: LetterGrade | null = null;
    let gradePoints = 0;
    let passed = true;
    let isBacklog = false;
    let failReason: EvaluatedCourse['failReason'] = 'NONE';

    if (mode === 'CIE_PREDICTOR') {
      if (!isAudit) {
        see60 = clampNumber(numOrZero(course.seeMarks), 0, 60);
        hasInputs = course.seeMarks !== '';
        if (hasInputs) {
          hasAnyActiveInput = true;
          const evalRes = evaluateMarksToGrade(cie40, see60);
          total100 = evalRes.total100;
          grade = evalRes.grade;
          gradePoints = evalRes.gradePoints;
          passed = evalRes.passed;
          isBacklog = !passed;
          failReason = evalRes.failReason;
        }
      }
    } else {
      hasInputs = course.actualGrade !== '';
      if (hasInputs && course.actualGrade !== '') {
        grade = course.actualGrade;
        gradePoints = GRADE_POINTS[grade];
        isBacklog = grade === 'F' || grade === 'Ab';
        passed = !isBacklog;
        failReason = grade === 'Ab' ? 'ABSENT' : grade === 'F' ? 'BOTH' : 'NONE';
        if (credits > 0 || isBacklog) {
          hasAnyActiveInput = true;
        }
      }
    }

    const simulatedGrade: LetterGrade | null =
      isBacklog && course.simulatedClearGrade !== ''
        ? course.simulatedClearGrade
        : grade;
    const simulatedGradePoints =
      simulatedGrade !== null ? GRADE_POINTS[simulatedGrade] : 0;

    const maxCreditPoints = round2(credits * 10);
    const creditPoints = hasInputs ? round2(credits * gradePoints) : 0;
    const auraPointsLost = hasInputs ? round2(maxCreditPoints - creditPoints) : 0;

    if (hasInputs) {
      attemptedCredits = round2(attemptedCredits + credits);
      weightedPoints = round2(weightedPoints + creditPoints);
      simulatedWeightedPoints = round2(
        simulatedWeightedPoints + credits * simulatedGradePoints
      );
      totalCreditPointsLost = round2(totalCreditPointsLost + auraPointsLost);
      if (passed) {
        earnedCredits = round2(earnedCredits + credits);
      }
      if (isBacklog) {
        backlogCount += 1;
      }
    }

    const attendanceAlert = computeAttendanceAlert(
      course.attendancePct,
      cie40,
      ciePresent,
      grade
    );
    if (attendanceAlert === 'DETAINED_COOKED') {
      detainedCount += 1;
    }

    return {
      course,
      hasInputs,
      cie40,
      see60,
      total100,
      grade,
      gradePoints,
      creditPoints,
      maxCreditPoints,
      auraPointsLost,
      passed,
      isBacklog,
      failReason,
      attendanceAlert,
      clutchTargets,
      simulatedGrade,
      simulatedGradePoints,
    };
  });

  const sgpa =
    attemptedCredits > 0 ? round2(weightedPoints / attemptedCredits) : 0;
  const simulatedSgpa =
    attemptedCredits > 0
      ? round2(simulatedWeightedPoints / attemptedCredits)
      : 0;

  let biggestAuraDrain: EvaluatedCourse | null = null;
  for (const ev of evaluatedCourses) {
    if (!ev.hasInputs || ev.auraPointsLost <= 0) continue;
    if (
      !biggestAuraDrain ||
      ev.auraPointsLost > biggestAuraDrain.auraPointsLost
    ) {
      biggestAuraDrain = ev;
    }
  }

  return {
    evaluatedCourses,
    totalCredits,
    attemptedCredits,
    earnedCredits,
    sgpa,
    simulatedSgpa,
    hasAnyActiveInput,
    backlogCount,
    detainedCount,
    biggestAuraDrain,
    totalCreditPointsLost,
  };
}

export function createEmptyCoursesFor(
  branch: BranchCode,
  semester: SemesterCode
): CourseEntry[] {
  const templates = getCurriculumFor(branch, semester);
  return templates.map((tpl, idx) => ({
    ...tpl,
    id: `${branch}-${semester}-${tpl.courseCode}-${idx}`,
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
  }));
}

export interface CumulativeCgpaResult {
  cgpa: number;
  totalCreditsAttempted: number;
  totalCreditsEarned: number;
  totalBacklogs: number;
  semestersCount: number;
}

export function computeCumulativeCgpa(
  savedSemesters: SavedSemesterRecord[]
): CumulativeCgpaResult {
  let totalWeighted = 0;
  let totalAttempted = 0;
  let totalEarned = 0;
  let totalBacklogs = 0;

  for (const sem of savedSemesters) {
    if (sem.credits <= 0) continue;
    totalWeighted += sem.sgpa * sem.credits;
    totalAttempted += sem.credits;
    totalEarned += sem.earnedCredits;
    totalBacklogs += sem.backlogCount;
  }

  return {
    cgpa: totalAttempted > 0 ? round2(totalWeighted / totalAttempted) : 0,
    totalCreditsAttempted: round2(totalAttempted),
    totalCreditsEarned: round2(totalEarned),
    totalBacklogs,
    semestersCount: savedSemesters.length,
  };
}

export interface ReverseTargetResult {
  targetCgpa: number;
  requiredAvgSgpa: number;
  feasible: boolean;
  alreadyAchieved: boolean;
  message: string;
}

export function solveReverseTargetCgpa(
  currentCgpa: number,
  completedCredits: number,
  remainingCredits: number,
  targetCgpa: number
): ReverseTargetResult {
  if (remainingCredits <= 0) {
    return {
      targetCgpa,
      requiredAvgSgpa: 0,
      feasible: currentCgpa >= targetCgpa,
      alreadyAchieved: currentCgpa >= targetCgpa,
      message:
        currentCgpa >= targetCgpa
          ? `Already above ${targetCgpa.toFixed(2)} CGPA.`
          : `No remaining credits left to reach ${targetCgpa.toFixed(2)}.`,
    };
  }

  const totalFutureCredits = completedCredits + remainingCredits;
  const requiredPoints =
    targetCgpa * totalFutureCredits - currentCgpa * completedCredits;
  const requiredAvgSgpa = round2(requiredPoints / remainingCredits);

  if (requiredAvgSgpa <= 0) {
    return {
      targetCgpa,
      requiredAvgSgpa: 0,
      feasible: true,
      alreadyAchieved: true,
      message: `Locked in: even passing clears ${targetCgpa.toFixed(2)}.`,
    };
  }

  if (requiredAvgSgpa > 10) {
    return {
      targetCgpa,
      requiredAvgSgpa,
      feasible: false,
      alreadyAchieved: false,
      message: `Mathematically impossible (${requiredAvgSgpa.toFixed(2)} SGPA needed, max is 10.00).`,
    };
  }

  return {
    targetCgpa,
    requiredAvgSgpa,
    feasible: true,
    alreadyAchieved: false,
    message: `Need ${requiredAvgSgpa.toFixed(2)} avg SGPA across remaining ${remainingCredits} credits.`,
  };
}

export function comparePredictionVsReality(
  prediction: MidSemPredictionSnapshot | null,
  resultCourses: CourseEntry[]
): PredictionRealityDiff[] {
  if (!prediction) return [];

  const resultMap = new Map<string, CourseEntry>();
  for (const rc of resultCourses) {
    if (rc.actualGrade !== '') {
      resultMap.set(rc.courseCode.trim().toUpperCase(), rc);
    }
  }

  const diffs: PredictionRealityDiff[] = [];
  for (const pred of prediction.courses) {
    const match = resultMap.get(pred.courseCode.trim().toUpperCase());
    if (!match || match.actualGrade === '') continue;

    const actualGrade = match.actualGrade;
    const predPoints = GRADE_POINTS[pred.projectedGrade];
    const actualPoints = GRADE_POINTS[actualGrade];
    const deltaPoints = actualPoints - predPoints;

    let verdict = '';
    if (actualGrade === 'F' || actualGrade === 'Ab') {
      verdict = `Projected ${pred.projectedGrade} (needed ${pred.neededForAPlus}/60 for A+), ended in ${actualGrade} — Brutal F`;
    } else if (deltaPoints >= 2) {
      verdict = `Needed ${pred.neededForAPlus}/60 for A+, clutched ${actualGrade} — Generational Comeback`;
    } else if (deltaPoints === 1) {
      verdict = `Projected ${pred.projectedGrade} with ${pred.cie40}/40 CIE, pulled ${actualGrade} — Rare W`;
    } else if (deltaPoints === 0) {
      verdict = `Predicted ${pred.projectedGrade}, landed ${actualGrade} — Spot-on Script`;
    } else {
      verdict = `Projected ${pred.projectedGrade} (needed ${pred.neededForAPlus}/60 for A+), slipped to ${actualGrade} — Aura Drop`;
    }

    diffs.push({
      courseCode: pred.courseCode,
      courseTitle: pred.courseTitle,
      cie40: pred.cie40,
      neededForAPlus: pred.neededForAPlus,
      neededForO: pred.neededForO,
      projectedGrade: pred.projectedGrade,
      actualGrade,
      verdict,
      deltaPoints,
    });
  }

  return diffs;
}
