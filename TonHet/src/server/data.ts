import "server-only";
import { readFile } from "node:fs/promises";
import type { Category, Urgency } from "@/shared/types";
import { MOCK_FILE } from "./config";
import { HttpError } from "./http";

// อ่านเฉพาะค่าตั้งของระบบจากไฟล์ข้อมูลจำลอง: meta, categories, urgencyLevels, duplicateRule
// ไม่อ่านรายการเรื่อง (เรื่องเข้าทางไฟล์นำเข้าเท่านั้น) และไม่อ่านส่วนวัดผลของหน้า /eval (FR6.3)

export interface CategoryInfo {
  id: Category;
  name: string;
  team: string;
  defaultUrgency: Urgency;
  /** หมวดที่อาจเป็นต้นเหตุของหมวดนี้ ใช้แค่เลือกคู่ให้ AI ดู ไม่ใช่คำตอบ */
  causedBy: Category[];
  safetyNote: string | null;
}

export interface UrgencyInfo {
  level: Urgency;
  label: string;
  meaning: string;
}

export interface DuplicateRule {
  maxMeters: number;
  maxHours: number;
  /** กลุ่มหมวดที่นับเป็นหมวดเดียวกันเมื่อหาเรื่องซ้ำ เช่น flood กับ drain */
  sameGroups: Category[][];
}

export interface Reference {
  district: string;
  categories: CategoryInfo[];
  urgencyLevels: UrgencyInfo[];
  duplicateRule: DuplicateRule;
}

let cached: Reference | null = null;

export async function loadReference(): Promise<Reference> {
  if (cached) return cached;
  let raw: string;
  try {
    raw = await readFile(MOCK_FILE, "utf8");
  } catch {
    throw new HttpError("DATA_FILE_MISSING");
  }
  const j = JSON.parse(raw) as Record<string, unknown>;
  const meta = (j.meta ?? {}) as { district?: string };
  const cats = (j.categories ?? []) as Array<Record<string, unknown>>;
  const levels = (j.urgencyLevels ?? []) as Array<Record<string, unknown>>;
  const dup = (j.duplicateRule ?? {}) as { maxMeters?: number; maxHours?: number; exceptions?: Array<{ categories?: string[] }> };

  cached = {
    district: meta.district ?? "",
    categories: cats.map((c) => ({
      id: c.id as Category,
      name: String(c.name ?? c.id),
      team: String(c.team ?? ""),
      defaultUrgency: (c.defaultUrgency ?? 3) as Urgency,
      causedBy: (Array.isArray(c.causedBy) ? c.causedBy : []) as Category[],
      safetyNote: typeof c.safetyNote === "string" ? c.safetyNote : null,
    })),
    urgencyLevels: levels.map((l) => ({
      level: l.level as Urgency,
      label: String(l.label ?? ""),
      meaning: String(l.meaning ?? ""),
    })),
    duplicateRule: {
      maxMeters: dup.maxMeters ?? 100,
      maxHours: dup.maxHours ?? 24,
      sameGroups: (dup.exceptions ?? []).map((x) => (x.categories ?? []) as Category[]).filter((g) => g.length > 1),
    },
  };
  return cached;
}
