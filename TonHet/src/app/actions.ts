"use server";

import { refresh } from "next/cache";
import { getApi } from "@/lib/api";
import { humanMessage } from "@/lib/api/errors";
import type { CauseLink, ImportJob, ImportRequest } from "@/lib/api/types";

// Server Actions ที่ปุ่มบนหน้าเว็บเรียก ทุกตัวผ่าน getApi() จึงสลับ mock / API จริงด้วย USE_MOCK ที่เดียว
// Server Action เป็น endpoint สาธารณะ: ตรวจค่าที่รับเข้ามาทุกตัวก่อนส่งต่อ

export type ActionResult<T> = { ok: true; data: T } | { ok: false; message: string };

const MAX_UPLOAD_CHARS = 900_000; // Server Action รับได้ราว 1 MB
const ID = /^[\w.-]{1,64}$/;

async function run<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return { ok: true, data: await fn() };
  } catch (e) {
    console.error("[action]", e);
    return { ok: false, message: humanMessage(e) };
  }
}

const bad = (message: string): ActionResult<never> => ({ ok: false, message });

export async function startImportAction(req: ImportRequest): Promise<ActionResult<ImportJob>> {
  if (!req || typeof req !== "object") return bad("ไม่ได้เลือกไฟล์นำเข้า");
  if ("sourceId" in req) {
    if (typeof req.sourceId !== "string" || !ID.test(req.sourceId)) return bad("ไม่พบไฟล์นำเข้านี้");
    return run(async () => (await getApi()).startImport({ sourceId: req.sourceId }));
  }
  if (typeof req.fileName !== "string" || req.fileName.length > 200) return bad("ชื่อไฟล์ไม่ถูกต้อง");
  if (typeof req.content !== "string" || !req.content.trim()) return bad(`ไฟล์ ${req.fileName} ว่างเปล่า`);
  if (req.content.length > MAX_UPLOAD_CHARS) return bad("ไฟล์ใหญ่เกิน 900 KB แบ่งเป็นหลายไฟล์แล้วนำเข้าทีละไฟล์");
  return run(async () => (await getApi()).startImport({ fileName: req.fileName, content: req.content }));
}

export async function importJobAction(jobId: string): Promise<ActionResult<ImportJob | null>> {
  if (typeof jobId !== "string" || !ID.test(jobId)) return bad("ไม่พบงานนำเข้านี้");
  return run(async () => (await getApi()).getImportJob(jobId));
}

export async function reviewLinkAction(linkId: string, decision: "confirmed" | "rejected"): Promise<ActionResult<CauseLink>> {
  if (typeof linkId !== "string" || !ID.test(linkId)) return bad("ไม่พบความเชื่อมโยงนี้");
  if (decision !== "confirmed" && decision !== "rejected") return bad("คำตอบไม่ถูกต้อง");
  const result = await run(async () => (await getApi()).reviewLink(linkId, decision));
  if (result.ok) refresh();
  return result;
}

export async function reanalyzeTicketAction(ticketId: string): Promise<ActionResult<null>> {
  if (typeof ticketId !== "string" || !ID.test(ticketId)) return bad("ไม่พบใบงานนี้");
  const result = await run(async () => {
    await (await getApi()).reanalyzeTicket(ticketId);
    return null;
  });
  refresh();
  return result;
}

export async function resetDemoAction(): Promise<ActionResult<null>> {
  const result = await run(async () => {
    await (await getApi()).resetDemo();
    return null;
  });
  if (result.ok) refresh();
  return result;
}

export async function reanalyzeAllAction(): Promise<ActionResult<ImportJob>> {
  const result = await run(async () => (await getApi()).reanalyzeAll());
  if (result.ok) refresh();
  return result;
}
