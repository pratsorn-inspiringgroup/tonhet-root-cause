// รูปแบบข้อมูลที่หน้าเว็บใช้ ตรงกับ intent.md (รูปแบบไฟล์นำเข้า / ผลต้นเหตุ / ผลถ้าไม่แก้)
// ทั้ง mock และ API จริงต้องคืนค่าตามไฟล์นี้ เมื่อมี shared/types.ts แล้วให้ย้ายไปไว้ที่นั่น

export type Channel = "traffy" | "line" | "phone" | "walk-in";

export type CategoryId =
  | "flood"
  | "drain"
  | "road"
  | "streetlight"
  | "garbage"
  | "tree"
  | "walkway"
  | "animal"
  | "nuisance"
  | "traffic"
  | "other";

/** 1 = วิกฤต, 2 = เร่งด่วน, 3 = ปกติ, 4 = ไม่เร่งด่วน (ตัวเลขน้อย = เร่งด่วนกว่า) */
export type Urgency = 1 | 2 | 3 | 4;

export type Level = "สูง" | "กลาง" | "ต่ำ";

/** เรื่องที่นำเข้า ตามตาราง "รูปแบบไฟล์นำเข้า" */
export interface ComplaintInput {
  id: string;
  channel: Channel;
  text: string;
  lang?: string;
  address?: string;
  area?: string;
  lat?: number;
  lng?: number;
  reportedAt: string;
  imageCaption?: string;
}

/** ผลขั้นจัดหมวด */
export interface Classification {
  isComplaint: boolean;
  category: CategoryId;
  urgency: Urgency;
  reason: string;
  summaryTh: string;
}

export interface Complaint extends ComplaintInput {
  classification: Classification | null;
  /** เหตุผลที่ AI รวมเรื่องนี้เข้าใบงาน (ขั้นตรวจเรื่องซ้ำ) ไม่มีถ้าเป็นเรื่องแรกของใบงาน */
  mergeReason?: string;
}

export type TicketStatus = "analyzed" | "pending" | "failed";

export interface Ticket {
  id: string;
  category: CategoryId;
  urgency: Urgency;
  address: string;
  area?: string;
  status: TicketStatus;
  complaints: Complaint[];
  analyzedAt?: string;
  model?: string;
}

export type ChannelCounts = Partial<Record<Channel, number>>;

/** แถวในรายการใบงานหน้าแรก */
export interface TicketSummary {
  id: string;
  category: CategoryId;
  urgency: Urgency;
  address: string;
  area?: string;
  status: TicketStatus;
  channels: ChannelCounts;
  reporters: number;
  lastReportedAt: string;
  /** ใบงานนี้อยู่ในความเชื่อมโยงต้นเหตุฝั่งไหน */
  causeRole: "cause" | "effect" | null;
  /** สรุปต้นเหตุ 1 บรรทัด ถ้ามี */
  causeLine?: string;
  /** มีผลถ้าไม่แก้ที่เป็นอันตรายต่อคน โอกาสสูง ภายใน 24 ชม. */
  suggestEscalate: boolean;
}

export type ReviewStatus = "pending" | "confirmed" | "rejected";

export interface Evidence {
  complaintId: string;
  channel: Channel;
  reportedAt: string;
}

/** ผลขั้นหาต้นเหตุ ต่อ 1 ความเชื่อมโยง */
export interface CauseLink {
  id: string;
  causeTicketId: string;
  effectTicketIds: string[];
  cause: string;
  evidence: Evidence[];
  confidence: Level;
  fix: { work: string; team: string };
  review: { status: ReviewStatus; at?: string };
  /** จำนวนหลักฐานที่ผ่าน / ถูกตัดตอนโค้ดเช็ก */
  evidenceCheck: { kept: number; dropped: number };
}

export type Within = "24 ชม." | "3 วัน" | "1 สัปดาห์" | "1 เดือน";

