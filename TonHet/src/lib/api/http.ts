import "server-only";
import type * as W from "./contract";
import { ApiError, isApiErrorCode } from "./errors";
import { costThb } from "./price";
import type {
  CauseLink,
  Classification,
  Complaint,
  FixProposal,
  ImpactResult,
  ImportJob,
  ImportSkip,
  PipelineStep,
  TicketDetail,
  TicketRef,
  TicketStatus,
  TicketSummary,
  TonHetApi,
} from "./types";

// ตัวเรียก API จริง (USE_MOCK=false) ตามสัญญาใน docs/api-draft.md หัวข้อ 3 และ 4
// แปลงรูปแบบของ API (contract.ts) เป็นรูปแบบที่หน้าเว็บใช้ (types.ts) ที่ไฟล์นี้ที่เดียว สัญญาเปลี่ยนก็แก้ที่นี่
// ห้ามเติมผลเอง: ค่าที่ API ไม่ได้ส่งมาให้ว่างไว้ หน้าเว็บแสดงตามสถานะ
// API_BASE_URL ไม่ตั้ง = เรียกเซิร์ฟเวอร์ Next.js ตัวเดียวกันที่ localhost

const TIMEOUT_MS = 60_000;
const RUN_POLL_MS = 1_000; // สัญญาให้ถามความคืบหน้าทุก 1 วินาที
const RUN_WAIT_MS = 120_000; // วิเคราะห์ใบงานเดียวใหม่ เป้าไม่เกิน 30 วินาที เผื่อไว้ 4 เท่า
const NO_ADDRESS = "ไม่ระบุที่อยู่";
const SEED_LABEL = "เรื่องตั้งต้นทั้งหมด";

function baseUrl(): string {
  const raw = process.env.API_BASE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  return `http://localhost:${process.env.PORT || 3000}`;
}

/** อ่าน { error: { code, message } } ตามสัญญา (รองรับ { code, message } ระดับบนด้วย เช่น /api/ai/health) */
function readError(body: unknown): { code?: string; message?: string } {
  if (!body || typeof body !== "object") return {};
  const outer = (body as { error?: unknown }).error;
  const e = (outer && typeof outer === "object" ? outer : body) as { code?: unknown; message?: unknown };
  return {
    code: typeof e.code === "string" ? e.code : undefined,
    message: typeof e.message === "string" && e.message.trim() ? e.message : undefined,
  };
}

async function call<T>(path: string, init?: { method?: "GET" | "POST"; body?: unknown }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method: init?.method ?? "GET",
      headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    console.error("[api]", path, e);
    throw new ApiError("BACKEND_DOWN");
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // ไม่ใช่ JSON: ใช้ status ตัดสินด้านล่าง
  }

  if (!res.ok) {
    const { code, message } = readError(body);
    console.error("[api]", path, res.status, code ?? "", message ?? "");
    const known = code && isApiErrorCode(code) ? code : res.status === 404 ? "NOT_FOUND" : "INTERNAL";
    // แสดง error.message ของ API ตรงๆ ไม่มีข้อความจึงใช้ข้อความสำรองของรหัสนั้น
    throw new ApiError(known, message);
  }
  return body as T;
}

/** 404 NOT_FOUND → null ส่วน error อื่นส่งต่อ */
async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof ApiError && e.code === "NOT_FOUND") return null;
    throw e;
  }
}

const enc = encodeURIComponent;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const arr = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);
const opt = <T>(v: T | null | undefined): T | undefined => v ?? undefined;
const time = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
};
const joinModels = (models: string[] | null | undefined) => (arr(models).length ? arr(models).join(", ") : null);

// ===== แปลงรูปแบบ API → หน้าเว็บ =====

function ticketStatus(s: W.AnalysisStatus): TicketStatus {
  return s === "done" ? "analyzed" : s;
}

function toSummary(t: W.TicketSummary): TicketSummary {
  return {
    id: t.id,
    category: t.category,
    urgency: t.urgency,
    address: t.address ?? NO_ADDRESS,
    area: opt(t.area),
    status: ticketStatus(t.analysisStatus),
    channels: t.channelCounts ?? {},
    reporters: t.complaintCount,
    lastReportedAt: t.lastReportedAt,
    causeRole: t.rootCause?.asCause ? "cause" : t.rootCause?.asEffect ? "effect" : null,
    suggestEscalate: t.escalateSuggested,
  };
}

function toRef(t: W.TicketSummary): TicketRef {
  return { id: t.id, category: t.category, urgency: t.urgency, address: t.address ?? NO_ADDRESS };
}

function toClassification(c: W.Classification | null): Classification | null {
  if (!c || c.category === null || c.urgency === null) return null;
  return { isComplaint: c.isComplaint, category: c.category, urgency: c.urgency, reason: c.reason, summaryTh: c.summaryTh };
}

