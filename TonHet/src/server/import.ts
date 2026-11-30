import "server-only";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { Channel, ComplaintInput, RequiredField, SkippedComplaint } from "@/shared/types";
import { IMPORT_DIR, MAX_UPLOAD_BYTES } from "./config";
import { HttpError } from "./http";

// ตรวจไฟล์นำเข้า (FR1.1-FR1.4, api.md หัวข้อ 2)
// คัดลอกเฉพาะฟิลด์ที่อนุญาต (whitelist) ฟิลด์อื่นทุกตัวถูกตัดทิ้งโดยไม่ต้องรู้ชื่อ (FR1.3)

const CHANNELS: readonly Channel[] = ["traffy", "line", "phone", "walk-in"];
const FIELD_TH: Record<RequiredField, string> = {
  id: "รหัสเรื่อง (id)",
  channel: "ช่องทาง (channel)",
  text: "ข้อความ (text)",
  reportedAt: "เวลาที่แจ้ง (reportedAt)",
};
// ISO 8601 ที่มีเขตเวลา เช่น 2026-11-26T07:10:00+07:00 หรือ ...Z
const ISO_WITH_TZ = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

export async function listImportFiles(): Promise<string[]> {
  let names: string[];
  try {
    names = await readdir(IMPORT_DIR);
  } catch {
    throw new HttpError("DATA_FILE_MISSING", "ไม่พบโฟลเดอร์ไฟล์นำเข้า");
  }
  return names.filter((n) => n.toLowerCase().endsWith(".json")).sort();
}

/** อ่านไฟล์จาก data/import/ รับเฉพาะชื่อไฟล์ ห้ามมี / \ หรือ .. */
export async function readImportFile(name: unknown): Promise<string> {
  if (typeof name !== "string" || !name.trim()) {
    throw new HttpError("BAD_REQUEST", "ข้อมูลที่ส่งมาไม่ถูกต้อง: ต้องระบุชื่อไฟล์ (file)");
  }
  if (/[\\/]/.test(name) || name.includes("..")) {
    throw new HttpError("BAD_REQUEST", "ข้อมูลที่ส่งมาไม่ถูกต้อง: ชื่อไฟล์ต้องไม่มี / \\ หรือ ..");
  }
  const full = path.join(IMPORT_DIR, name);
  try {
    const s = await stat(full);
    if (!s.isFile()) throw new Error("not a file");
    if (s.size > MAX_UPLOAD_BYTES) throw new HttpError("BAD_REQUEST", "ข้อมูลที่ส่งมาไม่ถูกต้อง: ไฟล์ใหญ่เกิน 1 MB");
    return await readFile(full, "utf8");
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError("IMPORT_FILE_NOT_FOUND", `ไม่พบไฟล์ ${name} ในโฟลเดอร์นำเข้า`);
  }
}

export function checkUploadSize(content: unknown): string {
  if (typeof content !== "string") {
    throw new HttpError("BAD_REQUEST", "ข้อมูลที่ส่งมาไม่ถูกต้อง: ต้องส่งเนื้อไฟล์ (content) เป็นข้อความ");
  }
  if (Buffer.byteLength(content, "utf8") > MAX_UPLOAD_BYTES) {
    throw new HttpError("BAD_REQUEST", "ข้อมูลที่ส่งมาไม่ถูกต้อง: ไฟล์ใหญ่เกิน 1 MB");
  }
  return content;
}

/** แปลงตำแหน่งตัวอักษรเป็นบรรทัดและตัวที่ (เริ่มที่ 1) */
function lineCol(text: string, pos: number): { line: number; col: number } {
  const before = text.slice(0, pos);
  const line = before.split("\n").length;
  const col = pos - before.lastIndexOf("\n");
  return { line, col };
}

function parseError(text: string, e: unknown): HttpError {
  const msg = e instanceof Error ? e.message : "";
  let where: { line: number; col: number } | null = null;
  const lc = msg.match(/line (\d+) column (\d+)/i);
  const p = msg.match(/position (\d+)/i);
  if (lc) where = { line: Number(lc[1]), col: Number(lc[2]) };
  else if (p) where = lineCol(text, Number(p[1]));
  else if (/end of (json|data) input|unterminated|end of input/i.test(msg)) where = lineCol(text, text.length);
  const at = where ? `ผิดที่บรรทัด ${where.line} ตัวที่ ${where.col}` : "อ่านไม่ได้";
  return new HttpError("IMPORT_NOT_JSON", `ไฟล์นี้ไม่ใช่ JSON: ${at}`);
}

