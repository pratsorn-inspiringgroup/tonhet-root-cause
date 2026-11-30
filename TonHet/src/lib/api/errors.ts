export type ApiErrorCode =
  | "AI_TIMEOUT"
  | "AI_BAD_OUTPUT"
  | "AI_UNAVAILABLE"
  | "BAD_FILE"
  | "NOT_FOUND"
  | "BACKEND_DOWN"
  | "INTERNAL";

const HUMAN: Record<ApiErrorCode, string> = {
  AI_TIMEOUT: "AI ไม่ตอบ กดลองใหม่",
  AI_BAD_OUTPUT: "AI ตอบไม่ถูกรูปแบบ กดลองใหม่",
  AI_UNAVAILABLE: "AI ไม่ตอบ กดลองใหม่",
  BAD_FILE: "ไฟล์นำเข้าไม่ถูกรูปแบบ",
  NOT_FOUND: "ไม่พบข้อมูลนี้",
  BACKEND_DOWN: "ติดต่อระบบหลังบ้านไม่ได้ ตรวจว่าเปิดเซิร์ฟเวอร์อยู่ แล้วกดลองใหม่",
  INTERNAL: "ระบบขัดข้อง กดลองใหม่",
};

/** error ที่ส่งถึงหน้าเว็บ message เป็นภาษาคนเสมอ */
export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message?: string,
  ) {
    super(message || HUMAN[code]);
    this.name = "ApiError";
  }
}

export function humanMessage(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return HUMAN.INTERNAL;
}
