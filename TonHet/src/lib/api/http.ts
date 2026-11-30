import "server-only";
import type * as S from "../../shared/types";
import { shouldSuggestEscalate } from "../rules";
import { ApiError, isApiErrorCode } from "./errors";
import type {
  CauseLink,
  Complaint,
  Cost,
  FixProposal,
  ImpactResult,
  ImportJob,
  PendingComplaint,
  PipelineStep,
  PipelineStepId,
  TicketDetail,
  TicketRef,
  TicketStatus,
  TicketSummary,
  TonHetApi,
} from "./types";

// ตัวเรียก API จริง (USE_MOCK=false) ตามสัญญา contracts/api.md และชนิดข้อมูล src/shared/types.ts
// (docs/api-draft.md เลิกใช้แล้ว) แปลงรูปแบบของ API เป็นรูปแบบที่หน้าเว็บใช้ (types.ts) ที่ไฟล์นี้ที่เดียว
// ห้ามเติมผลเอง: ค่าที่ API ไม่ได้ส่งมาให้ว่างไว้ หน้าเว็บแสดงตามสถานะ
// API_BASE_URL ไม่ตั้ง = เรียกเซิร์ฟเวอร์ Next.js ตัวเดียวกันที่ localhost

const TIMEOUT_MS = 60_000;
const REANALYZE_TIMEOUT_MS = 120_000; // วิเคราะห์ใบงานใหม่รอผล AI 3 ขั้น ขั้นละไม่เกิน 10 วินาที ถามซ้ำได้ 1 ครั้ง
const NO_ADDRESS = "ไม่ระบุที่อยู่";
const SEED_LABEL = "เรื่องตั้งต้นทั้งหมด";
const MISSING_ROUTE = "ระบบหลังบ้านยังไม่มีบริการนี้ ตรวจว่าเซิร์ฟเวอร์เป็นเวอร์ชันล่าสุด แล้วกดลองใหม่";
const STEP_ORDER: PipelineStepId[] = ["classify", "retrieve", "verify", "rootCause", "impact", "generate"];
/** ลำดับความสำคัญของงานแก้ 1-4 (สเกลเดียวกับระดับ) เป็นคำบนจอ */
const PRIORITY: Record<S.Urgency, FixProposal["priority"]> = { 1: "ด่วนที่สุด", 2: "ด่วน", 3: "ตามคิว", 4: "ตามคิว" };

function baseUrl(): string {
  const raw = process.env.API_BASE_URL?.trim();
  if (raw) return raw.replace(/\/+$/, "");
  return `http://localhost:${process.env.PORT || 3000}`;
}

/** อ่าน { ok: false, code, message } ตามสัญญา */
function readError(body: unknown): { code?: string; message?: string } {
  if (!body || typeof body !== "object") return {};
  const e = body as { code?: unknown; message?: unknown };
  return {
    code: typeof e.code === "string" ? e.code : undefined,
    message: typeof e.message === "string" && e.message.trim() ? e.message : undefined,
  };
}

