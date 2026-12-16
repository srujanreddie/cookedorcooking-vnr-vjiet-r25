import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_TOTAL_IMAGE_BYTES = 8 * 1024 * 1024; // 8MB limit
const ALLOWED_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const VALID_BRANCHES = new Set([
  'CSE',
  'AIML',
  'DS',
  'CYS',
  'IOT',
  'AIDS',
  'CSBS',
  'IT',
  'ECE',
  'ECE_VLSI',
  'EEE',
  'EIE',
  'ME',
  'CE',
  'AE',
  'BIOTECH',
  'RAI',
  'UNKNOWN',
]);

const VALID_SEMESTERS = new Set([
  '1-1',
  '1-2',
  '2-1',
  '2-2',
  '3-1',
  '3-2',
  '4-1',
  '4-2',
  'UNKNOWN',
]);

const VALID_GRADES = new Set(['O', 'A+', 'A', 'B+', 'B', 'C', 'F', 'Ab']);

const EDUPRIME_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    screenshotType: {
      type: 'string',
      enum: ['SESSIONAL_CIE', 'SEMESTER_RESULT'],
    },
    detectedBranch: {
      type: 'string',
      enum: [
        'CSE',
        'AIML',
        'DS',
        'CYS',
        'IOT',
        'AIDS',
        'CSBS',
        'IT',
        'ECE',
        'ECE_VLSI',
        'EEE',
        'EIE',
        'ME',
        'CE',
        'AE',
        'BIOTECH',
        'RAI',
        'UNKNOWN',
      ],
    },
    detectedSemester: {
      type: 'string',
      enum: ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2', '4-1', '4-2', 'UNKNOWN'],
    },
    courses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          courseCode: { type: 'string' },
          courseTitle: { type: 'string' },
          credits: { type: 'number' },
          isLab: { type: 'boolean' },
          se1: { type: 'number' },
          se2: { type: 'number' },
          ca1: { type: 'number' },
          ca2: { type: 'number' },
          ela: { type: 'number' },
          directCie40: { type: 'number' },
          actualGrade: {
            type: 'string',
            enum: ['O', 'A+', 'A', 'B+', 'B', 'C', 'F', 'Ab'],
          },
          confidence: {
            type: 'string',
            enum: ['HIGH', 'LOW'],
          },
        },
        required: ['courseCode', 'courseTitle', 'isLab', 'confidence'],
      },
    },
  },
  required: ['screenshotType', 'detectedBranch', 'detectedSemester', 'courses'],
};

const EDUPRIME_SYSTEM_INSTRUCTION = `You are an expert VNR VJIET Hyderabad Eduprime academic portal parser under R25 regulations.
You receive 1 to 4 mobile or desktop screenshots of the Eduprime portal.

STRICT RULES:
1. PRIVACY: Completely ignore and never output student names, roll numbers, hall ticket numbers, photos, or personal identifiers.
2. CLASSIFICATION: Inspect the table headers and content across the images:
   - If columns show SE-I / SE-1, SE-II / SE-2, CA-I, CA-II, ELA, D-D, or internal marks out of 30/40, set screenshotType = "SESSIONAL_CIE".
   - If columns show Grade letters (O, A+, A, B+, B, C, F, Ab) or Semester Result / Grade Card / Pass / Fail status, set screenshotType = "SEMESTER_RESULT".
3. MULTI-IMAGE STITCHING: Screenshots may be overlapping scrolling captures. Merge all subjects and deduplicate by normalized courseCode. Keep the clearest/most complete row when duplicates overlap.
4. LAB & DIRECT CIE DETECTION: Mark isLab = true if the title contains Lab, Laboratory, Workshop, Practice, Project, Seminar, Internship, Drawing, Graphics, or Design Thinking, or if the code matches R25 practical/drawing conventions (e.g., 25xx2xxxxx, 25ES3xxxxx, 25PW4xxxxx, 25SD5xxxxx).
5. BRANCH MAPPING: Map branch headers to one of CSE, AIML, DS, CYS, IOT, AIDS, CSBS, IT, ECE, ECE_VLSI, EEE, EIE, ME, CE, AE (Automobile), BIOTECH, RAI (Robotics & AI), or UNKNOWN.
6. NUMERIC & GRADE EXTRACTION:
   - For SESSIONAL_CIE: Extract se1 (0-30), se2 (0-30), ca1 (0-5), ca2 (0-5), ela (0-5), and directCie40 (0-40) if visible. Omit fields that are blank or absent (like pending SE-2).
   - For SEMESTER_RESULT: Extract actualGrade ("O", "A+", "A", "B+", "B", "C", "F", "Ab") and credits (including 0 for mandatory non-credit courses) if visible.
7. CONFIDENCE FLAGS: Set confidence = "LOW" if ANY digit, credit, or grade letter in that row is blurry, partially cropped, cut off at the edge, or ambiguous. Otherwise set confidence = "HIGH".`;

interface ImageInputPayload {
  mimeType?: unknown;
  dataBase64?: unknown;
}

