import "server-only";
import path from "node:path";

// ค่าตั้งของ pipeline ที่ทีมปรับได้ (FR2.2) และที่วางไฟล์ข้อมูล (TASKS B1.4)

/** โฟลเดอร์ข้อมูล นับจากโฟลเดอร์ของแอป (TonHet/) ตั้งใหม่ได้ด้วย TONHET_DATA_DIR */
export const DATA_DIR = path.resolve(process.cwd(), process.env.TONHET_DATA_DIR?.trim() || "data");
export const MOCK_FILE = path.join(DATA_DIR, "A_fix_it_copilot.mock.json");
export const IMPORT_DIR = path.join(DATA_DIR, "import");
export const STORE_DIR = path.join(DATA_DIR, "store");
export const STORE_FILE = path.join(STORE_DIR, "state.json");
export const BASELINE_FILE = path.join(STORE_DIR, "baseline.json");

/** วิเคราะห์พร้อมกันไม่เกิน 4 เรื่อง (FR1.5) */
export const MAX_CONCURRENCY = 4;

/** เนื้อไฟล์อัปโหลดไม่เกิน 1 MB (api.md POST /api/import) */
export const MAX_UPLOAD_BYTES = 1024 * 1024;

/** คู่ที่อาจเป็นต้นเหตุ: รัศมีและช่วงเวลา (ค่าที่ทีมตั้งเอง ตาม intent) */
export const CAUSE_RADIUS_M = 300;
export const CAUSE_WINDOW_DAYS = 7;
