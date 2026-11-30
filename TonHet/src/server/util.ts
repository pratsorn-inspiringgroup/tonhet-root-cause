import "server-only";
import type { AnalysisStore, Channel, Complaint, CostSummary, GeoPoint, StepLog } from "@/shared/types";

/** เวลาปัจจุบันแบบ ISO 8601 +07:00 (api.md หัวข้อ 1) */
export function nowIso(d = new Date()): string {
  const t = new Date(d.getTime() + 7 * 3600_000);
  return t.toISOString().replace(/\.\d{3}Z$/, "+07:00");
}

/** รหัสถัดไปแบบ P-001 จากรหัสที่มีอยู่ ไม่เกี่ยวกับรหัสกลุ่มในไฟล์ข้อมูล */
export function nextId(prefix: string, existing: string[]): string {
  let max = 0;
  for (const id of existing) {
    const m = id.startsWith(prefix) ? Number(id.slice(prefix.length)) : NaN;
    if (Number.isFinite(m) && m > max) max = m;
  }
  return `${prefix}${String(max + 1).padStart(3, "0")}`;
}

export function hasCoords(c: Complaint): c is Complaint & GeoPoint {
  return typeof c.lat === "number" && typeof c.lng === "number";
}

/** ระยะทางบนผิวโลกเป็นเมตร */
export function distanceM(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function centroid(list: Complaint[]): GeoPoint | null {
  const pts = list.filter(hasCoords);
  if (!pts.length) return null;
  const lat = pts.reduce((s, c) => s + c.lat, 0) / pts.length;
  const lng = pts.reduce((s, c) => s + c.lng, 0) / pts.length;
  return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
}

export function channelCounts(list: Complaint[]): Record<Channel, number> {
  const out: Record<Channel, number> = { traffy: 0, line: 0, phone: 0, "walk-in": 0 };
  for (const c of list) out[c.channel] += 1;
  return out;
}

function price(name: string): number | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** ค่า AI จาก token จริง ไม่ได้ตั้งราคา = costPerComplaint null ห้ามเดาราคา (FR7.2) */
export function costSummary(steps: StepLog[], complaintCount: number): CostSummary {
  const inputTokens = steps.reduce((s, x) => s + (x.inputTokens ?? 0), 0);
  const outputTokens = steps.reduce((s, x) => s + (x.outputTokens ?? 0), 0);
  const pin = price("AI_PRICE_INPUT_PER_MTOK");
  const pout = price("AI_PRICE_OUTPUT_PER_MTOK");
  const costPerComplaint =
    pin === null || pout === null || complaintCount === 0
      ? null
      : ((inputTokens / 1_000_000) * pin + (outputTokens / 1_000_000) * pout) / complaintCount;
  return {
    inputTokens,
    outputTokens,
    complaintCount,
    priceInputPerMTok: pin,
    priceOutputPerMTok: pout,
    costPerComplaint: costPerComplaint === null ? null : Number(costPerComplaint.toFixed(6)),
  };
}

export function storeMeta(s: AnalysisStore) {
  return { analyzedAt: s.analyzedAt, model: s.model };
}

/** จำกัดจำนวนงานพร้อมกัน */
export async function mapLimit<T>(list: T[], limit: number, fn: (x: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (i < list.length) {
      const x = list[i++];
      await fn(x);
    }
  });
  await Promise.all(workers);
}
