// รูปแบบข้อมูลของ API จริง คัดจาก docs/api-draft.md หัวข้อ 3 และ 4 (ฉบับร่าง)
// ใช้เฉพาะใน http.ts ซึ่งแปลงเป็นรูปแบบที่หน้าเว็บใช้ (types.ts)
// เมื่อเต๋าออก shared/types.ts แล้ว ให้ import จากที่นั่นแทนไฟล์นี้ แล้วแก้ http.ts ให้ตรง

// ===== ค่าที่อนุญาต =====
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
export type Urgency = 1 | 2 | 3 | 4;
export type Level = "สูง" | "กลาง" | "ต่ำ";
export type Within = "24 ชม." | "3 วัน" | "1 สัปดาห์" | "1 เดือน";
export type AnalysisStatus = "pending" | "running" | "done" | "failed";
export type ReviewStatus = "pending" | "confirmed" | "rejected";

export interface ApiError {
  code: string;
  message: string;
}

/** ล้มเหลว: HTTP 4xx/5xx */
export interface ErrorBody {
  error: ApiError;
}

// ===== เรื่องร้องเรียน =====
export interface ComplaintInput {
  id: string;
  channel: Channel;
  text: string;
  reportedAt: string;
  lang?: string;
  address?: string;
  area?: string;
  lat?: number;
  lng?: number;
  imageCaption?: string;
}

export interface Classification {
  isComplaint: boolean;
  category: CategoryId | null;
  urgency: Urgency | null;
  reason: string;
  summaryTh: string;
  lang: string;
  by: "ai" | "manual";
}

export interface Complaint extends ComplaintInput {
  importedAt: string;
  origin: "seed" | "live";
  status: AnalysisStatus;
  classification: Classification | null;
  ticketId: string | null;
  error: ApiError | null;
}

export type ComplaintBrief = Pick<Complaint, "id" | "channel" | "text" | "reportedAt" | "lang" | "status" | "error"> & {
  classification: Classification | null;
};

// ===== ใบงาน =====
export interface TicketSummary {
  id: string;
  category: CategoryId;
  urgency: Urgency;
  title: string;
  address: string | null;
  area: string | null;
  complaintCount: number;
  channelCounts: Partial<Record<Channel, number>>;
  firstReportedAt: string;
  lastReportedAt: string;
  hasNewComplaint: boolean;
  rootCause: { asCause: number; asEffect: number };
  escalateSuggested: boolean;
  analysisStatus: AnalysisStatus;
}

export interface TicketDetail extends TicketSummary {
  complaints: Complaint[];
  mergeReasons: MergeDecision[];
  links: RootCauseLink[];
  rootCauseChecks: RootCauseCheck[];
  impact: Impact;
  steps: StepLog[];
}

export interface MergeDecision {
  complaintIds: [string, string];
  same: boolean;
  reason: string;
}

// ===== ต้นเหตุ =====
export interface Evidence {
  complaintId: string;
  channel: Channel;
  reportedAt: string;
}

export interface Fix {
  task: string;
  team: string;
  reason: string;
  priority: Level;
}

export interface RootCauseLink {
  id: string;
  causeTicketId: string;
  effectTicketIds: string[];
  cause: string;
  evidence: Evidence[];
  evidenceCheck: { passed: number; dropped: number };
  confidence: Level;
  fix: Fix | null;
  fixStatus: AnalysisStatus;
  review: { status: ReviewStatus; at: string | null };
  reviewLabel: "รอเจ้าหน้าที่ยืนยัน" | "เจ้าหน้าที่ยืนยันแล้ว" | "เจ้าหน้าที่ปฏิเสธ";
  readyToDispatch: boolean;
}

export interface RootCauseCheck {
  causeTicketId: string;
  effectTicketIds: string[];
  outcome: "linked" | "insufficient" | "failed";
  reason: string | null;
  linkId: string | null;
}

// ===== ถ้ายังไม่แก้ =====
export interface ImpactItem {
  effect: string;
  category: CategoryId | "people";
  status: "ลามไปแล้ว" | "อาจลามต่อ";
  existingTicketId: string | null;
  within: Within;
  likelihood: Level;
  reason: string;
  evidence: string[];
  aiPredicted: boolean;
}

export interface Impact {
  status: AnalysisStatus;
  items: ImpactItem[];
  insufficientData: boolean;
  error: ApiError | null;
}

// ===== แผงขั้นตอน AI =====
export type StepId = "classify" | "retrieve" | "verify" | "rootCause" | "impact" | "generate";

export interface StepLog {
  step: StepId;
  label: string;
  kind: "ai" | "code";
  status: "ok" | "failed" | "skipped";
  startedAt: string;
  ms: number;
  summary: string;
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  checks?: { passed: number; dropped: number };
  error?: ApiError;
}

// ===== run =====
export interface Run {
  runId: string;
  kind: "import" | "reanalyze" | "retry";
  status: "running" | "done" | "failed";
  startedAt: string;
  finishedAt: string | null;
  progress: { total: number; done: number; failed: number; currentStep: StepId | null };
  steps: StepLog[];
  usage: { inputTokens: number; outputTokens: number; cost: number | null };
}

// ===== request / response ของแต่ละ endpoint (หัวข้อ 3) =====

/** 3.1 GET /api/import-files */
export interface ImportFilesResponse {
  files: { name: string; count: number | null }[];
}

/** 3.2 POST /api/import */
export type ImportRequest = { file: string } | { content: string };

export interface ImportSkipped {
  index: number;
  id?: string | null;
  missing: string[];
  message: string;
}

/** 3.2 POST /api/import → 202 */
export interface ImportResponse {
  runId: string | null;
  accepted: number;
  skipped: ImportSkipped[];
  alreadyImported: string[];
}

/** 3.7, 3.8, 3.10 → 202 */
export interface RunStarted {
  runId: string;
}

/** 3.4 GET /api/tickets */
export interface TicketListResponse {
  analyzedAt: string | null;
  models: string[];
  tickets: TicketSummary[];
  unassigned: ComplaintBrief[];
  counts: { complaints: number; tickets: number; notComplaint: number; pending: number; failed: number };
}

/** 3.6 POST /api/links/{linkId}/review */
export interface ReviewRequest {
  decision: "confirm" | "reject";
}

/** 3.9 POST /api/reset */
export interface ResetResponse {
  ok: true;
  analyzedAt: string;
  tickets: number;
}

/** 3.10 POST /api/reanalyze */
export interface ReanalyzeRequest {
  confirm: true;
}

/** 3.11 GET /api/eval */
export interface EvalResponse {
  analyzedAt: string | null;
  models: string[];
  duplicates: { matched: number; total: number };
  tickets: { system: number; expected: number };
  rootCause: { matched: number; total: number; extra: number };
  usage: { complaints: number; inputTokens: number; outputTokens: number; costPerComplaint: number | null };
}