function toComplaint(c: W.Complaint, mergeReason: string | undefined): Complaint {
  return {
    id: c.id,
    channel: c.channel,
    text: c.text,
    reportedAt: c.reportedAt,
    // ไฟล์ไม่ระบุภาษา ใช้ภาษาที่ AI ตรวจได้
    lang: opt(c.lang) ?? opt(c.classification?.lang),
    address: opt(c.address),
    area: opt(c.area),
    lat: opt(c.lat),
    lng: opt(c.lng),
    imageCaption: opt(c.imageCaption),
    classification: toClassification(c.classification),
    mergeReason,
  };
}

/** เหตุผลที่รวมแต่ละเรื่องเข้าใบงาน: ใช้คู่ที่ AI ตอบว่าซ้ำกับเรื่องที่แจ้งก่อนหน้า เรื่องแรกของใบงานไม่มีเหตุผล */
function mergeReasons(complaints: W.Complaint[], decisions: W.MergeDecision[]): Map<string, string> {
  const out = new Map<string, string>();
  const earlier = new Set<string>();
  for (const c of [...complaints].sort((a, b) => time(a.reportedAt) - time(b.reportedAt))) {
    const d = decisions.find((m) => m.same && m.complaintIds.includes(c.id) && m.complaintIds.some((x) => x !== c.id && earlier.has(x)));
    if (d) out.set(c.id, d.reason);
    earlier.add(c.id);
  }
  return out;
}

function toLink(l: W.RootCauseLink): CauseLink {
  return {
    id: l.id,
    causeTicketId: l.causeTicketId,
    effectTicketIds: arr(l.effectTicketIds),
    cause: l.cause,
    evidence: arr(l.evidence),
    confidence: l.confidence,
    fix: l.fix ? { work: l.fix.task, team: l.fix.team } : null,
    review: { status: l.review.status, at: opt(l.review.at) },
    evidenceCheck: { kept: l.evidenceCheck?.passed ?? 0, dropped: l.evidenceCheck?.dropped ?? 0 },
  };
}

/** ยังไม่เสร็จหรือล้มเหลว = null หน้าเว็บแสดง "ยังประเมินไม่เสร็จ" พร้อม error */
function toImpact(i: W.Impact | null | undefined): ImpactResult | null {
  if (!i || i.status !== "done") return null;
  if (i.insufficientData) return { kind: "insufficient" };
  return {
    kind: "items",
    items: arr(i.items).map((x) => ({
      effect: x.effect,
      category: x.category,
      status: x.status,
      existingTicketId: opt(x.existingTicketId),
      within: x.within,
      likelihood: x.likelihood,
      reason: x.reason,
      evidence: arr(x.evidence),
      aiPredicted: x.aiPredicted,
    })),
  };
}

const PRIORITY: Record<W.Level, FixProposal["priority"]> = { สูง: "ด่วนที่สุด", กลาง: "ด่วน", ต่ำ: "ตามคิว" };

/** งานแก้อยู่บนความเชื่อมโยง ใช้ของความเชื่อมโยงที่ใบงานนี้เป็นต้นเหตุก่อน */
function toFix(ticketId: string, links: W.RootCauseLink[]): FixProposal | null {
  const link = links.find((l) => l.fix && l.causeTicketId === ticketId) ?? links.find((l) => l.fix);
  if (!link?.fix) return null;
  return { work: link.fix.task, team: link.fix.team, reason: link.fix.reason, priority: PRIORITY[link.fix.priority], linkId: link.id };
}

/** ขั้นเดียวกันมีได้หลายรายการ (ลองใหม่, จัดหมวดทีละเรื่อง) แผงแสดงรายการล่าสุดของแต่ละขั้น */
function latestSteps(steps: W.StepLog[]): W.StepLog[] {
  const byStep = new Map<W.StepId, W.StepLog>();
  for (const s of steps) {
    const prev = byStep.get(s.step);
    if (!prev || time(s.startedAt) >= time(prev.startedAt)) byStep.set(s.step, s);
  }
  return [...byStep.values()];
}

function toStep(s: W.StepLog): PipelineStep {
  return {
    step: s.step,
    status: s.status === "ok" ? "done" : s.status,
    ms: opt(s.ms),
    inputTokens: opt(s.inputTokens),
    outputTokens: opt(s.outputTokens),
    summary: (s.status === "failed" ? s.error?.message : undefined) ?? (s.summary || undefined),
  };
}