function typeNameTh(v: unknown): string {
  if (v === null) return "ค่าว่าง (null)";
  if (Array.isArray(v)) return "รายการ";
  switch (typeof v) {
    case "object":
      return "object เดียว ไม่ใช่รายการ";
    case "string":
      return "ข้อความ";
    case "number":
      return "ตัวเลข";
    case "boolean":
      return "ค่าจริง/เท็จ";
    default:
      return typeof v;
  }
}

/** parse ทั้งไฟล์ ไม่ใช่ JSON = IMPORT_NOT_JSON, ไม่ใช่ array = IMPORT_NOT_ARRAY */
export function parseImportText(text: string): unknown[] {
  let v: unknown;
  try {
    v = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch (e) {
    throw parseError(text, e);
  }
  if (!Array.isArray(v)) {
    throw new HttpError("IMPORT_NOT_ARRAY", `ไฟล์ต้องเป็นรายการของเรื่อง (JSON array) แต่ไฟล์นี้เป็น ${typeNameTh(v)}`);
  }
  return v;
}

const optStr = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);
const optNum = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

export interface ValidatedItems {
  items: ComplaintInput[];
  skipped: SkippedComplaint[];
}

/** ตรวจทีละรายการ ข้ามรายการที่ขาดฟิลด์บังคับ ไม่หยุดทั้งไฟล์ (FR1.2) */
export function validateItems(raw: unknown[]): ValidatedItems {
  const items: ComplaintInput[] = [];
  const skipped: SkippedComplaint[] = [];
  const seen = new Set<string>();

  raw.forEach((r, index) => {
    if (!r || typeof r !== "object" || Array.isArray(r)) {
      skipped.push({
        index,
        id: null,
        missingFields: ["id", "channel", "text", "reportedAt"],
        reason: `รายการที่ ${index + 1} ไม่ใช่ข้อมูลเรื่องร้องเรียน จึงข้ามรายการนี้`,
      });
      return;
    }
    const o = r as Record<string, unknown>;
    const id = optStr(o.id)?.trim();
    const missing: RequiredField[] = [];
    if (!id) missing.push("id");
    if (typeof o.channel !== "string" || !CHANNELS.includes(o.channel as Channel)) missing.push("channel");
    if (!optStr(o.text)) missing.push("text");
    if (typeof o.reportedAt !== "string" || !ISO_WITH_TZ.test(o.reportedAt) || Number.isNaN(Date.parse(o.reportedAt))) {
      missing.push("reportedAt");
    }
    const label = id ? `เรื่อง ${id}` : `รายการที่ ${index + 1}`;
    if (missing.length) {
      skipped.push({
        index,
        id: id ?? null,
        missingFields: missing,
        reason: `${label} ขาดหรือมีค่าผิดที่ ${missing.map((f) => FIELD_TH[f]).join(", ")} จึงข้ามเรื่องนี้`,
      });
      return;
    }
    if (seen.has(id!)) {
      skipped.push({ index, id: id!, missingFields: [], reason: `${label} มีรหัสซ้ำกับรายการก่อนหน้าในไฟล์นี้ จึงข้ามเรื่องนี้` });
      return;
    }
    seen.add(id!);

    const item: ComplaintInput = {
      id: id!,
      channel: o.channel as Channel,
      text: o.text as string,
      reportedAt: o.reportedAt as string,
    };
    const lang = optStr(o.lang);
    const address = optStr(o.address);
    const imageCaption = optStr(o.imageCaption);
    const area = optStr(o.area);
    const lat = optNum(o.lat);
    const lng = optNum(o.lng);
    if (lang) item.lang = lang;
    if (address) item.address = address;
    if (lat !== undefined && lng !== undefined) {
      item.lat = lat;
      item.lng = lng;
    }
    if (imageCaption) item.imageCaption = imageCaption;
    if (area) item.area = area;
    items.push(item);
  });

  return { items, skipped };
}
