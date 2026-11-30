import "server-only";
import type { ComplaintForAi, ComplaintInput } from "@/shared/types";

// ฟิลด์ที่ส่งให้ AI ได้มีแค่ 6 ฟิลด์ (NFR3) คัดลอกทีละฟิลด์แบบ whitelist
// ก่อนส่งให้ AI ปิดเบอร์โทรและเลข 13 หลัก (เช่น เลขบัตรประชาชน) ด้วย [ปิดไว้] (NFR4)
// ข้อความเดิมในที่เก็บผลไม่ถูกแก้ หน้าใบงานยังแสดงข้อความเดิมได้

export const MASK = "[ปิดไว้]";

// เบอร์มือถือ 0[689] + 8 หลัก ยอมให้มีขีดหรือเว้นวรรคคั่น เช่น 0812345678, 081-234-5678
const PHONE = /(?<!\d)0[689](?:[-\s]?\d){8}(?!\d)/g;
// เลข 13 หลัก ยอมให้มีขีดหรือเว้นวรรคคั่น เช่น 1234567890123, 1-2345-67890-12-3
const ID13 = /(?<!\d)\d(?:[-\s]?\d){12}(?!\d)/g;

export function maskPersonal(text: string): string {
  return text.replace(ID13, MASK).replace(PHONE, MASK);
}

export function forAi(c: ComplaintInput): ComplaintForAi {
  const out: ComplaintForAi = { text: maskPersonal(c.text), channel: c.channel, reportedAt: c.reportedAt };
  if (c.imageCaption) out.imageCaption = maskPersonal(c.imageCaption);
  if (c.address) out.address = maskPersonal(c.address);
  if (c.area) out.area = maskPersonal(c.area);
  return out;
}

/** หลายเรื่องที่ AI ต้องอ้างรหัส: object ที่มีรหัสเรื่องเป็น key (api.md หัวข้อ 1) */
export function keyedForAi(list: ComplaintInput[]): Record<string, ComplaintForAi> {
  return Object.fromEntries(list.map((c) => [c.id, forAi(c)]));
}
