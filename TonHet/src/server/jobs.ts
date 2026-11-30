import "server-only";
import type { AnalysisStore, Complaint, ComplaintInput, ImportProgressResponse, StepLog } from "@/shared/types";
import { AiError, resolveModel } from "./ai";
import { analyzeTickets, refreshDispatch } from "./analyze";
import { MAX_CONCURRENCY } from "./config";
import { loadReference } from "./data";
import { HttpError } from "./http";
import { classify } from "./pipeline/classify";
import { duplicateCandidates, pairComponents } from "./pipeline/retrieve";
import { verifyPairs } from "./pipeline/verify";
import { readBaseline, readStore, replaceStore, saveBaseline, updateStore } from "./store";
import { applyMergeDecisions, detachNonComplaints, openSingletonTickets } from "./tickets";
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

/** ขั้น 2-3: ค้นเรื่องที่อาจซ้ำ (โค้ด) แล้วให้ AI ตรวจ คืนรหัสใบงานที่เปลี่ยน (FR2.2, FR2.3, FR2.7) */
async function dedupe(newIds: string[]): Promise<Set<string>> {
  const ref = await loadReference();
  const changed = new Set<string>();

  // เปิดใบงานให้เรื่องใหม่ก่อน แล้วค่อยรวมตามผลตรวจ
  await updateStore((s: AnalysisStore) => {
    detachNonComplaints(s);
    for (const tid of openSingletonTickets(s, newIds)) changed.add(tid);
    for (const c of s.complaints) if (newIds.includes(c.id) && c.ticketId) changed.add(c.ticketId);
  });

  const t0 = Date.now();
  const snap = await readStore();
  const pairs = duplicateCandidates(snap, ref, newIds);
  const retrieveMs = Date.now() - t0;
  const activeNew = snap.complaints.filter((c) => newIds.includes(c.id) && c.classification?.isComplaint);
  await updateStore((s) => {
    for (const c of activeNew) {
      const n = pairs.filter((p) => p.includes(c.id)).length;
      const resultTh =
        typeof c.lat !== "number" || typeof c.lng !== "number"
          ? "เรื่องนี้ไม่มีพิกัด จึงไม่ตรวจเรื่องซ้ำ"
          : n
            ? `พบเรื่องใกล้เคียงที่อาจซ้ำ ${n} เรื่อง (หมวดเดียวกัน ไม่เกิน ${ref.duplicateRule.maxMeters} ม. ภายใน ${ref.duplicateRule.maxHours} ชม.) ส่งให้ AI ตรวจ`
            : "ไม่พบเรื่องใกล้เคียงที่อาจซ้ำ";
      s.steps.push({ step: "retrieve", ticketId: c.ticketId, complaintId: c.id, ms: retrieveMs, inputTokens: null, outputTokens: null, resultTh, error: null });
    }
  });

  await mapLimit(pairComponents(pairs), MAX_CONCURRENCY, async (group) => {
    try {
      const { decisions, usage } = await verifyPairs(group, snap.complaints);
      await updateStore((s) => {
        for (const tid of applyMergeDecisions(s, decisions)) changed.add(tid);
        const same = decisions.filter((d) => d.sameProblem).length;
        const tid = s.complaints.find((c) => c.id === group[0][0])?.ticketId ?? null;
        s.steps.push({ step: "verify", ticketId: tid, complaintId: null, ms: usage.ms, inputTokens: usage.inputTokens, outputTokens: usage.outputTokens, resultTh: `ตรวจ ${decisions.length} คู่ เป็นปัญหาเดียวกัน ${same} คู่ ไม่ใช่ ${decisions.length - same} คู่`, error: null });
      });
    } catch (e) {
      const code = e instanceof AiError ? e.code : "AI_UNAVAILABLE";
      console.error("[verify]", code, e instanceof AiError ? (e.detail ?? "") : e);
      const u = e instanceof AiError ? e.usage : null;
      await updateStore((s) => {
        const tids = new Set(group.flat().map((cid) => s.complaints.find((c) => c.id === cid)?.ticketId).filter((x): x is string => Boolean(x)));
        for (const t of s.tickets) if (tids.has(t.id) && t.complaintIds.some((id) => newIds.includes(id))) t.error = code;
        s.steps.push({ step: "verify", ticketId: [...tids][0] ?? null, complaintId: null, ms: u?.ms ?? 0, inputTokens: u?.inputTokens ?? null, outputTokens: u?.outputTokens ?? null, resultTh: "AI ไม่ตอบ ยังไม่ได้รวมเรื่องซ้ำ", error: code });
      });
    }
  });

  const final = await readStore();
  return new Set([...changed].filter((id) => final.tickets.some((t) => t.id === id)));
}

