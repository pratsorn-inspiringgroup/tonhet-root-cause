import "server-only";
import type { AnalysisStore, Category, Complaint, Ticket } from "@/shared/types";
import { CAUSE_RADIUS_M, CAUSE_WINDOW_DAYS } from "../config";
import type { Reference } from "../data";
import { distanceM, hasCoords } from "../util";

// ขั้น 2 ค้นเรื่องใกล้เคียง (FR2.2) เป็นโค้ด ไม่เรียก AI
// ผลของขั้นนี้คือ "คู่ที่ควรส่งให้ AI ดู" เท่านั้น ไม่ใช่คำตอบ AI เป็นคนตัดสินในขั้นถัดไป

const HOUR = 3600_000;

/** หมวดที่นับเป็นหมวดเดียวกันตอนหาเรื่องซ้ำ (เช่น flood กับ drain ตาม duplicateRule) */
function dupGroupOf(ref: Reference, cat: Category): string {
  const g = ref.duplicateRule.sameGroups.find((x) => x.includes(cat));
  return g ? [...g].sort().join("+") : cat;
}

const isActive = (c: Complaint) => c.status === "analyzed" && c.classification?.isComplaint === true;

/**
 * คู่เรื่องที่อาจซ้ำ: หมวดเดียวกัน (ตามกลุ่ม) ไม่เกิน maxMeters ภายใน maxHours
 * อย่างน้อย 1 เรื่องในคู่ต้องเป็นเรื่องใหม่ และยังไม่อยู่ใบงานเดียวกัน เรื่องไม่มีพิกัดไม่ตรวจ (FR1.4)
 */
export function duplicateCandidates(s: AnalysisStore, ref: Reference, newIds: string[]): [string, string][] {
  const pool = s.complaints.filter((c) => isActive(c) && hasCoords(c));
  const fresh = new Set(newIds);
  const seen = new Set<string>();
  const pairs: [string, string][] = [];
  const { maxMeters, maxHours } = ref.duplicateRule;

  for (const a of pool) {
    if (!fresh.has(a.id)) continue;
    for (const b of pool) {
      if (a.id === b.id) continue;
      if (a.ticketId && a.ticketId === b.ticketId) continue;
      if (dupGroupOf(ref, a.classification!.category) !== dupGroupOf(ref, b.classification!.category)) continue;
      if (Math.abs(Date.parse(a.reportedAt) - Date.parse(b.reportedAt)) > maxHours * HOUR) continue;
      if (distanceM(a as never, b as never) > maxMeters) continue;
      const pair = [a.id, b.id].sort() as [string, string];
      const key = pair.join("|");
      if (seen.has(key)) continue;
      seen.add(key);
      pairs.push(pair);
    }
  }
  return pairs;
}

/** แบ่งคู่เป็นกลุ่มที่เชื่อมกัน เพื่อส่ง AI ทีละกลุ่มพร้อมกัน */
export function pairComponents(pairs: [string, string][]): [string, string][][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    if (!parent.has(x)) parent.set(x, x);
    const p = parent.get(x)!;
    if (p === x) return x;
    const r = find(p);
    parent.set(x, r);
    return r;
  };
  for (const [a, b] of pairs) parent.set(find(a), find(b));
  const groups = new Map<string, [string, string][]>();
  for (const p of pairs) {
    const r = find(p[0]);
    groups.set(r, [...(groups.get(r) ?? []), p]);
  }
  return [...groups.values()];
}

function ticketTime(s: AnalysisStore, t: Ticket): number[] {
  return t.complaintIds.map((id) => Date.parse(s.complaints.find((c) => c.id === id)?.reportedAt ?? "")).filter(Number.isFinite);
}

function near(s: AnalysisStore, a: Ticket, b: Ticket): boolean {
  if (!a.location || !b.location) return false;
  if (distanceM(a.location, b.location) > CAUSE_RADIUS_M) return false;
  const ta = ticketTime(s, a);
  const tb = ticketTime(s, b);
  if (!ta.length || !tb.length) return false;
  const gap = Math.min(...ta.flatMap((x) => tb.map((y) => Math.abs(x - y))));
  return gap <= CAUSE_WINDOW_DAYS * 24 * HOUR;
}

