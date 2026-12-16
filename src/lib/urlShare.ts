import { lookupR25CourseByCode } from '../data/r25Curriculum';
import type {
  BranchCode,
  CalculatorMode,
  CourseEntry,
  MidSemPredictionSnapshot,
  SavedSemesterRecord,
  Se2ProjectionMode,
  SemesterCode,
} from '../types/r25';

export interface ShareableWorkspacePayload {
  v: 1;
  branch: BranchCode;
  semester: SemesterCode;
  mode: CalculatorMode;
  se2Mode: Se2ProjectionMode;
  courses: Array<{
    code: string;
    title: string;
    cr: number;
    lab: boolean;
    se1: number | '';
    se2: number | '';
    ca1: number | '';
    ca2: number | '';
    ela: number | '';
    d40: number | '';
    see: number | '';
    grd: string;
    att: number | '';
    custom?: boolean;
  }>;
}

const ACTIVE_STATE_KEY = 'vnr_r25_active_workspace_v2';
const SAVED_SEMESTERS_KEY = 'vnr_r25_saved_semesters_v1';
const PREDICTIONS_KEY = 'vnr_r25_midsem_predictions_v1';

export interface PersistedWorkspaceState {
  branch: BranchCode;
  semester: SemesterCode;
  mode: CalculatorMode;
  se2Mode: Se2ProjectionMode;
  coursesBySem: Record<string, CourseEntry[]>;
}

export function loadWorkspaceState(): PersistedWorkspaceState | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedWorkspaceState;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: PersistedWorkspaceState): void {
  try {
    window.localStorage.setItem(ACTIVE_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors cleanly
  }
}

export function loadSavedSemesters(): SavedSemesterRecord[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SEMESTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSavedSemesters(records: SavedSemesterRecord[]): void {
  try {
    window.localStorage.setItem(SAVED_SEMESTERS_KEY, JSON.stringify(records));
  } catch {
    // Ignore quota errors
  }
}

export function loadMidSemPredictions(): Record<string, MidSemPredictionSnapshot> {
  try {
    const raw = window.localStorage.getItem(PREDICTIONS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, MidSemPredictionSnapshot>;
  } catch {
    return {};
  }
}

export function saveMidSemPrediction(snapshot: MidSemPredictionSnapshot): void {
  try {
    const current = loadMidSemPredictions();
    current[snapshot.key] = snapshot;
    window.localStorage.setItem(PREDICTIONS_KEY, JSON.stringify(current));
  } catch {
    // Ignore quota errors
  }
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const normalized = b64.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  const binary = atob(normalized + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeSharePayload(
  branch: BranchCode,
  semester: SemesterCode,
  mode: CalculatorMode,
  se2Mode: Se2ProjectionMode,
  courses: CourseEntry[]
): string {
  const payload: ShareableWorkspacePayload = {
    v: 1,
    branch,
    semester,
    mode,
    se2Mode,
    courses: courses.map((c) => ({
      code: c.courseCode,
      title: c.courseTitle,
      cr: c.credits,
      lab: c.isLab,
      se1: c.se1,
      se2: c.se2,
      ca1: c.ca1,
      ca2: c.ca2,
      ela: c.ela,
      d40: c.directCie40,
      see: c.seeMarks,
      grd: c.actualGrade,
      att: c.attendancePct,
      custom: c.isCustom,
    })),
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeSharePayload(encoded: string): {
  branch: BranchCode;
  semester: SemesterCode;
  mode: CalculatorMode;
  se2Mode: Se2ProjectionMode;
  courses: CourseEntry[];
} | null {
  try {
    const json = fromBase64Url(encoded.trim());
    const parsed = JSON.parse(json) as ShareableWorkspacePayload;
    if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.courses)) {
      return null;
    }
    const courses: CourseEntry[] = parsed.courses.map((item, idx) => {
      const code = String(item.code || `CUSTOM-${idx + 1}`);
      const ref = lookupR25CourseByCode(code);
      return {
        id: `shared-${parsed.branch}-${parsed.semester}-${code}-${idx}`,
        courseCode: code,
        courseTitle: String(item.title || ref?.courseTitle || 'Course'),
        credits:
          typeof item.cr === 'number' && Number.isFinite(item.cr)
            ? item.cr
            : (ref?.credits ?? 3),
        isLab: Boolean(item.lab),
        evalScheme: ref?.evalScheme ?? (item.lab ? 'LAB' : 'THEORY'),
        se1: item.se1 === '' ? '' : Number(item.se1),
        se2: item.se2 === '' ? '' : Number(item.se2),
        ca1: item.ca1 === '' ? '' : Number(item.ca1),
        ca2: item.ca2 === '' ? '' : Number(item.ca2),
        ela: item.ela === '' ? '' : Number(item.ela),
        directCie40: item.d40 === '' ? '' : Number(item.d40),
        seeMarks: item.see === '' ? '' : Number(item.see),
        actualGrade: (item.grd || '') as CourseEntry['actualGrade'],
        attendancePct: item.att === '' ? '' : Number(item.att),
        simulatedClearGrade: '',
        isCustom: Boolean(item.custom),
      };
    });

    return {
      branch: parsed.branch,
      semester: parsed.semester,
      mode: parsed.mode,
      se2Mode: parsed.se2Mode || 'MANUAL',
      courses,
    };
  } catch {
    return null;
  }
}