async function call<T>(path: string, init?: { method?: "GET" | "POST"; body?: unknown; timeoutMs?: number }): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${baseUrl()}${path}`, {
      method: init?.method ?? "GET",
      headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
      signal: AbortSignal.timeout(init?.timeoutMs ?? TIMEOUT_MS),
    });
  } catch (e) {
    console.error("[api]", path, e);
    throw new ApiError("BACKEND_DOWN");
  }

  let body: unknown = null;
  try {
    body = await res.json();
  } catch {
    // ไม่ใช่ JSON (เช่น route ยังไม่มี) ใช้ status ตัดสินด้านล่าง
  }

  if (!res.ok) {
    const { code, message } = readError(body);
    console.error("[api]", path, res.status, code ?? "", message ?? "");
    // ทุก endpoint ตอบ error เป็น ApiError ถ้า 404 ไม่มี code แปลว่าไม่มี route นี้ (เซิร์ฟเวอร์เก่า) ห้ามถือว่า "ไม่พบใบงาน"
    if (!code && res.status === 404) throw new ApiError("INTERNAL", MISSING_ROUTE);
    const known = code && isApiErrorCode(code) ? code : res.status === 404 ? "NOT_FOUND" : "INTERNAL";
    // แสดง message ของ API ตรงๆ ไม่มีข้อความจึงใช้ข้อความสำรองของรหัสนั้น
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
const arr = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : []);
const opt = <T>(v: T | null | undefined): T | undefined => v ?? undefined;
const time = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isNaN(t) ? 0 : t;
};
const byReported = (list: S.Complaint[]) => [...list].sort((a, b) => time(a.reportedAt) - time(b.reportedAt));

const getDetail = (id: string) => orNull(call<S.TicketDetailResponse>(`/api/tickets/${enc(id)}`));

// ===== แปลงรูปแบบ API → หน้าเว็บ =====

/** ข้อความภาษาคนของรหัส error ของ AI (ทั้ง 3 รหัสใช้ "AI ไม่ตอบ กดลองใหม่") */
function aiMessage(code: S.AiErrorCode | null | undefined): string | undefined {
  return code ? new ApiError(code).message : undefined;
}

/** error = AI ไม่ตอบ, rootCause หรือ impact เป็น null = ยังไม่วิเคราะห์ (api.md หัวข้อ 4, 5) */
function ticketStatus(t: S.Ticket): TicketStatus {
  if (t.error) return "failed";
  if (t.rootCause === null || t.impact === null) return "pending";
  return "analyzed";
}

/** ใบงานไม่มีที่อยู่ของตัวเอง ใช้ที่อยู่และแขวงของเรื่องแรกที่ระบุไว้ */
function place(complaints: S.Complaint[]): { address: string; area?: string } {
  const sorted = byReported(complaints);
  return { address: sorted.find((c) => c.address)?.address ?? NO_ADDRESS, area: sorted.find((c) => c.area)?.area };
}

function channelsOf(counts: S.Ticket["channelCounts"] | undefined): TicketSummary["channels"] {
  const out: TicketSummary["channels"] = {};
  for (const [k, v] of Object.entries(counts ?? {})) if (v > 0) out[k as S.Channel] = v;
  return out;
}

function toImpact(i: S.ImpactResult | null | undefined): ImpactResult | null {
  if (!i) return null;
  if (i.kind === "insufficient") return { kind: "insufficient" };
  return {
    kind: "items",
    items: arr(i.items).map((x) => ({
      effect: x.effect,
      category: x.category,
      status: x.status,
      existingTicketId: x.status === "ลามไปแล้ว" ? x.existingTicketId : undefined,
      within: x.within,
      likelihood: x.likelihood,
      reason: x.reason,
      evidence: arr(x.evidence),
    })),
  };
}

/** เหตุผลที่รวมแต่ละเรื่องเข้าใบงาน: คู่ที่ AI ตอบว่าซ้ำกับเรื่องที่แจ้งก่อนหน้า เรื่องแรกของใบงานไม่มีเหตุผล */
function mergeReasons(complaints: S.Complaint[], decisions: S.MergeDecision[]): Map<string, string> {
  const out = new Map<string, string>();
  const earlier = new Set<string>();
  for (const c of byReported(complaints)) {
    const d = decisions.find((m) => m.sameProblem && m.pair.includes(c.id) && m.pair.some((x) => x !== c.id && earlier.has(x)));
    if (d) out.set(c.id, d.reason);
    earlier.add(c.id);
  }
  return out;
}

function toComplaint(c: S.Complaint, mergeReason: string | undefined): Complaint {
  const k = c.classification;
  return {
    id: c.id,
    channel: c.channel,
    text: c.text,
    reportedAt: c.reportedAt,
    // ไฟล์ไม่ระบุภาษา ใช้ภาษาที่ AI ตรวจได้ (api.md หัวข้อ 3)
    lang: opt(c.lang) ?? opt(k?.detectedLang),
    address: opt(c.address),
    area: opt(c.area),
    lat: opt(c.lat),
    lng: opt(c.lng),
    imageCaption: opt(c.imageCaption),
    classification: k ? { isComplaint: k.isComplaint, category: k.category, urgency: k.urgency, reason: k.reason, summaryTh: k.summaryTh } : null,
    mergeReason,
    // ยังไม่อยู่ใน src/shared/types.ts: อ่านเมื่อ server ส่งมาเท่านั้น ไม่เดาเอง
    needsHumanCheck: (c as S.Complaint & { needsHumanCheck?: unknown }).needsHumanCheck === true || undefined,
  };
}

/** จำนวนหลักฐานที่ผ่าน/ถูกตัด อยู่ใน StepLog ของขั้น rootCause ของใบงานต้นเหตุ (api.md หัวข้อ 4) */
function evidenceCheck(l: S.RootCauseLink, steps: S.StepLog[]): CauseLink["evidenceCheck"] {
  const logs = steps.filter((s) => s.step === "rootCause" && s.ticketId === l.causeTicketId && !s.error && s.evidencePassed !== undefined);
  const hit = [...logs].reverse().find((s) => s.evidencePassed === l.evidence.length) ?? logs.at(-1);
  // หลักฐานในความเชื่อมโยงผ่านการเช็กแล้วทุกตัว ถ้าไม่มีบันทึกของขั้นนี้ (เช่น ผลของปุ่มยืนยัน) จำนวนที่ถูกตัดไม่ทราบ ใช้ 0
  return { kept: hit?.evidencePassed ?? arr(l.evidence).length, dropped: hit?.evidenceDropped ?? 0 };
}

function toLink(l: S.RootCauseLink, steps: S.StepLog[]): CauseLink {
  return {
    id: l.id,
    causeTicketId: l.causeTicketId,
    effectTicketIds: arr(l.effectTicketIds),
    cause: l.cause,
    evidence: arr(l.evidence),
    confidence: l.confidence,
    fix: l.fix ? { work: l.fix.task, team: l.fix.team } : null,
    review: { status: l.review, at: opt(l.reviewedAt) },
    evidenceCheck: evidenceCheck(l, steps),
  };
}

/** ใบงานที่เป็นผลไม่มีงานแก้ของตัวเอง ใช้งานแก้ของใบงานต้นเหตุที่อ้างความเชื่อมโยงเดียวกัน */
function toFix(d: S.TicketDetailResponse): FixProposal | null {
  const mine = new Set(arr(d.links).map((l) => l.id));
  const fp =
    d.ticket.fixProposal ??
    arr(d.relatedTickets)
      .map((t) => t.fixProposal)
      .find((f) => f && arr(f.linkIds).some((id) => mine.has(id))) ??
    null;
  if (!fp) return null;
  return {
    work: fp.task,
    team: fp.team,
    reason: fp.reason,
    priority: PRIORITY[fp.priority] ?? "ตามคิว",
    linkId: arr(fp.linkIds).find((id) => mine.has(id)),
    readyToDispatch: fp.readyToDispatch,
  };
}

function toStep(s: S.StepLog): PipelineStep {
  return {
    step: s.step,
    status: s.error ? "failed" : "done",
    ms: opt(s.ms),
    inputTokens: opt(s.inputTokens),
    outputTokens: opt(s.outputTokens),
    summary: s.resultTh || undefined,
  };
}

/** ขั้นเดียวกันมีได้หลายรายการ (จัดหมวดทีละเรื่อง, ลองใหม่) แผงแสดงรายการล่าสุด ขั้นที่ไม่มีบันทึกในใบงานที่วิเคราะห์ครบ = ข้าม */
function toPipeline(steps: S.StepLog[], status: TicketStatus): PipelineStep[] {
  const latest = new Map<PipelineStepId, S.StepLog>();
  for (const s of steps) latest.set(s.step, s); // server เรียงตามขั้น แล้วตามลำดับที่บันทึก
  return STEP_ORDER.flatMap((id): PipelineStep[] => {
    const s = latest.get(id);
    if (s) return [toStep(s)];
    return status === "analyzed" ? [{ step: id, status: "skipped" }] : [];
  });
}

/** ค่า AI ของใบงานนี้จาก token จริง ราคาไม่ได้ตั้ง = null (ห้ามเดาราคา) */
function toCost(c: S.CostSummary | undefined): Cost {
  const input = c?.inputTokens ?? 0;
  const output = c?.outputTokens ?? 0;
  const pin = c?.priceInputPerMTok ?? null;
  const pout = c?.priceOutputPerMTok ?? null;
  return { inputTokens: input, outputTokens: output, thb: pin === null || pout === null ? null : (input * pin + output * pout) / 1_000_000 };
}

function toRef(t: S.Ticket, detail: S.TicketDetailResponse | null | undefined): TicketRef {
  return {
    id: t.id,
    category: t.category,
    urgency: t.urgency,
    address: detail ? place(arr(detail.complaints)).address : NO_ADDRESS,
    location: opt(t.location),
  };
}

function toDetail(d: S.TicketDetailResponse, relatedDetails: Map<string, S.TicketDetailResponse | null>): TicketDetail {
  const t = d.ticket;
  const complaints = arr(d.complaints);
  const steps = arr(d.steps);
  const status = ticketStatus(t);
  const reasons = mergeReasons(complaints, arr(t.mergeDecisions));
  return {
    ticket: {
      id: t.id,
      category: t.category,
      urgency: t.urgency,
      ...place(complaints),
      status,
      complaints: complaints.map((c) => toComplaint(c, reasons.get(c.id))),
      analyzedAt: opt(d.meta?.analyzedAt),
      model: opt(d.meta?.model),
      location: opt(t.location),
    },
    links: arr(d.links).map((l) => toLink(l, steps)),
    causeInsufficient: t.rootCause?.kind === "insufficient",
    impact: toImpact(t.impact),
    fix: toFix(d),
    pipeline: toPipeline(steps, status),
    cost: toCost(d.cost),
    related: Object.fromEntries(arr(d.relatedTickets).map((r) => [r.id, toRef(r, relatedDetails.get(r.id))])),
    error: aiMessage(t.error),
  };
}

function toSummary(t: S.Ticket, d: S.TicketDetailResponse): TicketSummary {
  const complaints = arr(d.complaints);
  const links = arr(d.links);
  const asCause = links.find((l) => l.causeTicketId === t.id);
  const asEffect = links.find((l) => l.effectTicketIds.includes(t.id));
  return {
    id: t.id,
    category: t.category,
    urgency: t.urgency,
    ...place(complaints),
    status: ticketStatus(t),
    channels: channelsOf(t.channelCounts),
    reporters: arr(t.complaintIds).length,
    lastReportedAt: byReported(complaints).at(-1)?.reportedAt ?? "",
    causeRole: asCause ? "cause" : asEffect ? "effect" : null,
    causeLine: (asCause ?? asEffect)?.cause,
    // กติกาเดียวกับหน้าใบงาน: ใบงานระดับ 1 ไม่ขึ้นป้าย
    suggestEscalate: shouldSuggestEscalate(t.urgency, toImpact(t.impact)),
  };
}

function toPending(c: S.Complaint): PendingComplaint {
  return {
    id: c.id,
    channel: c.channel,
    text: c.text,
    lang: opt(c.lang) ?? opt(c.classification?.detectedLang),
    reportedAt: c.reportedAt,
    status: c.error ? "failed" : "pending",
    error: aiMessage(c.error),
  };
}

function toJob(p: S.ImportProgressResponse, fileName = ""): ImportJob {
  return {
    id: p.jobId,
    fileName,
    // processed รวมเรื่องที่ AI ไม่ตอบ (failed) ด้วย
    progress: { total: p.total, done: Math.max(0, p.processed - p.failed), failed: p.failed },
    items: [],
    skipped: [],
    done: p.state === "done",
    startedAt: p.startedAt,
    finishedAt: opt(p.finishedAt),
  };
}

export const httpApi: TonHetApi = {
  mode: "live",

  async getOverview() {
    const r = await call<S.TicketsResponse>("/api/tickets");
    const tickets = arr(r.tickets);
    // รายการใบงานไม่มีข้อความเรื่องและความเชื่อมโยง จึงอ่านข้อมูลของแต่ละใบเพื่อเอาที่อยู่ เวลาที่แจ้งล่าสุด และบทบาทต้นเหตุ
    const details = await Promise.all(tickets.map((t) => getDetail(t.id)));
    // ใบงานที่หายไประหว่างอ่าน (ถูกรวมกับใบอื่นระหว่างวิเคราะห์) ไม่แสดง
    const summaries = tickets.flatMap((t, i) => (details[i] ? [toSummary(t, details[i])] : []));

    const pending = arr(r.pending);
    const inTickets = tickets.reduce((n, t) => n + arr(t.complaintIds).length, 0);
    const total = r.cost?.complaintCount ?? inTickets + pending.length;
    const linkIds = new Set(tickets.flatMap((t) => (t.rootCause?.kind === "links" ? arr(t.rootCause.linkIds) : [])));
    const tokens = (r.cost?.inputTokens ?? 0) + (r.cost?.outputTokens ?? 0);
    return {
      stats: {
        complaints: total,
        // เรื่องที่จัดหมวดแล้วแต่ไม่ได้อยู่ในใบงาน = AI ตัดสินว่าไม่ใช่เรื่องร้องเรียน
        nonComplaints: Math.max(0, total - inTickets - pending.length),
        tickets: tickets.length,
        critical: tickets.filter((t) => t.urgency === 1).length,
        links: linkIds.size,
        pending: pending.length,
        costPerComplaint: r.cost && total > 0 ? { tokens: Math.round(tokens / total), thb: r.cost.costPerComplaint } : null,
      },
      tickets: summaries,
      pendingComplaints: pending.map(toPending),
      analyzedAt: r.meta?.analyzedAt ?? null,
      model: r.meta?.model ?? null,
    };
  },

  async getTicket(id) {
    const d = await getDetail(id);
    if (!d) return null;
    // ใบงานที่โยงกันไม่มีที่อยู่ในตัว อ่านข้อมูลของใบนั้นเพิ่ม
    const related = await Promise.all(arr(d.relatedTickets).map(async (r) => [r.id, await getDetail(r.id)] as const));
    return toDetail(d, new Map(related));
  },

  async listImportSources() {
    const r = await call<S.ImportFilesResponse>("/api/import/files");
    return arr(r.files).map((name) => ({ id: name, fileName: name }));
  },

  async startImport(req) {
    const body: S.ImportRequest =
      "sourceId" in req ? { source: "file", file: req.sourceId } : { source: "upload", fileName: req.fileName, content: req.content };
    const fileName = "sourceId" in req ? req.sourceId : req.fileName;
    const r = await call<S.ImportStartResponse>("/api/import", { method: "POST", body });
    const now = new Date().toISOString();
    const nothing = r.accepted === 0;
    return {
      id: r.jobId,
      fileName,
      progress: { total: r.accepted, done: 0, failed: 0 },
      items: [],
      skipped: arr(r.skipped).map((s) => ({ index: s.index, id: opt(s.id), missing: arr(s.missingFields), message: s.reason || undefined })),
      done: nothing,
      startedAt: now,
      finishedAt: nothing ? now : undefined,
    };
  },

  async getImportJob(jobId) {
    const p = await orNull(call<S.ImportProgressResponse>(`/api/import/${enc(jobId)}`));
    return p ? toJob(p) : null;
  },

  async reviewLink(linkId, decision) {
    const body: S.LinkReviewRequest = { decision };
    const r = await call<S.LinkReviewResponse>(`/api/links/${enc(linkId)}/review`, { method: "POST", body });
    return toLink(r.link, []);
  },

  async reanalyzeTicket(id) {
    // server รอผล AI แล้วตอบทีเดียว (ไม่สร้าง job) AI ไม่ตอบ = 503 พร้อมข้อความ
    await call<S.TicketReanalyzeResponse>(`/api/tickets/${enc(id)}/reanalyze`, { method: "POST", timeoutMs: REANALYZE_TIMEOUT_MS });
  },

  async resetDemo() {
    await call<S.DemoResetResponse>("/api/demo/reset", { method: "POST" });
  },

  async reanalyzeAll() {
    const body: S.ReanalyzeAllRequest = { confirm: true };
    const r = await call<S.ReanalyzeAllResponse>("/api/demo/reanalyze-all", { method: "POST", body });
    return {
      id: r.jobId,
      fileName: SEED_LABEL,
      progress: { total: r.total, done: 0, failed: 0 },
      items: [],
      skipped: [],
      done: false,
      startedAt: new Date().toISOString(),
    };
  },

  async getEval() {
    const r = await call<S.EvalResponse>("/api/eval");
    return {
      duplicateGroups: { matched: r.duplicateGroups.matched, total: r.duplicateGroups.target },
      tickets: { system: r.tickets.actual, reference: r.tickets.target },
      links: { matched: r.rootCause.matched, total: r.rootCause.target, extra: r.rootCause.extra },
      // API ไม่ได้ส่งจำนวนเรื่องที่นับ
      counted: null,
      runAt: r.meta?.analyzedAt ?? null,
      model: r.meta?.model ?? null,
    };
  },
};
