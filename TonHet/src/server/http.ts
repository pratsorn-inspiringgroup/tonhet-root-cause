import "server-only";
import type { ApiError, ApiErrorCode } from "@/shared/types";
import { AI_ERROR_MESSAGE, AiError } from "./ai";

// แปลง error เป็น response ตาม api.md หัวข้อ 1 ข้อความเป็นภาษาคน ไม่มีรายละเอียดภายใน

const STATUS: Record<ApiErrorCode, number> = {
  AI_TIMEOUT: 503,
  AI_BAD_OUTPUT: 503,
  AI_UNAVAILABLE: 503,
  BAD_REQUEST: 400,
  IMPORT_FILE_NOT_FOUND: 404,
  IMPORT_NOT_JSON: 400,
  IMPORT_NOT_ARRAY: 400,
  IMPORT_BUSY: 409,
  NOT_FOUND: 404,
  CONFIRM_REQUIRED: 400,
  BASELINE_MISSING: 409,
  DATA_FILE_MISSING: 500,
  INTERNAL: 500,
};

const DEFAULT_MESSAGE: Record<ApiErrorCode, string> = {
  AI_TIMEOUT: AI_ERROR_MESSAGE,
  AI_BAD_OUTPUT: AI_ERROR_MESSAGE,
  AI_UNAVAILABLE: AI_ERROR_MESSAGE,
  BAD_REQUEST: "ข้อมูลที่ส่งมาไม่ถูกต้อง",
  IMPORT_FILE_NOT_FOUND: "ไม่พบไฟล์นี้ในโฟลเดอร์นำเข้า",
  IMPORT_NOT_JSON: "ไฟล์นี้ไม่ใช่ JSON",
  IMPORT_NOT_ARRAY: "ไฟล์ต้องเป็นรายการของเรื่อง (JSON array)",
  IMPORT_BUSY: "กำลังวิเคราะห์ชุดก่อนหน้าอยู่ รอให้เสร็จก่อน",
  NOT_FOUND: "ไม่พบข้อมูลนี้",
  CONFIRM_REQUIRED: "ต้องกดยืนยันก่อนวิเคราะห์ใหม่ทั้งหมด",
  BASELINE_MISSING: "ยังไม่มีผลวิเคราะห์ชุดตั้งต้น นำเข้าเรื่องตั้งต้นก่อน",
  DATA_FILE_MISSING: "ไม่พบไฟล์ข้อมูลจำลอง",
  INTERNAL: "ระบบขัดข้อง กดลองใหม่",
};

export class HttpError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message?: string,
  ) {
    super(message ?? DEFAULT_MESSAGE[code]);
  }
}

export function errorResponse(code: ApiErrorCode, message?: string): Response {
  const body: ApiError = { ok: false, code, message: message ?? DEFAULT_MESSAGE[code] };
  return Response.json(body, { status: STATUS[code] });
}

/** ห่อ handler ให้ error ทุกแบบออกมาเป็น ApiError */
export async function handle(label: string, fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return errorResponse(e.code, e.message);
    if (e instanceof AiError) {
      console.error(`[${label}]`, e.code, e.detail ?? "");
      return errorResponse(e.code);
    }
    console.error(`[${label}] internal error`, e);
    return errorResponse("INTERNAL");
  }
}

/** อ่าน body เป็น JSON object ไม่ได้ = BAD_REQUEST */
export async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  let v: unknown;
  try {
    v = await req.json();
  } catch {
    throw new HttpError("BAD_REQUEST", "ข้อมูลที่ส่งมาไม่ถูกต้อง: body ต้องเป็น JSON");
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) {
    throw new HttpError("BAD_REQUEST", "ข้อมูลที่ส่งมาไม่ถูกต้อง: body ต้องเป็น object");
  }
  return v as Record<string, unknown>;
}
