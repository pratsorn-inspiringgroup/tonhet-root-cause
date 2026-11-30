export type ApiErrorCode =
  | "AI_TIMEOUT"
  | "AI_BAD_OUTPUT"
  | "AI_UNAVAILABLE"
  | "BAD_FILE"
  | "NOT_FOUND"
  | "BACKEND_DOWN"
  | "INTERNAL"
  // รหัสจาก API จริง (contracts/api.md หัวข้อ 1 "รูปแบบ error")
  | "BAD_REQUEST"
  | "IMPORT_FILE_NOT_FOUND"
  | "IMPORT_NOT_JSON"
  | "IMPORT_NOT_ARRAY"
  | "IMPORT_BUSY"
  | "CONFIRM_REQUIRED"
  | "BASELINE_MISSING"
  | "DATA_FILE_MISSING";

// ข้อความสำรอง ใช้เมื่อไม่มีข้อความจากต้นทาง ถ้า API ส่ง message มาให้แสดงข้อความนั้นตรงๆ
const HUMAN: Record<ApiErrorCode, string> = {
  AI_TIMEOUT: "AI ไม่ตอบ กดลองใหม่",
  AI_BAD_OUTPUT: "AI ไม่ตอบ กดลองใหม่",
  AI_UNAVAILABLE: "AI ไม่ตอบ กดลองใหม่",
  BAD_FILE: "ไฟล์นำเข้าไม่ถูกรูปแบบ",
  NOT_FOUND: "ไม่พบข้อมูลนี้",
  BACKEND_DOWN: "ติดต่อระบบหลังบ้านไม่ได้ ตรวจว่าเปิดเซิร์ฟเวอร์อยู่ แล้วกดลองใหม่",
  INTERNAL: "ระบบขัดข้อง กดลองใหม่",
  BAD_REQUEST: "ข้อมูลที่ส่งมาไม่ถูกต้อง",
  IMPORT_FILE_NOT_FOUND: "ไม่พบไฟล์นี้ในโฟลเดอร์นำเข้า",
  IMPORT_NOT_JSON: "ไฟล์นี้ไม่ใช่ JSON",
  IMPORT_NOT_ARRAY: "ไฟล์ต้องเป็นรายการของเรื่อง (JSON array)",
  IMPORT_BUSY: "กำลังวิเคราะห์ชุดก่อนหน้าอยู่ รอให้เสร็จก่อน",
  CONFIRM_REQUIRED: "ต้องกดยืนยันก่อนวิเคราะห์ใหม่ทั้งหมด",
  BASELINE_MISSING: "ยังไม่มีผลวิเคราะห์ชุดตั้งต้น นำเข้าเรื่องตั้งต้นก่อน",
  DATA_FILE_MISSING: "ไม่พบไฟล์ข้อมูลจำลอง",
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
