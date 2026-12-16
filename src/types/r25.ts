export type BranchCode =
  | 'CSE'
  | 'AIML'
  | 'DS'
  | 'CYS'
  | 'IOT'
  | 'AIDS'
  | 'CSBS'
  | 'IT'
  | 'ECE'
  | 'ECE_VLSI'
  | 'EEE'
  | 'EIE'
  | 'ME'
  | 'CE'
  | 'AE'
  | 'BIOTECH'
  | 'RAI';

export type SemesterCode =
  | '1-1'
  | '1-2'
  | '2-1'
  | '2-2'
  | '3-1'
  | '3-2'
  | '4-1'
  | '4-2';

export type CalculatorMode = 'CIE_PREDICTOR' | 'SEM_RESULT';

export type Se2ProjectionMode = 'MANUAL' | 'MIRROR_SE1';

export type LetterGrade = 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'F' | 'Ab';

export type ConfidenceLevel = 'HIGH' | 'LOW';

export type RoastPerspective = 'genz' | 'placement' | 'relatives';

export type EvalScheme = 'THEORY' | 'LAB' | 'DRAWING' | 'CIE_DIRECT' | 'AUDIT';

export interface R25CourseTemplate {
  courseCode: string;
  courseTitle: string;
  credits: number;
  isLab: boolean;
  evalScheme?: EvalScheme;
}

export interface CourseEntry extends R25CourseTemplate {
  id: string;
  se1: number | '';
  se2: number | '';
  ca1: number | '';
  ca2: number | '';
  ela: number | '';
  directCie40: number | '';
  seeMarks: number | '';
  actualGrade: LetterGrade | '';
  attendancePct: number | '';
  simulatedClearGrade: LetterGrade | '';
  confidence?: ConfidenceLevel;
  confidenceFields?: Array<'se1' | 'se2' | 'ca1' | 'ca2' | 'ela' | 'directCie40' | 'actualGrade' | 'credits'>;
  isCustom?: boolean;
}

export interface ClutchTarget {
  grade: 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C';
  minTotal: number;
  gradePoints: number;
  requiredSee: number;
  lockedOut: boolean;
}

export interface EvaluatedCourse {
  course: CourseEntry;
  hasInputs: boolean;
  cie40: number;
  see60: number;
  total100: number;
  grade: LetterGrade | null;
  gradePoints: number;
  creditPoints: number;
  maxCreditPoints: number;
  auraPointsLost: number;
  passed: boolean;
  isBacklog: boolean;
  failReason: 'NONE' | 'LOW_SEE' | 'LOW_TOTAL' | 'BOTH' | 'ABSENT';
  attendanceAlert: 'NONE' | 'DETENTION_RISK' | 'DETAINED_COOKED';
  clutchTargets: ClutchTarget[];
  simulatedGrade: LetterGrade | null;
  simulatedGradePoints: number;
}

export interface SemesterEvaluation {
  evaluatedCourses: EvaluatedCourse[];
  totalCredits: number;
  attemptedCredits: number;
  earnedCredits: number;
  sgpa: number;
  simulatedSgpa: number;
  hasAnyActiveInput: boolean;
  backlogCount: number;
  detainedCount: number;
  biggestAuraDrain: EvaluatedCourse | null;
  totalCreditPointsLost: number;
}

export interface SavedSemesterRecord {
  key: string; // e.g. "CSE::1-1"
  branch: BranchCode;
  semester: SemesterCode;
  mode: CalculatorMode;
  courses: CourseEntry[];
  sgpa: number;
  credits: number;
  earnedCredits: number;
  backlogCount: number;
  updatedAt: string;
}

export interface MidSemPredictionSnapshot {
  key: string; // e.g. "CSE::2-1"
  branch: BranchCode;
  semester: SemesterCode;
  savedAt: string;
  courses: Array<{
    courseCode: string;
    courseTitle: string;
    credits: number;
    cie40: number;
    projectedSee: number;
    projectedGrade: LetterGrade;
    neededForAPlus: number;
    neededForO: number;
  }>;
}

export interface PredictionRealityDiff {
  courseCode: string;
  courseTitle: string;
  cie40: number;
  neededForAPlus: number;
  neededForO: number;
  projectedGrade: LetterGrade;
  actualGrade: LetterGrade;
  verdict: string;
  deltaPoints: number;
}

export interface ParsedEduprimeCourse {
  courseCode: string;
  courseTitle: string;
  credits: number | null;
  isLab: boolean;
  se1: number | null;
  se2: number | null;
  ca1: number | null;
  ca2: number | null;
  ela: number | null;
  directCie40: number | null;
  actualGrade: LetterGrade | null;
  confidence: ConfidenceLevel;
}

export interface EduprimeParseResponse {
  screenshotType: 'SESSIONAL_CIE' | 'SEMESTER_RESULT';
  detectedBranch: BranchCode | 'UNKNOWN';
  detectedSemester: SemesterCode | 'UNKNOWN';
  courses: ParsedEduprimeCourse[];
}