/** ค่า AI นับทุกการเรียก รวมครั้งที่ล้มแล้วลองใหม่ */
function usageOf(steps: W.StepLog[]) {
  let input = 0;
  let output = 0;
  for (const s of steps) {
    input += s.inputTokens ?? 0;
    output += s.outputTokens ?? 0;
  }
  return { inputTokens: input, outputTokens: output, thb: costThb(input, output) };
}

function toDetail(d: W.TicketDetail, all: W.TicketSummary[]): TicketDetail {
  const steps = arr(d.steps);
  const latest = latestSteps(steps);
  const links = arr(d.links);
  const complaints = arr(d.complaints);
  const reasons = mergeReasons(complaints, arr(d.mergeReasons));

  // ใบงานอื่นที่หน้านี้อ้างถึง เอาหมวด ระดับ ที่อยู่ จากรายการใบงาน
  const want = new Set<string>();
  for (const l of links) [l.causeTicketId, ...arr(l.effectTicketIds)].forEach((x) => want.add(x));
  for (const i of arr(d.impact?.items)) if (i.existingTicketId) want.add(i.existingTicketId);
  want.delete(d.id);
  const byId = new Map(all.map((t) => [t.id, t]));
  const related: Record<string, TicketRef> = {};
  for (const rid of want) {
    const t = byId.get(rid);
    if (t) related[rid] = toRef(t);
  }

  const models = [...new Set(latest.map((s) => s.model).filter((m): m is string => !!m))];
  const ends = latest.map((s) => time(s.startedAt) + (s.ms ?? 0)).filter((t) => t > 0);
  const failedStep = latest.find((s) => s.status === "failed");

  return {
    ticket: {
      id: d.id,
      category: d.category,
      urgency: d.urgency,
      address: d.address ?? NO_ADDRESS,
      area: opt(d.area),
      status: ticketStatus(d.analysisStatus),
      complaints: complaints.map((c) => toComplaint(c, reasons.get(c.id))),
      analyzedAt: ends.length ? new Date(Math.max(...ends)).toISOString() : undefined,
      model: models.length ? models.join(", ") : undefined,
    },
    links: links.map(toLink),
    causeInsufficient: arr(d.rootCauseChecks).some((c) => c.outcome === "insufficient"),
    impact: toImpact(d.impact),
    fix: toFix(d.id, links),
    pipeline: latest.map(toStep),
    cost: usageOf(steps),
    related,
    error: (d.impact?.status === "failed" ? opt(d.impact.error?.message) : undefined) ?? failedStep?.error?.message,
  };
}

function toSkip(s: W.ImportSkipped): ImportSkip {
  return { index: s.index, id: opt(s.id), missing: arr(s.missing), message: s.message || undefined };
}

function runError(run: W.Run): ApiError {
  const e = [...arr(run.steps)].reverse().find((s) => s.status === "failed")?.error;
  return new ApiError(e && isApiErrorCode(e.code) ? e.code : "INTERNAL", e?.message);
}

/** fileName และ skipped ไม่อยู่ใน run หน้าเว็บเก็บไว้จากตอนเริ่มนำเข้า */
function toJob(run: W.Run, fileName = "", skipped: ImportSkip[] = []): ImportJob {
  const p = run.progress;
  return {
    id: run.runId,
    fileName,
    progress: { total: p?.total ?? 0, done: p?.done ?? 0, failed: p?.failed ?? 0, step: opt(p?.currentStep) },
    items: [],
    skipped,
    done: run.status !== "running",
    error: run.status === "failed" ? runError(run).message : undefined,
    startedAt: run.startedAt,
    finishedAt: opt(run.finishedAt),
  };
}

const getRun = (runId: string) => orNull(call<W.Run>(`/api/runs/${enc(runId)}`));

/** รอ run จบ (ใช้กับปุ่มวิเคราะห์ใบงานเดียวใหม่ ซึ่งรอผลก่อนโหลดหน้าใหม่) */
async function waitForRun(runId: string): Promise<void> {
  const deadline = Date.now() + RUN_WAIT_MS;
  while (Date.now() < deadline) {
    await sleep(RUN_POLL_MS);
    const run = await getRun(runId);
    // ไม่พบ run แล้ว (เช่น เซิร์ฟเวอร์รีสตาร์ต): ให้หน้าเว็บโหลดสถานะล่าสุดของใบงานเอง
    if (!run) return;
    if (run.status === "running") continue;
    if (run.status === "failed") throw runError(run);
    return;
  }
  // เกินเวลา: ไม่ถือว่าล้ม หน้าเว็บโหลดใหม่แล้วจะเห็นสถานะ "กำลังวิเคราะห์"
}