/** ขั้นหลังจัดหมวด: รวมเรื่องซ้ำ แล้วหาต้นเหตุ ถ้ายังไม่แก้ เสนองานแก้ เฉพาะใบงานที่เปลี่ยน (FR2.7) */
async function afterClassify(complaintIds: string[]): Promise<void> {
  const changed = await dedupe(complaintIds);
  await analyzeTickets(changed);
}

/** สำเนาผลตั้งต้นสำหรับปุ่มรีเซ็ต: ไม่มีผลการยืนยันของเจ้าหน้าที่ (FR4.2) */
function asBaseline(s: AnalysisStore): AnalysisStore {
  const b = structuredClone(s);
  for (const l of b.links) {
    l.review = "pending";
    l.reviewedAt = null;
  }
  refreshDispatch(b);
  return b;
}

interface Batch {
  ids: string[];
  /** true = เมื่อชุดนี้จบ เก็บผลเป็นผลตั้งต้นของปุ่มรีเซ็ต */
  saveBaseline: boolean;
}

async function runJob(job: Job, batches: Batch[]): Promise<void> {
  try {
    for (const b of batches) {
      if (!b.ids.length) continue;
      const s = await readStore();
      const targets = b.ids.map((id) => s.complaints.find((c) => c.id === id)).filter((c): c is Complaint => Boolean(c));
      await mapLimit(targets, MAX_CONCURRENCY, (c) => classifyOne(c, job));
      await afterClassify(b.ids);
      const final = await updateStore((st) => {
        st.analyzedAt = nowIso();
        st.model = modelLabel();
        return structuredClone(st);
      });
      if (b.saveBaseline) await saveBaseline(asBaseline(final));
    }
  } catch (e) {
    console.error("[job]", job.jobId, e);
  } finally {
    job.state = "done";
    job.finishedAt = nowIso();
  }
}

/** วิเคราะห์ทุกเรื่องในที่เก็บผลใหม่ (FR4.3): ชุดตั้งต้นก่อนแล้วเก็บเป็นผลตั้งต้นใหม่ ตามด้วยเรื่องที่นำเข้าสด */
export async function startReanalyzeAll(): Promise<{ jobId: string; total: number }> {
  assertNotBusy();
  const batches = await updateStore((s) => {
    for (const c of s.complaints) {
      c.status = "pending";
      c.classification = null;
      c.ticketId = null;
      c.error = null;
    }
    s.tickets = [];
    s.links = [];
    s.steps = [];
    s.analyzedAt = null;
    const base = s.complaints.filter((c) => c.isBaseline).map((c) => c.id);
    const live = s.complaints.filter((c) => !c.isBaseline).map((c) => c.id);
    return [
      { ids: base, saveBaseline: base.length > 0 },
      { ids: live, saveBaseline: false },
    ] as Batch[];
  });
  const total = batches.reduce((n, b) => n + b.ids.length, 0);
  const job = newJob(total, false);
  if (!total) {
    job.state = "done";
    job.finishedAt = nowIso();
  } else void runJob(job, batches);
  return { jobId: job.jobId, total };
}

/** รีเซ็ตเดโม (FR4.2): กลับไปที่ผลตั้งต้นที่เก็บไว้ ลบเรื่องที่นำเข้าสดและผลการยืนยัน ไม่เรียก AI */
export async function resetDemo(): Promise<AnalysisStore> {
  assertNotBusy();
  const b = await readBaseline();
  if (!b) throw new HttpError("BASELINE_MISSING");
  const fresh = asBaseline(b);
  await replaceStore(fresh);
  return fresh;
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
    void runJob(job, [{ ids: toAnalyze, saveBaseline: isBaseline }]);
  }
  return { jobId: job.jobId, accepted: toAnalyze.length, duplicates };
}
