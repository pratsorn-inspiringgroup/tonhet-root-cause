import type { CategoryId, Channel, PipelineStepId, Urgency } from "./api/types";

// ข้อมูลอ้างอิงสำหรับแสดงผล (ชื่อไทยของหมวด ช่องทาง ระดับ ขั้น AI)
// ค่ามาจาก categories / urgencyLevels ในไฟล์ข้อมูล ไม่มีคำตอบของระบบอยู่ในไฟล์นี้

export const CATEGORIES: Record<CategoryId, { name: string; team: string; keywords: string[] }> = {
  flood: { name: "น้ำท่วมขัง", team: "ฝ่ายโยธา (งานระบายน้ำ)", keywords: ["น้ำท่วม", "น้ำขัง", "flood"] },
  drain: { name: "ท่อระบายน้ำอุดตัน", team: "ฝ่ายโยธา (งานระบายน้ำ)", keywords: ["ท่อระบายน้ำ", "ท่ออุดตัน", "drain"] },
  road: { name: "ถนนชำรุด/หลุมบ่อ", team: "ฝ่ายโยธา (งานถนน)", keywords: ["หลุม", "ถนนทรุด", "pothole"] },
  streetlight: { name: "ไฟส่องสว่างดับ", team: "ฝ่ายโยธา (งานไฟฟ้า)", keywords: ["ไฟถนน", "ไฟส่องสว่าง", "เสาไฟ", "street light"] },
  garbage: { name: "ขยะตกค้าง", team: "ฝ่ายรักษาความสะอาดและสวนสาธารณะ", keywords: ["ขยะ", "garbage", "trash"] },
  tree: { name: "ต้นไม้/กิ่งไม้", team: "ฝ่ายรักษาความสะอาดและสวนสาธารณะ (งานสวน)", keywords: ["ต้นไม้", "กิ่งไม้", "tree"] },
  walkway: { name: "ทางเท้า/ฝาท่อชำรุด", team: "ฝ่ายโยธา (งานถนน)", keywords: ["ฝาท่อ", "ทางเท้า", "กระเบื้อง"] },
  animal: { name: "สัตว์จรจัด/ซากสัตว์", team: "ฝ่ายสิ่งแวดล้อมและสุขาภิบาล", keywords: ["หมาจร", "สุนัข", "ซากสัตว์", "dog"] },
  nuisance: { name: "เสียง/กลิ่นรบกวน", team: "ฝ่ายสิ่งแวดล้อมและสุขาภิบาล", keywords: ["เสียงดัง", "กลิ่น", "เหม็น", "smell", "noise"] },
  traffic: { name: "สัญญาณไฟจราจร", team: "ฝ่ายเทศกิจ (ประสานจราจร)", keywords: ["สัญญาณไฟ", "ไฟจราจร", "traffic light"] },
  other: { name: "อื่นๆ", team: "ฝ่ายเทศกิจ", keywords: [] },
};

export function categoryName(id: CategoryId | "people"): string {
  return id === "people" ? "อันตรายต่อคน" : CATEGORIES[id].name;
}

export const CHANNELS: Record<Channel, { name: string; short: string }> = {
  traffy: { name: "Traffy", short: "Traffy" },
  line: { name: "LINE", short: "LINE" },
  phone: { name: "โทรศัพท์", short: "โทร" },
  "walk-in": { name: "เดินมาแจ้ง", short: "เดินมา" },
};

export const CHANNEL_ORDER: Channel[] = ["traffy", "line", "phone", "walk-in"];

export const URGENCY: Record<Urgency, { label: string; meaning: string }> = {
  1: { label: "วิกฤต", meaning: "อันตรายต่อชีวิตหรือทรัพย์สินทันที ต้องไปก่อน" },
  2: { label: "เร่งด่วน", meaning: "กระทบการสัญจรหรือความปลอดภัย ควรจัดการภายในวัน" },
  3: { label: "ปกติ", meaning: "รบกวนการใช้ชีวิต จัดการตามคิวภายในไม่กี่วัน" },
  4: { label: "ไม่เร่งด่วน", meaning: "ปรับปรุงได้ตามแผนงาน" },
};

/** ชื่อขั้นบนแผงขั้นตอน AI ตามข้อกำหนดภาษาง่าย */
export const STEPS: { id: PipelineStepId; name: string; byAi: boolean }[] = [
  { id: "classify", name: "จัดหมวด", byAi: true },
  { id: "retrieve", name: "ค้นเรื่องใกล้เคียง", byAi: false },
  { id: "verify", name: "ตรวจเรื่องซ้ำ", byAi: true },
  { id: "rootCause", name: "หาต้นเหตุ", byAi: true },
  { id: "impact", name: "ถ้ายังไม่แก้", byAi: true },
  { id: "generate", name: "เสนองานแก้", byAi: true },
];

export function stepName(id: PipelineStepId): string {
  return STEPS.find((s) => s.id === id)?.name ?? id;
}

/** ชื่อภาษาไทยของรหัสภาษา สำหรับป้ายภาษา */
export function languageName(code?: string): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(["th"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}
