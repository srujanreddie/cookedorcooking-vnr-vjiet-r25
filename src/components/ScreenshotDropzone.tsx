import React, { useRef, useState } from 'react';
import { Upload, ScanSearch, X, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import type { EduprimeParseResponse } from '../types/r25';

interface QueuedImage {
  id: string;
  name: string;
  mimeType: string;
  dataBase64: string;
  previewUrl: string;
  sizeBytes: number;
}

interface ScreenshotDropzoneProps {
  onParsedSuccess: (result: EduprimeParseResponse) => void;
}

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILES = 4;
const MAX_TOTAL_BYTES = 3 * 1024 * 1024; // Keeps base64 JSON safely under Vercel's 4.5MB limit

function readFileAsBase64(file: File): Promise<{ dataBase64: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.split(',')[1] || '';
      resolve({ dataBase64: base64, previewUrl: result });
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function prepareScreenshot(
  file: File
): Promise<{ mimeType: string; dataBase64: string; previewUrl: string; sizeBytes: number }> {
  const initial = await readFileAsBase64(file);
  if (file.size <= 900 * 1024) {
    return {
      mimeType: file.type,
      dataBase64: initial.dataBase64,
      previewUrl: initial.previewUrl,
      sizeBytes: file.size,
    };
  }

  // Downscale large mobile/desktop screenshots so 1-4 uploads fit comfortably within serverless limits
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Failed to decode ${file.name}`));
    img.src = initial.previewUrl;
  });

  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(img.width * scale));
  canvas.height = Math.max(1, Math.round(img.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      mimeType: file.type,
      dataBase64: initial.dataBase64,
      previewUrl: initial.previewUrl,
      sizeBytes: file.size,
    };
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  const targetMime = 'image/jpeg';
  const compressedUrl = canvas.toDataURL(targetMime, 0.86);
  const compressedB64 = compressedUrl.split(',')[1] || initial.dataBase64;
  const approxBytes = Math.floor((compressedB64.length * 3) / 4);

  if (approxBytes >= file.size) {
    return {
      mimeType: file.type,
      dataBase64: initial.dataBase64,
      previewUrl: initial.previewUrl,
      sizeBytes: file.size,
    };
  }

  return {
    mimeType: targetMime,
    dataBase64: compressedB64,
    previewUrl: compressedUrl,
    sizeBytes: approxBytes,
  };
}

export const ScreenshotDropzone: React.FC<ScreenshotDropzoneProps> = ({
  onParsedSuccess,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [images, setImages] = useState<QueuedImage[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setStatusMsg(null);

    const incoming = Array.from(fileList);
    if (images.length + incoming.length > MAX_FILES) {
      setErrorMsg(`Maximum ${MAX_FILES} screenshots per scan. Remove one to add more.`);
      return;
    }

    const nextImages: QueuedImage[] = [];
    let runningBytes = images.reduce((acc, item) => acc + item.sizeBytes, 0);

    for (const file of incoming) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        setErrorMsg(`Unsupported file "${file.name}". Upload PNG, JPG, or WebP screenshots.`);
        return;
      }
      try {
        const prepared = await prepareScreenshot(file);
        runningBytes += prepared.sizeBytes;
        if (runningBytes > MAX_TOTAL_BYTES) {
          setErrorMsg('Combined screenshot size exceeds 3 MB after optimization. Upload fewer screenshots.');
          return;
        }
        nextImages.push({
          id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          mimeType: prepared.mimeType,
          dataBase64: prepared.dataBase64,
          previewUrl: prepared.previewUrl,
          sizeBytes: prepared.sizeBytes,
        });
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to read screenshot.');
        return;
      }
    }

    setImages((prev) => [...prev, ...nextImages]);
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
    setErrorMsg(null);
  };

  const handleScan = async () => {
    if (images.length === 0) {
      setErrorMsg('Attach 1 to 4 Eduprime screenshots first.');
      return;
    }

    setIsScanning(true);
    setErrorMsg(null);
    setStatusMsg(null);

    try {
      const response = await fetch('/api/parse-eduprime', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          images: images.map((img) => ({
            mimeType: img.mimeType,
            dataBase64: img.dataBase64,
          })),
        }),
      });

      const rawText = await response.text();
      let payload: (EduprimeParseResponse & { error?: string }) | null = null;
      if (rawText) {
        try {
          payload = JSON.parse(rawText) as EduprimeParseResponse & { error?: string };
        } catch {
          payload = null;
        }
      }
      if (!response.ok || !payload) {
        if (response.status === 405) {
          const allowHdr = response.headers.get('allow') || 'none';
          throw new Error(
            `Parser returned HTTP 405 (Allow: ${allowHdr}). POST /api/parse-eduprime hit static hosting instead of the API backend. Locally use "npm run dev" (not "vite preview"); on Vercel verify /api/health returns {"ok":true}.`
          );
        }
        throw new Error(
          payload?.error ||
            (rawText && rawText.length < 220 ? rawText : `Parser returned status ${response.status}`)
        );
      }

      const lowCount = payload.courses.filter((c) => c.confidence === 'LOW').length;
      const modeLabel =
        payload.screenshotType === 'SEMESTER_RESULT'
          ? 'Semester Result Grade Card'
          : 'Sessional / CIE Internal Marks';

      setStatusMsg(
        `Detected ${modeLabel} · Merged ${payload.courses.length} subject(s)${
          lowCount > 0 ? ` · ${lowCount} row(s) flagged in amber for quick verification` : ''
        }.`
      );
      onParsedSuccess(payload);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not parse Eduprime screenshots. Try clearer crops or enter marks manually.'
      );
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <section
      id="dropzone"
      aria-label="Eduprime Screenshot Vision Parser"
      className="bg-[#161616] border-2 border-[#2E2E2E] p-4 sm:p-5"
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-white">
            Dual Eduprime Vision Parser
          </h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Drop 1–4 scrolling screenshots of Sessional CIE or Final Grade Cards. Processed in memory with zero PII stored.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            multiple
            className="sr-only"
            aria-label="Select Eduprime screenshots"
            onChange={(e) => {
              void handleFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-10 px-4 bg-[#1F1F1F] border-2 border-[#2E2E2E] hover:border-[#FF4B26] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#FF4B26]" aria-hidden="true" />
            <span>Add Screenshots ({images.length}/4)</span>
          </button>

          {images.length > 0 && (
            <button
              type="button"
              disabled={isScanning}
              onClick={() => void handleScan()}
              className="h-10 px-4 bg-[#FF4B26] text-black hover:bg-[#ff603f] disabled:opacity-60 text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isScanning ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <ScanSearch className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isScanning ? 'Scanning Eduprime...' : 'Scan & Autofill'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Drag & Drop Surface */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`border-2 border-dashed p-4 transition-colors ${
          isDragging
            ? 'border-[#FF4B26] bg-[#FF4B26]/10'
            : 'border-[#2E2E2E] bg-[#0D0D0D]/60'
        }`}
      >
        {images.length === 0 ? (
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-2">
            <div className="text-xs text-[#A1A1AA]">
              <span className="text-white font-semibold">Drag and drop Eduprime PNG/JPG/WebP crops here</span>
              <span className="mx-2 text-[#2E2E2E]" aria-hidden="true">·</span>
              <span>Auto-classifies Sessional CIE vs Semester Result and stitches overlapping subjects</span>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold text-[#FF4B26] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse files
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {images.map((img, idx) => (
              <div
                key={img.id}
                className="relative bg-[#1F1F1F] border-2 border-[#2E2E2E] p-1.5"
              >
                <div className="aspect-[16/10] bg-[#0D0D0D] overflow-hidden mb-1.5">
                  <img
                    src={img.previewUrl}
                    alt={`Eduprime screenshot ${idx + 1}: ${img.name}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#A1A1AA] truncate">
                    {img.name}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove screenshot ${img.name}`}
                    onClick={() => removeImage(img.id)}
                    className="p-1 text-[#A1A1AA] hover:text-[#FF4B26] transition-colors shrink-0 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mt-3 px-3.5 py-2.5 bg-[#FF4B26]/10 border-2 border-[#FF4B26] text-white text-xs flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-[#FF4B26] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{errorMsg}</span>
        </div>
      )}

      {statusMsg && (
        <div
          role="status"
          className="mt-3 px-3.5 py-2.5 bg-[#22C55E]/10 border-2 border-[#22C55E] text-white text-xs flex items-start gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{statusMsg}</span>
        </div>
      )}
    </section>
  );
};
