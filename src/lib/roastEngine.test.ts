import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmptyCoursesFor, evaluateSemester } from './vnrR25Math';
import { generateRoastVerdict } from './roastEngine';

test('idle state produces awaiting marks verdict with zero fake data', () => {
  const courses = createEmptyCoursesFor('CSE', '1-1');
  const evalRes = evaluateSemester(courses, 'CIE_PREDICTOR');
  assert.equal(evalRes.hasAnyActiveInput, false);
  const roast = generateRoastVerdict(evalRes);
  assert.equal(roast.tierId, 'IDLE');
  assert.equal(roast.auraDelta, 0);
});

test('8.9 tragedy band triggers -900 aura and Day-0 block in placement lens', () => {
  const courses = createEmptyCoursesFor('CSE', '1-1').slice(0, 2);
  // 4 cr A+ (9) + 3 cr A+ (9) -> wait let's craft 8.86: 4cr A+(9)=36 + 3cr A(8)=24 -> 60/7 = 8.57.
  // Let's craft 8.90: 9cr * 9 + 1cr * 8 = 89/10 = 8.90
  courses[0].credits = 9;
  courses[0].actualGrade = 'A+';
  courses[1].credits = 1;
  courses[1].actualGrade = 'A';

  const evalRes = evaluateSemester(courses, 'SEM_RESULT');
  assert.equal(evalRes.sgpa, 8.9);
  const roast = generateRoastVerdict(evalRes);
  assert.equal(roast.tierId, 'TRAP_89');
  assert.equal(roast.auraDelta, -900);
  const day0 = roast.perspectiveCopy.placement.eligibility[0];
  assert.equal(day0.eligible, false);
});

test('academic weapon >= 9.20 triggers +5000 aura and unlocks all placement tiers', () => {
  const courses = createEmptyCoursesFor('AIML', '2-1').slice(0, 2);
  courses[0].actualGrade = 'O';
  courses[1].actualGrade = 'O';
  const evalRes = evaluateSemester(courses, 'SEM_RESULT');
  const roast = generateRoastVerdict(evalRes);
  assert.equal(roast.tierId, 'WEAPON');
  assert.equal(roast.auraDelta, 5000);
  assert.ok(roast.perspectiveCopy.placement.eligibility.every((e) => e.eligible));
});