/** ผลขั้นถ้ายังไม่แก้ ต่อ 1 ข้อ */
export interface Impact {
  effect: string;
  category: CategoryId | "people";
  status: "ลามไปแล้ว" | "อาจลามต่อ";
  existingTicketId?: string;
  within: Within;
  likelihood: Level;
  reason: string;
  evidence: string[];
}

export type ImpactResult = { kind: "items"; items: Impact[] } | { kind: "insufficient" };

/** ผลขั้นเสนองานแก้ */
export interface FixProposal {
  work: string;
  team: string;
  reason: string;
  priority: "ด่วนที่สุด" | "ด่วน" | "ตามคิว";
  /** มาจากความเชื่อมโยงไหน ถ้าไม่มีคือเสนอจากใบงานเดียว */
  linkId?: string;
}

export type PipelineStepId = "classify" | "retrieve" | "verify" | "rootCause" | "impact" | "generate";

export interface PipelineStep {
  step: PipelineStepId;
  status: "done" | "running" | "waiting" | "failed" | "skipped";
  ms?: number;
  inputTokens?: number;
  outputTokens?: number;
  summary?: string;
}

export interface Cost {
  inputTokens: number;
  outputTokens: number;
  /** ค่าเงินบาท null ถ้าไม่ได้ตั้งราคาใน env (ห้ามเดาราคา) */
  thb: number | null;
}

export interface TicketRef {
  id: string;
  category: CategoryId;
  urgency: Urgency;
  address: string;
}

export interface TicketDetail {
  ticket: Ticket;
  links: CauseLink[];
  /** AI ตอบว่าหลักฐานไม่พอสำหรับต้นเหตุ */
  causeInsufficient: boolean;
  impact: ImpactResult | null;
  fix: FixProposal | null;
  pipeline: PipelineStep[];
  cost: Cost;
  /** ใบงานอื่นที่ถูกอ้างถึงในหน้านี้ */
  related: Record<string, TicketRef>;
  /** ข้อความผิดพลาดล่าสุดของการวิเคราะห์ (เช่น "AI ไม่ตอบ กดลองใหม่") */
  error?: string;
}

export interface OverviewStats {
  complaints: number;
  nonComplaints: number;
  tickets: number;
  critical: number;
  links: number;
  pending: number;
  costPerComplaint: { tokens: number; thb: number | null } | null;
}

export interface Overview {
  stats: OverviewStats;
  tickets: TicketSummary[];
  analyzedAt: string | null;
  model: string | null;
}

export interface ImportSource {
  id: string;
  fileName: string;
  count: number;
  note: string;
}

export type ImportRequest = { sourceId: string } | { fileName: string; complaints: unknown };

export interface ImportSkip {
  index: number;
  id?: string;
  missing: string[];
}

export type ImportItemStatus = "waiting" | "running" | "done" | "failed";

export interface ImportJob {
  id: string;
  fileName: string;
  items: { complaintId: string; status: ImportItemStatus; step?: PipelineStepId; error?: string }[];
  skipped: ImportSkip[];
  done: boolean;
  startedAt: string;
  finishedAt?: string;
}

export interface EvalResult {
  duplicateGroups: { matched: number; total: number };
  tickets: { system: number; reference: number };
  links: { matched: number; total: number; extra: number };
  counted: number;
  runAt: string | null;
  model: string | null;
}

export type ApiMode = "mock" | "live";

/** สัญญาที่หน้าเว็บเรียก ทั้ง mock และ API จริงทำตามนี้ */
export interface TonHetApi {
  readonly mode: ApiMode;
  getOverview(): Promise<Overview>;
  getTicket(id: string): Promise<TicketDetail | null>;
  listImportSources(): Promise<ImportSource[]>;
  startImport(req: ImportRequest): Promise<ImportJob>;
  getImportJob(jobId: string): Promise<ImportJob | null>;
  reviewLink(linkId: string, decision: "confirmed" | "rejected"): Promise<CauseLink>;
  reanalyzeTicket(ticketId: string): Promise<void>;
  resetDemo(): Promise<void>;
  reanalyzeAll(): Promise<ImportJob>;
  getEval(): Promise<EvalResult>;
}
