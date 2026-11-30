import "server-only";
import type { ComplaintForAi, ComplaintInput } from "@/shared/types";

// ฟิลด์ที่ส่งให้ AI ได้มีแค่ 6 ฟิลด์ (NFR3) คัดลอกทีละฟิลด์แบบ whitelist

export function forAi(c: ComplaintInput): ComplaintForAi {
  const out: ComplaintForAi = { text: c.text, channel: c.channel, reportedAt: c.reportedAt };
  if (c.imageCaption) out.imageCaption = c.imageCaption;
  if (c.address) out.address = c.address;
  if (c.area) out.area = c.area;
  return out;
}

/** หลายเรื่องที่ AI ต้องอ้างรหัส: object ที่มีรหัสเรื่องเป็น key (api.md หัวข้อ 1) */
export function keyedForAi(list: ComplaintInput[]): Record<string, ComplaintForAi> {
  return Object.fromEntries(list.map((c) => [c.id, forAi(c)]));
}
