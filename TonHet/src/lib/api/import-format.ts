import type { Channel, ComplaintInput, ImportSkip } from "./types";

// ตรวจไฟล์นำเข้าตาม "รูปแบบไฟล์นำเข้า" ใน intent.md
// - เรื่องที่ขาดฟิลด์บังคับ: ข้ามเรื่องนั้นและบอกว่าขาดอะไร ไม่หยุดทั้งไฟล์
// - ฟิลด์ที่ไม่อยู่ในตาราง: ตัดทิ้ง (เก็บเฉพาะ whitelist ด้านล่าง)
// ใช้ในโหมด mock และใช้ฝั่ง API จริงได้ด้วย

const CHANNELS: Channel[] = ["traffy", "line", "phone", "walk-in"];

/** เลขไทย ๐–๙ เป็นเลขอารบิก */
function toArabicDigits(s: string): string {
  return s.replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50));
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.trim() ? v.trim() : undefined;
}

function num(v: unknown): number | undefined {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string" && v.trim()) {
    const n = Number(toArabicDigits(v.trim()));
    return Number.isFinite(n) ? n : undefined;
  }
  return undefined;
}

export type ParseResult =
  | { ok: true; complaints: ComplaintInput[]; skipped: ImportSkip[] }
  | { ok: false; message: string };

export function parseImport(data: unknown): ParseResult {
  if (!Array.isArray(data)) {
    return { ok: false, message: "ไฟล์ต้องเป็นรายการเรื่อง (JSON array) เช่น [ { \"id\": \"RPT-021\", ... } ]" };
  }
  const complaints: ComplaintInput[] = [];
  const skipped: ImportSkip[] = [];

  data.forEach((row, index) => {
    if (typeof row !== "object" || row === null || Array.isArray(row)) {
      skipped.push({ index, missing: ["ทั้งรายการ (ไม่ใช่ object)"] });
      return;
    }
    const r = row as Record<string, unknown>;
    const id = str(r.id);
    const channel = str(r.channel)?.toLowerCase() as Channel | undefined;
    const text = str(r.text);
    const reportedAt = str(r.reportedAt);

    const missing: string[] = [];
    if (!id) missing.push("id");
    if (!channel || !CHANNELS.includes(channel)) missing.push("channel");
    if (!text) missing.push("text");
    if (!reportedAt || Number.isNaN(Date.parse(reportedAt))) missing.push("reportedAt");
    if (missing.length) {
      skipped.push({ index, id, missing });
      return;
    }

    complaints.push({
      id: id!,
      channel: channel!,
      text: text!,
      reportedAt: reportedAt!,
      lang: str(r.lang),
      address: str(r.address),
      area: str(r.area),
      lat: num(r.lat),
      lng: num(r.lng),
      imageCaption: str(r.imageCaption),
    });
  });

  return { ok: true, complaints, skipped };
}
