import "server-only";
import { CATEGORIES } from "../../reference";
import { shouldSuggestEscalate } from "../../rules";
import { ApiError } from "../errors";
import { parseImport } from "../import-format";
import { costThb } from "../price";
import type {
  GeoPoint,
  CategoryId,
  Classification,
  Complaint,
  ComplaintInput,
  ImportJob,
  PipelineStep,
  PipelineStepId,
  Ticket,
  TicketDetail,
  TicketRef,
  TicketSummary,
  TonHetApi,
} from "../types";
import { buildBase, DEFAULT_URGENCY, MOCK_MODEL, MOCK_PLANS, MOCK_SOURCES, type MockBase } from "./fixtures";

// โหมด USE_MOCK=true: เก็บสถานะในหน่วยความจำของเซิร์ฟเวอร์ รีสตาร์ต dev server แล้วกลับเป็นค่าตั้งต้น
// จำลองเวลาของแต่ละขั้นเพื่อให้เห็นแถบความคืบหน้าและ skeleton ไม่มีการเรียก AI

interface MockState extends MockBase {
  jobs: Map<string, ImportJob>;
  seq: number;
}

const g = globalThis as unknown as { __tonhetMock?: MockState };

function fresh(): MockState {
  return { ...buildBase(), jobs: new Map(), seq: 1 };
}

