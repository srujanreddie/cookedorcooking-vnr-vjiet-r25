import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeParsedResult, parseEduprimeRequest } from '../../api/parse-eduprime';

test('parseEduprimeRequest validates missing API key and invalid payloads', async () => {
  const noKey = await parseEduprimeRequest({ images: [] }, undefined);
  assert.equal(noKey.status, 503);

  const badBody = await parseEduprimeRequest({}, 'test-key');
  assert.equal(badBody.status, 400);

  const emptyImgs = await parseEduprimeRequest({ images: [] }, 'test-key');
  assert.equal(emptyImgs.status, 400);

  const badMime = await parseEduprimeRequest(
    { images: [{ mimeType: 'application/pdf', dataBase64: 'abc' }] },
    'test-key'
  );
  assert.equal(badMime.status, 400);
});

test('normalizeParsedResult preserves 0-credit courses, 17 branches, and deduplicates by courseCode', () => {
  const normalized = normalizeParsedResult({
    screenshotType: 'SEMESTER_RESULT',
    detectedBranch: 'ECE_VLSI',
    detectedSemester: '1-1',
    courses: [
      {
        courseCode: '25mn6hs101',
        courseTitle: 'Induction Programme',
        credits: 0,
        isLab: false,
        actualGrade: 'O',
        confidence: 'HIGH',
      },
      {
        courseCode: '25MN6HS101',
        courseTitle: 'Duplicate Row',
        credits: 0,
        isLab: false,
        actualGrade: 'A',
        confidence: 'LOW',
      },
    ],
  });

  assert.equal(normalized.detectedBranch, 'ECE_VLSI');
  assert.equal(normalized.courses.length, 1);
  assert.equal(normalized.courses[0].courseCode, '25MN6HS101');
  assert.equal(normalized.courses[0].credits, 0);
  assert.equal(normalized.courses[0].actualGrade, 'O');
});
