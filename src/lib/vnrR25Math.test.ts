import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VNR_R25_BRANCHES,
  VNR_R25_SEMESTERS,
  getCurriculumFor,
  isReleasedR25Semester,
  lookupR25CourseByCode,
} from '../data/r25Curriculum';
import {
  comparePredictionVsReality,
  computeClutchTargets,
  computeCourseCie40,
  computeCumulativeCgpa,
  createEmptyCoursesFor,
  evaluateMarksToGrade,
  evaluateSemester,
  solveReverseTargetCgpa,
} from './vnrR25Math';
import type { CourseEntry } from '../types/r25';

test('all 17 branches have official R25 courses for 1-1..2-2 and empty 3-1..4-2', () => {
  assert.equal(VNR_R25_BRANCHES.length, 17);
  assert.equal(VNR_R25_SEMESTERS.length, 8);
  for (const branch of VNR_R25_BRANCHES) {
    for (const sem of VNR_R25_SEMESTERS) {
      const courses = getCurriculumFor(branch.code, sem);
      if (isReleasedR25Semester(sem)) {
        assert.ok(courses.length >= 8, `${branch.code} ${sem} should have official R25 courses`);
        const semCredits = courses.reduce((sum, c) => sum + c.credits, 0);
        assert.ok(semCredits === 20 || semCredits === 21, `${branch.code} ${sem} credits=${semCredits}`);
        for (const course of courses) {
          assert.ok(course.credits >= 0);
          assert.ok(course.courseCode.startsWith('25'));
        }
      } else {
        assert.equal(courses.length, 0, `${branch.code} ${sem} is not yet published in R25`);
      }
    }
  }
  const found = lookupR25CourseByCode('25BS1MT101');
  assert.equal(found?.courseTitle, 'Matrices and Calculus');
  assert.equal(found?.credits, 4);

  const drawing = lookupR25CourseByCode('25ES3ME101');
  assert.equal(drawing?.courseTitle, 'Engineering Drawing');
  assert.equal(drawing?.credits, 3);
  assert.equal(drawing?.evalScheme, 'DRAWING');

  const altBio = lookupR25CourseByCode('25PC1BT101');
  assert.equal(altBio?.courseTitle, 'Fundamentals of Biology');
  assert.equal(altBio?.credits, 4);
});

test('0-credit mandatory audit courses are excluded from SGPA and CIE SEE calculations', () => {
  const cse11 = createEmptyCoursesFor('CSE', '1-1');
  const math = cse11[0]; // 4 cr
  const audit = cse11.find((c) => c.courseCode === '25MN6HS101')!;
  assert.equal(audit.credits, 0);
  assert.equal(audit.evalScheme, 'AUDIT');

  // Entering SEE on audit alone shouldn't activate SGPA or count as backlog
  audit.seeMarks = 0;
  const onlyAudit = evaluateSemester([audit], 'CIE_PREDICTOR');
  assert.equal(onlyAudit.hasAnyActiveInput, false);
  assert.equal(onlyAudit.backlogCount, 0);

  // With 4-credit Math at O, SGPA = 10.00 even with audit row present
  math.se1 = 30;
  math.se2 = 30;
  math.ca1 = 5;
  math.ca2 = 5;
  math.ela = 5;
  math.seeMarks = 55;
  const withMath = evaluateSemester([math, audit], 'CIE_PREDICTOR');
  assert.equal(withMath.hasAnyActiveInput, true);
  assert.equal(withMath.sgpa, 10);
  assert.equal(withMath.attemptedCredits, 4);
});

test('theory CIE 40-mark formula and mirror SE-1 projection mode', () => {
  const course: CourseEntry = {
    id: 't1',
    courseCode: '25BS1MT101',
    courseTitle: 'Matrices and Calculus',
    credits: 4,
    isLab: false,
    se1: 26,
    se2: 28,
    ca1: 4,
    ca2: 5,
    ela: 5,
    directCie40: '',
    seeMarks: 50,
    actualGrade: '',
    attendancePct: 85,
    simulatedClearGrade: '',
  };
  // (26 + 28)/2 + (4 + 5)/2 + 5 = 27 + 4.5 + 5 = 36.5
  assert.equal(computeCourseCie40(course, 'MANUAL'), 36.5);

  // Mirror SE-1 mode ignores blank SE-2 and uses SE-1
  const pendingSe2: CourseEntry = { ...course, se2: '' };
  // (26 + 26)/2 + 4.5 + 5 = 35.5
  assert.equal(computeCourseCie40(pendingSe2, 'MIRROR_SE1'), 35.5);
});

test('dual passing threshold: SEE < 21 fails even if total >= 40', () => {
  // 38 CIE + 20 SEE = 58 total, but SEE < 21 -> F!
  const failSee = evaluateMarksToGrade(38, 20);
  assert.equal(failSee.grade, 'F');
  assert.equal(failSee.gradePoints, 0);
  assert.equal(failSee.passed, false);
  assert.equal(failSee.failReason, 'LOW_SEE');

  // 18 CIE + 21 SEE = 39 total -> F because total < 40!
  const failTotal = evaluateMarksToGrade(18, 21);
  assert.equal(failTotal.grade, 'F');
  assert.equal(failTotal.passed, false);
  assert.equal(failTotal.failReason, 'LOW_TOTAL');

  // 19 CIE + 21 SEE = 40 total -> C (Pass)!
  const borderPass = evaluateMarksToGrade(19, 21);
  assert.equal(borderPass.grade, 'C');
  assert.equal(borderPass.gradePoints, 5);
  assert.equal(borderPass.passed, true);
});

