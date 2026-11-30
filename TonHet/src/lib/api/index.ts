import "server-only";
import type { TonHetApi } from "./types";

// จุดเดียวที่เลือกว่าหน้าเว็บคุยกับ mock หรือ API จริง
// USE_MOCK=true  → src/lib/api/mock (ข้อมูลตัวอย่างในหน่วยความจำ ไม่เรียก AI)
// USE_MOCK=false หรือไม่ตั้ง → src/lib/api/http (เรียก API routes จริงตาม docs/frontend-mock.md)
// ห้ามสลับไป mock เองเมื่อ API จริงล้ม: error ต้องขึ้นบนจอ

export function isMockMode(): boolean {
  const raw = process.env.USE_MOCK?.trim().toLowerCase();
  return raw === "true" || raw === "1" || raw === "yes" || raw === "on";
}

let cached: { mock: boolean; api: TonHetApi } | null = null;

export async function getApi(): Promise<TonHetApi> {
  const mock = isMockMode();
  if (cached && cached.mock === mock) return cached.api;
  // import แบบ dynamic: โหมด live ไม่โหลดโค้ด mock เลย
  const api = mock ? (await import("./mock")).mockApi : (await import("./http")).httpApi;
  cached = { mock, api };
  return api;
}