/** โทเคนของการวิเคราะห์ 30 เรื่องตั้งต้น ใช้คิดค่า AI ต่อเรื่องบนหน้าแรก ยังไม่เคยวิเคราะห์ = null */
async function seedUsage(): Promise<W.EvalResponse["usage"] | null> {
  try {
    return (await call<W.EvalResponse>("/api/eval")).usage ?? null;
  } catch {
    // ตัวเลขนี้ไม่ใช่ส่วนหลักของหน้า ถ้าอ่านไม่ได้แสดง "–" (call บันทึก error ไว้แล้ว)
    return null;
  }
}

export const httpApi: TonHetApi = {
  mode: "live",

  async getOverview() {
    const [r, usage] = await Promise.all([call<W.TicketListResponse>("/api/tickets"), seedUsage()]);
    const tickets = arr(r.tickets);
    const counts = r.counts;
    const perTokens = usage && usage.complaints > 0 ? Math.round((usage.inputTokens + usage.outputTokens) / usage.complaints) : null;
    return {
      stats: {
        complaints: counts.complaints,
        nonComplaints: counts.notComplaint,
        tickets: counts.tickets,
        critical: tickets.filter((t) => t.urgency === 1).length,
        // ทุกความเชื่อมโยงมีใบงานต้นเหตุ 1 ใบ
        links: tickets.reduce((n, t) => n + (t.rootCause?.asCause ?? 0), 0),
        pending: counts.pending + counts.failed,
        costPerComplaint: perTokens === null ? null : { tokens: perTokens, thb: usage?.costPerComplaint ?? null },
      },
      tickets: tickets.map(toSummary),
      analyzedAt: r.analyzedAt ?? null,
      model: joinModels(r.models),
    };
  },

  async getTicket(id) {
    const [d, list] = await Promise.all([
      orNull(call<W.TicketDetail>(`/api/tickets/${enc(id)}`)),
      call<W.TicketListResponse>("/api/tickets"),
    ]);
    return d ? toDetail(d, arr(list.tickets)) : null;
  },

  async listImportSources() {
    const r = await call<W.ImportFilesResponse>("/api/import-files");
    return arr(r.files).map((f) => ({ id: f.name, fileName: f.name, count: f.count ?? null }));
  },

  async startImport(req) {
    const body: W.ImportRequest = "sourceId" in req ? { file: req.sourceId } : { content: req.content };
    const fileName = "sourceId" in req ? req.sourceId : req.fileName;
    const r = await call<W.ImportResponse>("/api/import", { method: "POST", body });
    const skipped: ImportSkip[] = [
      ...arr(r.skipped).map(toSkip),
      ...arr(r.alreadyImported).map((cid) => ({
        index: -1,
        id: cid,
        missing: [],
        message: `เรื่อง ${cid} นำเข้าไว้แล้ว จึงไม่นำเข้าซ้ำ`,
      })),
    ];
    const now = new Date().toISOString();
    return {
      id: r.runId,
      fileName,
      progress: { total: r.accepted, done: 0, failed: 0 },
      items: [],
      skipped,
      done: r.runId === null,
      startedAt: now,
      finishedAt: r.runId === null ? now : undefined,
    };
  },

  async getImportJob(jobId) {
    const run = await getRun(jobId);
    return run ? toJob(run) : null;
  },

  async reviewLink(linkId, decision) {
    const body: W.ReviewRequest = { decision: decision === "confirmed" ? "confirm" : "reject" };
    return toLink(await call<W.RootCauseLink>(`/api/links/${enc(linkId)}/review`, { method: "POST", body }));
  },

  async reanalyzeTicket(id) {
    const { runId } = await call<W.RunStarted>(`/api/tickets/${enc(id)}/retry`, { method: "POST", body: {} });
    await waitForRun(runId);
  },

  async resetDemo() {
    await call<W.ResetResponse>("/api/reset", { method: "POST", body: {} });
  },

  async reanalyzeAll() {
    const body: W.ReanalyzeRequest = { confirm: true };
    const { runId } = await call<W.RunStarted>("/api/reanalyze", { method: "POST", body });
    const run = await getRun(runId);
    if (run) return toJob(run, SEED_LABEL);
    return {
      id: runId,
      fileName: SEED_LABEL,
      progress: { total: 0, done: 0, failed: 0 },
      items: [],
      skipped: [],
      done: false,
      startedAt: new Date().toISOString(),
    };
  },

  async getEval() {
    const r = await call<W.EvalResponse>("/api/eval");
    return {
      duplicateGroups: { matched: r.duplicates.matched, total: r.duplicates.total },
      tickets: { system: r.tickets.system, reference: r.tickets.expected },
      links: { matched: r.rootCause.matched, total: r.rootCause.total, extra: r.rootCause.extra },
      counted: r.usage.complaints,
      runAt: r.analyzedAt ?? null,
      model: joinModels(r.models),
    };
  },
};