test('Clutch Mode Required SEE and LOCKED OUT math', () => {
  // CIE = 25 -> O requires 90 - 25 = 65 (LOCKED OUT > 60), A+ requires 55, C requires max(21, 15) = 21
  const targets = computeClutchTargets(25);
  const oTarget = targets.find((t) => t.grade === 'O')!;
  const aPlusTarget = targets.find((t) => t.grade === 'A+')!;
  const cTarget = targets.find((t) => t.grade === 'C')!;

  assert.equal(oTarget.requiredSee, 65);
  assert.equal(oTarget.lockedOut, true);
  assert.equal(aPlusTarget.requiredSee, 55);
  assert.equal(aPlusTarget.lockedOut, false);
  assert.equal(cTarget.requiredSee, 21);
  assert.equal(cTarget.lockedOut, false);

  // Fractional CIE 35.5 -> O requires ceil(90 - 35.5) = 55
  const fracTargets = computeClutchTargets(35.5);
  assert.equal(fracTargets.find((t) => t.grade === 'O')!.requiredSee, 55);
});

test('SGPA calculation, supply simulation, and attendance alert', () => {
  const baseCourses = createEmptyCoursesFor('CSE', '1-1').slice(0, 2);
  // Course 0: 4 cr, F; Course 1: 3 cr, O
  baseCourses[0].actualGrade = 'F';
  baseCourses[0].simulatedClearGrade = 'A';
  baseCourses[0].attendancePct = 68;
  baseCourses[0].se1 = 10;
  baseCourses[0].se2 = 10;

  baseCourses[1].actualGrade = 'O';
  baseCourses[1].attendancePct = 92;

  const evalRes = evaluateSemester(baseCourses, 'SEM_RESULT');
  // Weighted = 4*0 + 3*10 = 30 / 7 = 4.29
  assert.equal(evalRes.sgpa, 4.29);
  assert.equal(evalRes.backlogCount, 1);
  assert.equal(evalRes.detainedCount, 1);
  assert.equal(evalRes.earnedCredits, 3);
  // Simulated SGPA if F cleared to A (8 pts): (4*8 + 3*10) / 7 = 62 / 7 = 8.86
  assert.equal(evalRes.simulatedSgpa, 8.86);
  // Biggest Aura Drain is Course 0 (-40 credit points lost)
  assert.equal(evalRes.biggestAuraDrain?.course.courseCode, baseCourses[0].courseCode);
  assert.equal(evalRes.biggestAuraDrain?.auraPointsLost, 40);
});

test('cumulative CGPA and Reverse Target Solver', () => {
  const cgpaRes = computeCumulativeCgpa([
    {
      key: 'CSE::1-1',
      branch: 'CSE',
      semester: '1-1',
      mode: 'SEM_RESULT',
      courses: [],
      sgpa: 8.5,
      credits: 20,
      earnedCredits: 20,
      backlogCount: 0,
      updatedAt: '',
    },
    {
      key: 'CSE::1-2',
      branch: 'CSE',
      semester: '1-2',
      mode: 'SEM_RESULT',
      courses: [],
      sgpa: 9.0,
      credits: 20,
      earnedCredits: 20,
      backlogCount: 0,
      updatedAt: '',
    },
  ]);
  assert.equal(cgpaRes.cgpa, 8.75);
  assert.equal(cgpaRes.totalCreditsAttempted, 40);

  // To reach 9.0 with 40 remaining credits: (9.0*80 - 8.75*40) / 40 = 9.25
  const solver = solveReverseTargetCgpa(8.75, 40, 40, 9.0);
  assert.equal(solver.feasible, true);
  assert.equal(solver.requiredAvgSgpa, 9.25);

  // Impossible target check: 7.0 CGPA with 120 completed credits and 20 remaining credits -> 9.0 target needs (9*140 - 7*120)/20 = 21.0 (>10)
  const impossible = solveReverseTargetCgpa(7.0, 120, 20, 9.0);
  assert.equal(impossible.feasible, false);
});

test('Prediction vs Reality diff comparator', () => {
  const resultCourse: CourseEntry = {
    id: 'c1',
    courseCode: '25BS1MT101',
    courseTitle: 'Matrices and Calculus',
    credits: 4,
    isLab: false,
    se1: '',
    se2: '',
    ca1: '',
    ca2: '',
    ela: '',
    directCie40: '',
    seeMarks: '',
    actualGrade: 'O',
    attendancePct: '',
    simulatedClearGrade: '',
  };
  const diffs = comparePredictionVsReality(
    {
      key: 'CSE::1-1',
      branch: 'CSE',
      semester: '1-1',
      savedAt: '',
      courses: [
        {
          courseCode: '25BS1MT101',
          courseTitle: 'Matrices and Calculus',
          credits: 4,
          cie40: 36,
          projectedSee: 46,
          projectedGrade: 'A+',
          neededForAPlus: 44,
          neededForO: 54,
        },
      ],
    },
    [resultCourse]
  );
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].deltaPoints, 1);
  assert.ok(diffs[0].verdict.includes('Rare W'));
});