/** ระยะห่าง (ม.) และเวลาห่างที่ใกล้ที่สุด (ชม.) ระหว่างสองใบงาน ส่งให้ AI ดูประกอบ */
export function ticketGap(s: AnalysisStore, a: Ticket, b: Ticket): { distanceM: number | null; hoursApart: number | null } {
  const d = a.location && b.location ? Math.round(distanceM(a.location, b.location)) : null;
  const ta = ticketTime(s, a);
  const tb = ticketTime(s, b);
  const h = ta.length && tb.length ? Math.min(...ta.flatMap((x) => tb.map((y) => Math.abs(x - y)))) / HOUR : null;
  return { distanceM: d, hoursApart: h === null ? null : Math.round(h * 10) / 10 };
}

/**
 * หมวดที่อาจเป็นต้นเหตุของใบงาน: causedBy จากไฟล์ข้อมูล รวมกับหมวดที่ขั้นจัดหมวดเสนอ (possibleCauses)
 * ทำให้ต้นเหตุข้ามหมวดที่ไฟล์ข้อมูลไม่ได้เขียนไว้ (เช่น อาการที่ผู้แจ้งไม่รู้สาเหตุ) ถูกส่งให้ AI ตัดสินได้
 */
function causeCategoriesOf(s: AnalysisStore, ref: Reference, t: Ticket): Set<Category> {
  const out = new Set<Category>(ref.categories.find((c) => c.id === t.category)?.causedBy ?? []);
  // ใบงานที่ AI บอกว่าเป็นอาการของปัญหาอื่น: ดูใบงานใกล้เคียงได้ทุกหมวด เพราะผู้แจ้งเห็นแค่ผล
  // AI ขั้นจัดหมวดเห็นเรื่องเดียวจึงเดาหมวดต้นเหตุได้ไม่ครบ ให้ AI ขั้นหาต้นเหตุเป็นคนตัดสิน
  const isSymptom = s.complaints.some((c) => t.complaintIds.includes(c.id) && (c.classification?.possibleCauses?.length ?? 0) > 0);
  if (isSymptom) for (const c of ref.categories) out.add(c.id);
  out.delete(t.category);
  return out;
}

export interface CauseCandidate {
  causeTicketId: string;
  /** ใบงานที่อาจเป็นผลของ causeTicketId */
  effectTicketIds: string[];
}

/**
 * คู่ที่อาจเป็นต้นเหตุ: หมวดของต้นเหตุอยู่ในหมวดที่อาจเป็นต้นเหตุของผล ไม่เกิน 300 ม. ภายใน 7 วัน
 * รวมผลทุกใบของต้นเหตุเดียวกันเป็น 1 ชุด ให้ AI ดูทีเดียว คืนเฉพาะชุดที่แตะใบงานที่เปลี่ยน
 */
export function causeCandidates(s: AnalysisStore, ref: Reference, changed: Set<string>): CauseCandidate[] {
  const byCause = new Map<string, Set<string>>();
  for (const effect of s.tickets) {
    const causes = causeCategoriesOf(s, ref, effect);
    if (!causes.size) continue;
    for (const cause of s.tickets) {
      if (cause.id === effect.id || !causes.has(cause.category)) continue;
      if (!near(s, cause, effect)) continue;
      byCause.set(cause.id, (byCause.get(cause.id) ?? new Set()).add(effect.id));
    }
  }
  const out: CauseCandidate[] = [];
  for (const [causeTicketId, effects] of byCause) {
    const effectTicketIds = [...effects].sort();
    if (changed.has(causeTicketId) || effectTicketIds.some((e) => changed.has(e))) out.push({ causeTicketId, effectTicketIds });
  }
  return out;
}

export interface SpreadHint {
  /** หมวดที่ใบงานนี้อาจทำให้เกิดต่อ (อ่าน causedBy กลับด้าน) */
  categories: Category[];
  /** ใบงานหมวดนั้นที่มีอยู่แล้วในระยะ 300 ม. ภายใน 7 วัน (ใช้กับ "ลามไปแล้ว") */
  existingTicketIds: string[];
}

/** เตรียมข้อมูลให้ขั้นถ้ายังไม่แก้ (FR2.2 ส่วนท้าย) */
export function spreadHint(s: AnalysisStore, ref: Reference, t: Ticket): SpreadHint {
  const categories = ref.categories.filter((c) => c.causedBy.includes(t.category)).map((c) => c.id);
  // ใบงานใกล้กันที่หมวดของใบงานนี้อาจเป็นต้นเหตุ (จาก causedBy หรือ possibleCauses ของใบงานนั้น)
  const existing = s.tickets.filter((x) => x.id !== t.id && causeCategoriesOf(s, ref, x).has(t.category) && near(s, t, x));
  for (const x of existing) if (!categories.includes(x.category)) categories.push(x.category);
  return { categories, existingTicketIds: existing.map((x) => x.id) };
}