function normalizeParsedResult(raw: Record<string, unknown>) {
  const screenshotType =
    raw.screenshotType === 'SEMESTER_RESULT' ? 'SEMESTER_RESULT' : 'SESSIONAL_CIE';
  const detectedBranch =
    typeof raw.detectedBranch === 'string' && VALID_BRANCHES.has(raw.detectedBranch)
      ? raw.detectedBranch
      : 'UNKNOWN';
  const detectedSemester =
    typeof raw.detectedSemester === 'string' && VALID_SEMESTERS.has(raw.detectedSemester)
      ? raw.detectedSemester
      : 'UNKNOWN';

  const rawCourses = Array.isArray(raw.courses) ? raw.courses : [];
  const seenCodes = new Set<string>();
  const courses = [];

  for (const item of rawCourses) {
    if (!item || typeof item !== 'object') continue;
    const c = item as Record<string, unknown>;
    const courseCode = String(c.courseCode || '').trim().toUpperCase();
    const courseTitle = String(c.courseTitle || '').trim();
    if (!courseCode && !courseTitle) continue;

    const dedupeKey = courseCode || courseTitle.toUpperCase();
    if (seenCodes.has(dedupeKey)) continue;
    seenCodes.add(dedupeKey);

    const toOptNum = (val: unknown, min: number, max: number): number | null => {
      if (typeof val !== 'number' || !Number.isFinite(val)) return null;
      return Math.min(max, Math.max(min, val));
    };

    const actualGrade =
      typeof c.actualGrade === 'string' && VALID_GRADES.has(c.actualGrade.trim())
        ? c.actualGrade.trim()
        : null;

    courses.push({
      courseCode: courseCode || `CUSTOM-${courses.length + 1}`,
      courseTitle: courseTitle || 'Extracted Subject',
      credits: toOptNum(c.credits, 0, 12),
      isLab: Boolean(c.isLab),
      se1: toOptNum(c.se1, 0, 30),
      se2: toOptNum(c.se2, 0, 30),
      ca1: toOptNum(c.ca1, 0, 5),
      ca2: toOptNum(c.ca2, 0, 5),
      ela: toOptNum(c.ela, 0, 5),
      directCie40: toOptNum(c.directCie40, 0, 40),
      actualGrade,
      confidence: c.confidence === 'LOW' ? 'LOW' : 'HIGH',
    });
  }

  return {
    screenshotType,
    detectedBranch,
    detectedSemester,
    courses,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/parse-eduprime', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.',
        });
        return;
      }

      const body = req.body as { images?: ImageInputPayload[] };
      if (!body || !Array.isArray(body.images)) {
        res.status(400).json({ error: 'Request must include an images array.' });
        return;
      }

      if (body.images.length < 1 || body.images.length > 4) {
        res.status(400).json({ error: 'Upload between 1 and 4 Eduprime screenshots.' });
        return;
      }

      let totalBytes = 0;
      const imageParts: Array<{
        inlineData: {
          mimeType: string;
          data: string;
        };
      }> = [];

      for (let i = 0; i < body.images.length; i++) {
        const img = body.images[i];
        const mime = typeof img?.mimeType === 'string' ? img.mimeType.trim().toLowerCase() : '';
        if (!ALLOWED_MIMES.has(mime)) {
          res.status(400).json({
            error: `Unsupported file type on screenshot ${i + 1}. Only PNG, JPEG, and WebP are allowed.`,
          });
          return;
        }

        const rawB64 = typeof img?.dataBase64 === 'string' ? img.dataBase64.trim() : '';
        const cleanB64 = rawB64.replace(/^data:[^;]+;base64,/, '');
        if (!cleanB64) {
          res.status(400).json({ error: `Screenshot ${i + 1} is empty.` });
          return;
        }

        const buf = Buffer.from(cleanB64, 'base64');
        totalBytes += buf.byteLength;
        if (totalBytes > MAX_TOTAL_IMAGE_BYTES) {
          res.status(413).json({
            error: 'Total screenshot payload exceeds the 8MB limit. Upload compressed or fewer screenshots.',
          });
          return;
        }

        imageParts.push({
          inlineData: {
            mimeType: mime,
            data: cleanB64,
          },
        });
      }

      const ai = new GoogleGenAI({ apiKey });

      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              ...imageParts,
              {
                text: 'Parse these VNR VJIET Eduprime screenshots. Classify as SESSIONAL_CIE or SEMESTER_RESULT, stitch and deduplicate courses by courseCode, and flag LOW confidence on unclear cells.',
              },
            ],
          },
        ],
        config: {
          systemInstruction: EDUPRIME_SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseJsonSchema: EDUPRIME_RESPONSE_SCHEMA,
        },
      });

      const outputText = response.text?.trim();
      if (!outputText) {
        res.status(502).json({
          error: 'Vision parser returned an empty response. Please try a clearer Eduprime screenshot.',
        });
        return;
      }

      const parsedJson = JSON.parse(outputText) as Record<string, unknown>;
      const normalized = normalizeParsedResult(parsedJson);

      if (normalized.courses.length === 0) {
        res.status(422).json({
          error:
            'No course rows could be recognized in the uploaded screenshot(s). Make sure the subject table is clearly visible.',
        });
        return;
      }

      res.json(normalized);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unexpected server error while parsing Eduprime screenshots.';
      const status =
        message.includes('PERMISSION_DENIED') || message.includes('API_KEY_INVALID')
          ? 401
          : message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : 500;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CookedOrCooking server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
