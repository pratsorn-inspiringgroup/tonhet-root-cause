export type ApiErrorCode =
  | "AI_TIMEOUT"
  | "AI_BAD_OUTPUT"
  | "AI_UNAVAILABLE"
  | "BAD_FILE"
  | "NOT_FOUND"
  | "BACKEND_DOWN"
  | "INTERNAL"
  // รหัสจาก API จริง (docs/api-draft.md หัวข้อ 3.13)
  | "BAD_REQUEST"
  | "CONFIRM_REQUIRED"
  | "IMPORT_BAD_FORMAT"
  | "IMPORT_FILE_NOT_FOUND"
  | "RUN_IN_PROGRESS"
  | "NO_BASELINE"
  | "NO_RESULT";

// ข้อความสำรอง ใช้เมื่อไม่มีข้อความจากต้นทาง ถ้า API ส่ง error.message มาให้แสดงข้อความนั้นตรงๆ
const HUMAN: Record<ApiErrorCode, string> = {
  AI_TIMEOUT: "AI ไม่ตอบ กดลองใหม่",
  AI_BAD_OUTPUT: "AI ตอบไม่ถูกรูปแบบ กดลองใหม่",
  AI_UNAVAILABLE: "AI ไม่ตอบ กดลองใหม่",
  BAD_FILE: "ไฟล์นำเข้าไม่ถูกรูปแบบ",
  NOT_FOUND: "ไม่พบข้อมูลนี้",
  BACKEND_DOWN: "ติดต่อระบบหลังบ้านไม่ได้ ตรวจว่าเปิดเซิร์ฟเวอร์อยู่ แล้วกดลองใหม่",
  INTERNAL: "ระบบขัดข้อง กดลองใหม่",
  BAD_REQUEST: "ข้อมูลที่ส่งมาไม่ถูกต้อง",
  CONFIRM_REQUIRED: "ต้องกดยืนยันก่อนวิเคราะห์ใหม่ทั้งหมด",
  IMPORT_BAD_FORMAT: "ไฟล์นำเข้าไม่ถูกรูปแบบ",
  IMPORT_FILE_NOT_FOUND: "ไม่พบไฟล์นำเข้าชื่อนี้",
  RUN_IN_PROGRESS: "ระบบกำลังวิเคราะห์อยู่ รอให้เสร็จก่อน",
  NO_BASELINE: "ยังไม่มีผลวิเคราะห์ตั้งต้น กดวิเคราะห์ใหม่ทั้งหมดก่อน",
  NO_RESULT: "ยังไม่มีผลวิเคราะห์",
};

export function isApiErrorCode(code: string): code is ApiErrorCode {
  return Object.hasOwn(HUMAN, code);
}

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
