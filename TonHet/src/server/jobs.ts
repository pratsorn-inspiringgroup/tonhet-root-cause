import "server-only";
import type { AnalysisStore, Complaint, ComplaintInput, ImportProgressResponse, StepLog } from "@/shared/types";
import { AiError, resolveModel } from "./ai";
import { MAX_CONCURRENCY } from "./config";
import { loadReference } from "./data";
import { HttpError } from "./http";
import { classify } from "./pipeline/classify";
import { readBaseline, readStore, saveBaseline, updateStore } from "./store";
import { detachNonComplaints, openSingletonTickets } from "./tickets";
import { mapLimit, nowIso } from "./util";

// ตัวรันงานเบื้องหลัง (TASKS B1.7): ทีละ 1 งาน วิเคราะห์พร้อมกันไม่เกิน 4 เรื่อง นับความคืบหน้าทีละเรื่อง
// สถานะงานเก็บในหน่วยความจำ (server เริ่มใหม่แล้วงานหาย = NOT_FOUND ตาม api.md) ผลวิเคราะห์เก็บในไฟล์

interface Job extends Omit<ImportProgressResponse, "ok"> {
  isBaseline: boolean;
}

const g = globalThis as unknown as { __tonhetJobs?: Map<string, Job> };
const jobs = (g.__tonhetJobs ??= new Map<string, Job>());

export function getJob(id: string): ImportProgressResponse | null {
  const j = jobs.get(id);
  if (!j) return null;
  const { isBaseline: _b, ...rest } = j;
  return { ok: true, ...rest };
}

export function isBusy(): boolean {
  for (const j of jobs.values()) if (j.state === "running") return true;
  return false;
}

export function assertNotBusy(): void {
  if (isBusy()) throw new HttpError("IMPORT_BUSY");
}

function newJob(total: number, isBaseline: boolean): Job {
  const id = `J-${Date.now().toString(36).toUpperCase()}`;
  const job: Job = { jobId: id, state: "running", total, processed: 0, failed: 0, startedAt: nowIso(), finishedAt: null, isBaseline };
  jobs.set(id, job);
  return job;
}

function modelLabel(): string {
  const main = resolveModel(false);
  const fast = resolveModel(true);
  return fast === main ? main : `${main}, ${fast}`;
}

const catName = async (id: string) => (await loadReference()).categories.find((c) => c.id === id)?.name ?? id;
const levelName = async (n: number) => (await loadReference()).urgencyLevels.find((l) => l.level === n)?.label ?? String(n);

/** ขั้น 1 ของเรื่องเดียว: จัดหมวด แล้วเก็บผลหรือเก็บเป็นรอวิเคราะห์ */
async function classifyOne(c: Complaint, job: Job): Promise<void> {
  let step: StepLog;
  try {
    const { value, usage } = await classify(c);
    const resultTh = value.isComplaint
      ? `หมวด ${await catName(value.category)} ระดับ ${value.urgency} (${await levelName(value.urgency)})`
      : "ไม่ใช่เรื่องร้องเรียน ไม่เปิดใบงาน";
    step = { step: "classify", ticketId: null, complaintId: c.id, ms: usage.ms, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, resultTh, error: null };
    await updateStore((s) => {
      const x = s.complaints.find((y) => y.id === c.id);
      if (x) {
        x.classification = value;
        x.status = "analyzed";
        x.error = null;
      }
      s.steps.push(step);
    });
  } catch (e) {
    const code = e instanceof AiError ? e.code : "AI_UNAVAILABLE";
    if (e instanceof AiError) console.error("[classify]", c.id, e.code, e.detail ?? "");
    else console.error("[classify]", c.id, e);
    const u = e instanceof AiError ? e.usage : null;
    step = { step: "classify", ticketId: null, complaintId: c.id, ms: u?.ms ?? 0, inputTokens: u?.inputTokens ?? null, outputTokens: u?.outputTokens ?? null, resultTh: "AI ไม่ตอบ เรื่องนี้รอวิเคราะห์", error: code };
    await updateStore((s) => {
      const x = s.complaints.find((y) => y.id === c.id);
      if (x) {
        x.classification = null;
        x.status = "pending";
        x.error = code;
      }
      s.steps.push(step);
    });
    job.failed += 1;
  } finally {
    job.processed += 1;
  }
}

/** ขั้นหลังจัดหมวด: จัดเรื่องเข้าใบงาน (ขั้น 2-6 ต่อที่นี่) */
async function afterClassify(complaintIds: string[]): Promise<void> {
  await updateStore((s: AnalysisStore) => {
    detachNonComplaints(s);
    openSingletonTickets(s, complaintIds);
  });
}

async function runJob(job: Job, complaintIds: string[]): Promise<void> {
  try {
    const s = await readStore();
    const targets = complaintIds
      .map((id) => s.complaints.find((c) => c.id === id))
      .filter((c): c is Complaint => Boolean(c));
    await mapLimit(targets, MAX_CONCURRENCY, (c) => classifyOne(c, job));
    await afterClassify(complaintIds);
    const final = await updateStore((st) => {
      st.analyzedAt = nowIso();
      st.model = modelLabel();
      return structuredClone(st);
    });
    if (job.isBaseline) await saveBaseline(final);
  } catch (e) {
    console.error("[job]", job.jobId, e);
  } finally {
    job.state = "done";
    job.finishedAt = nowIso();
  }
}

export interface StartResult {
  jobId: string;
  accepted: number;
  /** รหัสที่มีอยู่แล้วและวิเคราะห์เสร็จแล้ว จึงข้าม */
  duplicates: { index: number; id: string }[];
}

/** นำเรื่องเข้าที่เก็บผลแล้วเริ่มงานเบื้องหลัง (api.md POST /api/import) */
export async function startImport(items: { index: number; item: ComplaintInput }[]): Promise<StartResult> {
  assertNotBusy();
  const isBaseline = (await readBaseline()) === null;
  const duplicates: { index: number; id: string }[] = [];
  const toAnalyze: string[] = [];

  await updateStore((s) => {
    for (const { index, item } of items) {
      const existing = s.complaints.find((c) => c.id === item.id);
      if (existing) {
        // เรื่องเดิมที่รอวิเคราะห์ถูกวิเคราะห์ใหม่ เรื่องเดิมที่เสร็จแล้วถูกข้าม (api.md หัวข้อ 2)
        if (existing.status === "pending") toAnalyze.push(existing.id);
        else duplicates.push({ index, id: item.id });
        continue;
      }
      s.complaints.push({ ...item, status: "pending", isBaseline, classification: null, ticketId: null, error: null });
      toAnalyze.push(item.id);
    }
  });

  const job = newJob(toAnalyze.length, isBaseline);
  if (toAnalyze.length === 0) {
    job.state = "done";
    job.finishedAt = nowIso();
  } else {
    // ไม่ await: ตอบ 202 ก่อนแล้วทำงานต่อใน process เดียวกัน (รันบนโน้ตบุ๊ก next dev/start)
    void runJob(job, toAnalyze);
  }
  return { jobId: job.jobId, accepted: toAnalyze.length, duplicates };
}