function state(): MockState {
  g.__tonhetMock ??= fresh();
  return g.__tonhetMock;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** หน่วงเล็กน้อยให้เห็นสถานะกำลังโหลดเหมือนเรียก API จริง */
const latency = () => sleep(150 + Math.random() * 200);

const STEP_MS: Record<PipelineStepId, number> = {
  classify: 700,
  retrieve: 200,
  verify: 700,
  rootCause: 900,
  impact: 0, // รันพร้อมขั้นหาต้นเหตุ
  generate: 600,
};
const CONCURRENCY = 4;

function tokensOf(steps: PipelineStep[]) {
  return steps.reduce(
    (acc, s) => ({ input: acc.input + (s.inputTokens ?? 0), output: acc.output + (s.outputTokens ?? 0) }),
    { input: 0, output: 0 },
  );
}

/** จุดกลางของเรื่องที่มีพิกัด */
function centerOf(t: Ticket): GeoPoint | undefined {
  const pts = t.complaints.filter((c) => typeof c.lat === "number" && typeof c.lng === "number");
  if (!pts.length) return undefined;
  return {
    lat: pts.reduce((n, c) => n + c.lat!, 0) / pts.length,
    lng: pts.reduce((n, c) => n + c.lng!, 0) / pts.length,
  };
}

function ref(t: Ticket): TicketRef {
  return { id: t.id, category: t.category, urgency: t.urgency, address: t.address, location: centerOf(t) };
}

function summarize(s: MockState, t: Ticket): TicketSummary {
  const channels: TicketSummary["channels"] = {};
  for (const c of t.complaints) channels[c.channel] = (channels[c.channel] ?? 0) + 1;
  const asCause = s.links.find((l) => l.causeTicketId === t.id);
  const asEffect = s.links.find((l) => l.effectTicketIds.includes(t.id));
  const suggestEscalate = shouldSuggestEscalate(t.urgency, s.impacts[t.id]);
  return {
    id: t.id,
    category: t.category,
    urgency: t.urgency,
    address: t.address,
    area: t.area,
    status: t.status,
    channels,
    reporters: t.complaints.length,
    lastReportedAt: t.complaints.map((c) => c.reportedAt).sort().at(-1) ?? new Date().toISOString(),
    causeRole: asCause ? "cause" : asEffect ? "effect" : null,
    causeLine: (asCause ?? asEffect)?.cause,
    suggestEscalate,
  };
}

/** โหมด mock จัดหมวดไฟล์ที่อัปโหลดเองด้วยคำค้นง่ายๆ (แทน AI) */
function keywordClassify(c: ComplaintInput): Classification {
  const text = `${c.text} ${c.imageCaption ?? ""}`.toLowerCase();
  const hit = (Object.keys(CATEGORIES) as CategoryId[]).find((id) =>
    CATEGORIES[id].keywords.some((k) => text.includes(k.toLowerCase())),
  );
  const category = hit ?? "other";
  return {
    isComplaint: true,
    category,
    urgency: DEFAULT_URGENCY[category],
    reason: "โหมดตัวอย่าง: จัดหมวดจากคำในข้อความ ไม่ได้ใช้ AI",
    summaryTh: c.text.slice(0, 80),
  };
}

function apply(s: MockState, input: ComplaintInput) {
  const plan = MOCK_PLANS[input.id];
  const classification = plan?.classification ?? keywordClassify(input);
  const complaint: Complaint = { ...input, classification, mergeReason: plan?.mergeReason, needsHumanCheck: plan?.needsHumanCheck };

  if (!classification.isComplaint) {
    s.nonComplaints.push(complaint);
    return;
  }
  const target = plan?.mergeInto ? s.tickets.find((t) => t.id === plan.mergeInto) : undefined;
  if (target) {
    target.complaints.push(complaint);
    target.urgency = Math.min(target.urgency, classification.urgency) as Ticket["urgency"];
    target.analyzedAt = new Date().toISOString();
    const verify = s.pipelines[target.id]?.find((p) => p.step === "verify");
    if (verify) {
      const channels = new Set(target.complaints.map((c) => c.channel)).size;
      verify.summary = `รวม ${target.complaints.length} เรื่องจาก ${channels} ช่องทาง`;
    }
    return;
  }

  const id = `T-${String(8 + s.seq++).padStart(2, "0")}`;
  s.tickets.push({
    id,
    category: classification.category,
    urgency: classification.urgency,
    address: input.address ?? "ไม่ระบุที่อยู่",
    area: input.area,
    status: "analyzed",
    complaints: [complaint],
    analyzedAt: new Date().toISOString(),
    model: MOCK_MODEL,
  });
  s.impacts[id] = { kind: "insufficient" };
  s.fixes[id] = null;
  s.pipelines[id] = [
    { step: "classify", status: "done", ms: 1600, inputTokens: 980, outputTokens: 160, summary: `${CATEGORIES[classification.category].name} · ระดับ ${classification.urgency}` },
    { step: "retrieve", status: "done", ms: 11, summary: "ไม่พบเรื่องใกล้เคียง" },
    { step: "verify", status: "skipped", summary: "ไม่มีเรื่องให้ตรวจซ้ำ" },
    { step: "rootCause", status: "done", ms: 2100, inputTokens: 1200, outputTokens: 140, summary: "ไม่มีใบงานต้นเหตุในระยะ 300 ม." },
    { step: "impact", status: "done", ms: 2300, inputTokens: 1100, outputTokens: 120, summary: "ข้อมูลไม่พอ" },
    { step: "generate", status: "skipped", summary: "ยังไม่มีงานที่เสนอ" },
  ];
}

/** เดินแต่ละเรื่องผ่านขั้นต่างๆ ทีละไม่เกิน 4 เรื่องพร้อมกัน */
function runJob(job: ImportJob, inputs: ComplaintInput[], onItemDone: (c: ComplaintInput) => void, onDone?: () => void) {
  const order: PipelineStepId[] = ["classify", "retrieve", "verify", "rootCause", "generate"];
  let next = 0;

  const worker = async () => {
    while (next < inputs.length) {
      const i = next++;
      const item = job.items[i];
      item.status = "running";
      for (const step of order) {
        item.step = step;
        await sleep(STEP_MS[step] * (0.7 + Math.random() * 0.6));
      }
      onItemDone(inputs[i]);
      item.status = "done";
      item.step = undefined;
    }
  };

  void Promise.all(Array.from({ length: Math.min(CONCURRENCY, inputs.length) }, worker)).then(() => {
    onDone?.();
    job.done = true;
    job.finishedAt = new Date().toISOString();
  });
}

function newJob(s: MockState, fileName: string, inputs: ComplaintInput[], skipped: ImportJob["skipped"]): ImportJob {
  const id = `job-${Date.now().toString(36)}-${s.jobs.size + 1}`;
  const job: ImportJob = {
    id,
    fileName,
    progress: { total: inputs.length, done: 0, failed: 0 },
    items: inputs.map((c) => ({ complaintId: c.id, status: "waiting" })),
    skipped,
    done: inputs.length === 0,
    startedAt: new Date().toISOString(),
    finishedAt: inputs.length === 0 ? new Date().toISOString() : undefined,
  };
  s.jobs.set(id, job);
  return job;
}

const clone = <T>(v: T): T => structuredClone(v);

/** สำเนาของงานพร้อมยอดรวมความคืบหน้าจากสถานะรายเรื่อง */
function snapshot(job: ImportJob): ImportJob {
  const j = clone(job);
  j.progress = {
    total: j.items.length,
    done: j.items.filter((i) => i.status === "done").length,
    failed: j.items.filter((i) => i.status === "failed").length,
    step: j.items.find((i) => i.status === "running")?.step,
  };
  return j;
}

export const mockApi: TonHetApi = {
  mode: "mock",

  async getOverview() {
    await latency();
    const s = state();
    const tickets = s.tickets
      .map((t) => summarize(s, t))
      .sort((a, b) => a.urgency - b.urgency || b.reporters - a.reporters || b.lastReportedAt.localeCompare(a.lastReportedAt));
    const complaints = s.tickets.reduce((n, t) => n + t.complaints.length, 0) + s.nonComplaints.length;
    const tok = tokensOf(Object.values(s.pipelines).flat());
    const perTokens = complaints ? Math.round((tok.input + tok.output) / complaints) : 0;
    const thb = costThb(tok.input, tok.output);
    return {
      stats: {
        complaints,
        nonComplaints: s.nonComplaints.length,
        tickets: s.tickets.length,
        critical: s.tickets.filter((t) => t.urgency === 1).length,
        links: s.links.length,
        pending: s.tickets.filter((t) => t.status !== "analyzed").length,
        costPerComplaint: complaints ? { tokens: perTokens, thb: thb === null ? null : thb / complaints } : null,
      },
      tickets,
      pendingComplaints: clone(s.pendingComplaints),
      analyzedAt: s.analyzedAt,
      model: MOCK_MODEL,
    };
  },

  async getTicket(id) {
    await latency();
    const s = state();
    const ticket = s.tickets.find((t) => t.id === id);
    if (!ticket) return null;
    const links = s.links.filter((l) => l.causeTicketId === id || l.effectTicketIds.includes(id));
    const related: Record<string, TicketRef> = {};
    const want = new Set<string>();
    for (const l of links) [l.causeTicketId, ...l.effectTicketIds].forEach((x) => want.add(x));
    const impact = s.impacts[id] ?? null;
    if (impact?.kind === "items") impact.items.forEach((i) => i.existingTicketId && want.add(i.existingTicketId));
    want.delete(id);
    for (const rid of want) {
      const t = s.tickets.find((x) => x.id === rid);
      if (t) related[rid] = ref(t);
    }
    const pipeline = s.pipelines[id] ?? [];
    const tok = tokensOf(pipeline);
    const detail: TicketDetail = {
      ticket,
      links,
      causeInsufficient: s.causeInsufficient[id] ?? false,
      impact,
      fix: s.fixes[id] ?? null,
      pipeline,
      cost: { inputTokens: tok.input, outputTokens: tok.output, thb: costThb(tok.input, tok.output) },
      related,
      error: s.errors[id],
    };
    return clone(detail);
  },

  async listImportSources() {
    await latency();
    return MOCK_SOURCES.map((x) => ({ id: x.id, fileName: x.fileName, count: x.rows().length, note: x.note }));
  },

  async startImport(req) {
    await latency();
    const s = state();
    let fileName: string;
    let rows: unknown;
    if ("sourceId" in req) {
      const src = MOCK_SOURCES.find((x) => x.id === req.sourceId);
      if (!src) throw new ApiError("NOT_FOUND", "ไม่พบไฟล์นำเข้านี้");
      fileName = src.fileName;
      rows = src.rows();
    } else {
      fileName = req.fileName;
      try {
        rows = JSON.parse(req.content);
      } catch {
        throw new ApiError("BAD_FILE", `อ่านไฟล์ ${fileName} ไม่ได้ ไฟล์ต้องเป็น JSON ที่ถูกต้อง ตรวจวงเล็บและเครื่องหมายจุลภาค`);
      }
    }
    const parsed = parseImport(rows);
    if (!parsed.ok) throw new ApiError("BAD_FILE", parsed.message);

    const known = new Set([...s.tickets.flatMap((t) => t.complaints.map((c) => c.id)), ...s.nonComplaints.map((c) => c.id)]);
    const fresh: ComplaintInput[] = [];
    const skipped = [...parsed.skipped];
    parsed.complaints.forEach((c) => {
      if (known.has(c.id)) skipped.push({ index: -1, id: c.id, missing: ["นำเข้าแล้ว (รหัสซ้ำ)"] });
      else fresh.push(c);
    });

    const job = newJob(s, fileName, fresh, skipped);
    runJob(job, fresh, (c) => apply(state(), c));
    return snapshot(job);
  },

  async getImportJob(jobId) {
    const job = state().jobs.get(jobId);
    return job ? snapshot(job) : null;
  },

  async reviewLink(linkId, decision) {
    await latency();
    const link = state().links.find((l) => l.id === linkId);
    if (!link) throw new ApiError("NOT_FOUND");
    link.review = { status: decision, at: new Date().toISOString() };
    return clone(link);
  },

  async reanalyzeTicket(id) {
    const s = state();
    const t = s.tickets.find((x) => x.id === id);
    if (!t) throw new ApiError("NOT_FOUND");
    await sleep(2200);
    t.status = "analyzed";
    t.analyzedAt = new Date().toISOString();
    s.errors[id] = undefined;
    if (!s.impacts[id]) {
      s.impacts[id] = {
        kind: "items",
        items: [
          {
            effect: "คนเดินในซอยมืดถูกรถชนหรือถูกวิ่งราว",
            category: "people",
            status: "อาจลามต่อ",
            within: "1 สัปดาห์",
            likelihood: "กลาง",
            reason: `${t.complaints[0].id} แจ้งว่าไฟดับหลายต้นและมืดมาก`,
            evidence: [t.complaints[0].id],
          },
        ],
      };
    }
    s.fixes[id] ??= {
      work: "ตรวจสายไฟและระบบจ่ายไฟทั้งแนวซอย แทนการเปลี่ยนหลอดทีละดวง",
      team: CATEGORIES[t.category].team,
      reason: "ไฟดับหลายต้นติดกัน น่าจะเป็นที่ระบบจ่ายไฟ",
      priority: "ด่วน",
    };
    s.pipelines[id] = (s.pipelines[id] ?? []).map((p) =>
      p.status === "done"
        ? p
        : {
            ...p,
            status: "done",
            ms: 2400,
            inputTokens: 1150,
            outputTokens: 170,
            summary: p.step === "impact" ? "อาจลามต่อ 1" : "เสนองานแก้ทั้งจุด 1 งาน",
          },
    );
  },

  async resetDemo() {
    await latency();
    g.__tonhetMock = fresh();
  },

  async reanalyzeAll() {
    await latency();
    const base = buildBase();
    const inputs: ComplaintInput[] = [...base.tickets.flatMap((t) => t.complaints), ...base.nonComplaints];
    const s = fresh();
    s.tickets = [];
    s.nonComplaints = [];
    g.__tonhetMock = s;
    const job = newJob(s, "เรื่องตั้งต้นทั้งหมด", inputs, []);
    // โหมด mock: เล่นแถบความคืบหน้า แล้วคืนผลตัวอย่างชุดเดิม
    runJob(job, inputs, () => {}, () => {
      const next = fresh();
      next.jobs = s.jobs;
      g.__tonhetMock = next;
    });
    return snapshot(job);
  },

  async getEval() {
    await latency();
    return {
      duplicateGroups: { matched: 5, total: 6 },
      tickets: { system: 20, reference: 19 },
      links: { matched: 1, total: 2, extra: 1 },
      counted: 30,
      runAt: state().analyzedAt,
      model: MOCK_MODEL,
    };
  },
};
