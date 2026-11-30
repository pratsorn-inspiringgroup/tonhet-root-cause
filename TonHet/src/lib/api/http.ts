import "server-only";
import { ApiError, type ApiErrorCode } from "./errors";
import type { TonHetApi } from "./types";

// ตัวเรียก API จริง (USE_MOCK=false) ตาม endpoint ใน docs/frontend-mock.md
// API_BASE_URL ไม่ตั้ง = เรียกเซิร์ฟเวอร์ Next.js ตัวเดียวกันที่ localhost

const TIMEOUT_MS = 60_000; // นำเข้าและวิเคราะห์ใหม่อาจใช้หลายขั้น ขั้นละไม่เกิน 10 วินาที

function baseUrl(): string {
  const raw = process.env.API_BASE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  return `http://localhost:${process.env.PORT || 3000}`;
}

const KNOWN: ApiErrorCode[] = [
  "AI_TIMEOUT",
  "AI_BAD_OUTPUT",
  "AI_UNAVAILABLE",
  "BAD_FILE",
  "NOT_FOUND",
  "BACKEND_DOWN",
  "INTERNAL",
];

async function call<T>(path: string, init?: { method?: "GET" | "POST"; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method: init?.method ?? "GET",
      headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    console.error("[api]", path, e);
    throw new ApiError("BACKEND_DOWN");
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // ไม่ใช่ JSON: ใช้ status ตัดสินด้านล่าง
  }

  if (!res.ok) {
    const b = (body ?? {}) as { code?: string; message?: string };
    const code = KNOWN.includes(b.code as ApiErrorCode)
      ? (b.code as ApiErrorCode)
      : res.status === 404
        ? "NOT_FOUND"
        : "INTERNAL";
    console.error("[api]", path, res.status, b.code ?? "", b.message ?? "");
    throw new ApiError(code, typeof b.message === "string" ? b.message : undefined);
  }
  return body as T;
}

const enc = encodeURIComponent;

export const httpApi: TonHetApi = {
  mode: "live",
  getOverview: () => call("/api/overview"),
  getTicket: async (id) => {
    try {
      return await call(`/api/tickets/${enc(id)}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "NOT_FOUND") return null;
      throw e;
    }
  },
  listImportSources: () => call("/api/import/sources"),
  startImport: (req) => call("/api/import", { method: "POST", body: req }),
  getImportJob: async (jobId) => {
    try {
      return await call(`/api/import/${enc(jobId)}`);
    } catch (e) {
      if (e instanceof ApiError && e.code === "NOT_FOUND") return null;
      throw e;
    }
  },
  reviewLink: (linkId, decision) => call(`/api/links/${enc(linkId)}/review`, { method: "POST", body: { decision } }),
  reanalyzeTicket: (id) => call(`/api/tickets/${enc(id)}/analyze`, { method: "POST", body: {} }),
  resetDemo: () => call("/api/demo/reset", { method: "POST", body: {} }),
  reanalyzeAll: () => call("/api/demo/reanalyze", { method: "POST", body: {} }),
  getEval: () => call("/api/eval"),
};
