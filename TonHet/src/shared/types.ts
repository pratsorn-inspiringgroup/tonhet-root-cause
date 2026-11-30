// ชนิดข้อมูลกลางของ TonHet ใช้ร่วมกันทั้งฝั่ง server (src/app/api, src/server) และหน้าเว็บ
// สัญญาฉบับเต็มอยู่ที่ contracts/api.md ถ้าไฟล์นี้กับ api.md ไม่ตรงกัน ให้แก้ทั้งคู่พร้อมกัน
// ไฟล์นี้ห้ามมีชื่อฟิลด์ของเฉลย (กติกา FR6.3, FR10.1) และไม่ import อะไรจากที่อื่น

// ---------------------------------------------------------------------------
// ค่าคงที่และ enum
// ---------------------------------------------------------------------------

/** ช่องทางที่เรื่องเข้ามา (FR1.1) */
export type Channel = "traffy" | "line" | "phone" | "walk-in";

/** ชื่อช่องทางภาษาไทยที่ใช้บนจอ (FR5.2) */
export const CHANNEL_LABEL_TH: Record<Channel, string> = {
  traffy: "Traffy",
  line: "LINE",
  phone: "โทรศัพท์",
  "walk-in": "เดินมาแจ้ง",
};

/** หมวดของเรื่อง 11 หมวด (FR2.1) */
export type Category =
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

/** หมวดของปัญหาที่ลาม: 11 หมวด หรือ people เมื่อเป็นอันตรายต่อคนโดยตรง (FR2.5) */
export type ImpactCategory = Category | "people";

/** ระดับความเร่งด่วน ตัวเลขน้อย = เร่งด่วนกว่า: 1 วิกฤต, 2 เร่งด่วน, 3 ปกติ, 4 ไม่เร่งด่วน (FR2.1) */
export type Urgency = 1 | 2 | 3 | 4;

/** ความมั่นใจของความเชื่อมโยงต้นเหตุ (FR2.4) */
export type Confidence = "สูง" | "กลาง" | "ต่ำ";

/** โอกาสที่ปัญหาจะลาม (FR2.5) */
export type Likelihood = "สูง" | "กลาง" | "ต่ำ";

/** ช่วงเวลาที่ปัญหาจะลาม (FR2.5) */
export type Within = "24 ชม." | "3 วัน" | "1 สัปดาห์" | "1 เดือน";

/** สถานะของผลถ้าไม่แก้ (FR2.5) */
export type ImpactStatus = "ลามไปแล้ว" | "อาจลามต่อ";

/** 6 ขั้นของ AI pipeline (FR2, FR5.7) retrieve เป็นโค้ด ไม่ใช่ AI */
export type PipelineStep = "classify" | "retrieve" | "verify" | "rootCause" | "impact" | "generate";

/** ชื่อขั้นภาษาไทยบนแผงขั้นตอน AI เรียงตามลำดับ (FR5.7) */
export const STEP_LABEL_TH: Record<PipelineStep, string> = {
  classify: "จัดหมวด",
  retrieve: "ค้นเรื่องใกล้เคียง",
  verify: "ตรวจเรื่องซ้ำ",
  rootCause: "หาต้นเหตุ",
  impact: "ถ้ายังไม่แก้",
  generate: "เสนองานแก้",
};

// ---------------------------------------------------------------------------
// เรื่องร้องเรียน
// ---------------------------------------------------------------------------

/** 1 รายการในไฟล์นำเข้า มีเฉพาะฟิลด์ของ FR1.1 ฟิลด์อื่นถูกตัดทิ้งตอนนำเข้า (FR1.3) */
export interface ComplaintInput {
  id: string;
  channel: Channel;
  text: string;
  /** ISO 8601 พร้อม +07:00 */
  reportedAt: string;
  /** รหัสภาษา เช่น th, en, my ถ้าไม่มีให้ AI ตรวจเอง */
  lang?: string;
  address?: string;
  lat?: number;
  lng?: number;
  imageCaption?: string;
  /** แขวง */
  area?: string;
}

/** ฟิลด์บังคับของไฟล์นำเข้า (FR1.1, FR1.2) */
export type RequiredField = "id" | "channel" | "text" | "reportedAt";

/** ฟิลด์ที่ส่งให้ AI ได้ มีแค่ 6 ฟิลด์ (NFR3) พิกัดใช้เฉพาะขั้น retrieve ที่เป็นโค้ด */
export type ComplaintForAi = Pick<
  ComplaintInput,
  "text" | "imageCaption" | "address" | "area" | "channel" | "reportedAt"
>;

/** เรื่องที่ถูกข้ามตอนนำเข้า พร้อมเหตุผลภาษาคน (FR1.2) */
export interface SkippedComplaint {
  /** ลำดับใน array ของไฟล์ เริ่มที่ 0 */
  index: number;
  /** null เมื่อเรื่องนั้นไม่มี id ที่ใช้ได้ */
  id: string | null;
  /** ฟิลด์บังคับที่ขาดหรือผิดรูปแบบ */
  missingFields: RequiredField[];
  reason: string;
}

/** ผลของขั้นจัดหมวด (FR2.1) */
export interface Classification {
  isComplaint: boolean;
  category: Category;
  urgency: Urgency;
  /** เหตุผล 1 ประโยค */
  reason: string;
  /** สรุปเรื่องเป็นภาษาไทย 1 ประโยค */
  summaryTh: string;
  /** รหัสภาษาที่ AI ตรวจได้ เช่น th, en, my */
  detectedLang: string;
  /**
   * หมวดที่อาจเป็นต้นเหตุของเรื่องนี้ เมื่อเรื่องนี้เป็นอาการของปัญหาอื่น (เช่น รถติดที่ผู้แจ้งไม่รู้สาเหตุ)
   * ใช้แค่เลือกคู่ให้ขั้นหาต้นเหตุดู ไม่ใช่คำตอบ ผลวิเคราะห์เก่าไม่มีฟิลด์นี้
   */
  possibleCauses?: Category[];
}

/** pending = รอวิเคราะห์ (AI ยังไม่ตอบ กดวิเคราะห์ใหม่ได้), analyzed = จัดหมวดแล้ว (FR1.6) */
export type ComplaintStatus = "pending" | "analyzed";

/** รหัสความล้มเหลวของการเรียก AI (FR8.3) */
export type AiErrorCode = "AI_TIMEOUT" | "AI_BAD_OUTPUT" | "AI_UNAVAILABLE";

/** เรื่องที่นำเข้าแล้วและเก็บในที่เก็บผลฝั่ง server */
export interface Complaint extends ComplaintInput {
  status: ComplaintStatus;
  /** true = อยู่ในชุดตั้งต้นที่นำเข้าก่อนเดโม (FR6.2) */
  isBaseline: boolean;
  /** null เมื่อยังไม่วิเคราะห์ หรือ AI ไม่ตอบ */
  classification: Classification | null;
  /** null เมื่อยังไม่อยู่ในใบงาน หรือไม่ใช่เรื่องร้องเรียน */
  ticketId: string | null;
  /** ความล้มเหลวครั้งล่าสุด null เมื่อไม่มี */
  error: AiErrorCode | null;
}

// ---------------------------------------------------------------------------
// ใบงาน
// ---------------------------------------------------------------------------

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** ผลของขั้นตรวจเรื่องซ้ำต่อ 1 คู่ (FR2.3) */
export interface MergeDecision {
  pair: [string, string];
  sameProblem: boolean;
  reason: string;
}

/** หลักฐาน 1 ชิ้น: รหัสเรื่อง + ช่องทาง + เวลา (FR2.4) */
export interface EvidenceRef {
  complaintId: string;
  channel: Channel;
  reportedAt: string;
}

/** งานแก้ทั้งจุดในผลต้นเหตุ: งาน + ทีมที่รับ (FR2.4) */
export interface RootCauseFix {
  task: string;
  team: string;
}

/** ผลการยืนยันของเจ้าหน้าที่ (FR5.5) */
export type ReviewStatus = "pending" | "confirmed" | "rejected";

/** ป้ายบนจอของผลการยืนยัน (FR5.5) */
export const REVIEW_LABEL_TH: Record<ReviewStatus, string> = {
  pending: "รอเจ้าหน้าที่ยืนยัน",
  confirmed: "เจ้าหน้าที่ยืนยันแล้ว",
  rejected: "เจ้าหน้าที่ปฏิเสธ",
};

/** ความเชื่อมโยงต้นเหตุ 1 รายการ หลังโค้ดเช็กหลักฐานแล้ว (FR2.4, FR3.1, FR5.5) */
export interface RootCauseLink {
  id: string;
  causeTicketId: string;
  effectTicketIds: string[];
  /** ต้นเหตุ 1 ประโยค */
  cause: string;
  /** เหลือเฉพาะหลักฐานที่ผ่านการเช็ก มีอย่างน้อย 1 ชิ้น */
  evidence: EvidenceRef[];
  confidence: Confidence;
  fix: RootCauseFix;
  review: ReviewStatus;
  /** เวลาที่เจ้าหน้าที่กด null เมื่อยังไม่กด */
  reviewedAt: string | null;
}

/** AI ตอบว่าหลักฐานไม่พอ (FR2.4) */
export interface RootCauseInsufficient {
  kind: "insufficient";
  message: "หลักฐานไม่พอ";
}

/** ผลต้นเหตุของใบงาน: รายการความเชื่อมโยง (ว่างได้) หรือหลักฐานไม่พอ */
export type RootCauseStatus = { kind: "links"; linkIds: string[] } | RootCauseInsufficient;

interface ImpactItemBase {
  /** ปัญหาที่จะลามไป 1 ประโยค */
  effect: string;
  category: ImpactCategory;
  within: Within;
  likelihood: Likelihood;
  /** เหตุผล 1 ประโยค อ้างจากข้อความในใบงาน */
  reason: string;
  /** รหัสเรื่องในใบงานที่แสดงสัญญาณว่ากำลังลาม */
  evidence?: string[];
}

/** ผลถ้าไม่แก้ 1 ข้อ: "ลามไปแล้ว" ต้องมี existingTicketId (FR2.5, FR3.2) */
export type ImpactItem = ImpactItemBase &
  (
    | { status: "ลามไปแล้ว"; existingTicketId: string }
    | { status: "อาจลามต่อ"; existingTicketId?: never }
  );

/**
 * ผลถ้าไม่แก้ของ 1 ใบงาน: ไม่เกิน 3 ข้อ หรือ "ข้อมูลไม่พอ" (FR2.5)
 * suggestEscalation = มีข้อที่ category people, likelihood สูง และ within 24 ชม. (FR5.4)
 */
export type ImpactResult =
  | { kind: "items"; items: ImpactItem[]; suggestEscalation: boolean }
  | { kind: "insufficient"; message: "ข้อมูลไม่พอ"; suggestEscalation: false };

/** งานแก้ทั้งจุดที่ขั้นเสนองานแก้สร้าง (FR2.6, FR5.6) */
export interface FixProposal {
  task: string;
  team: string;
  reason: string;
  /** ลำดับความสำคัญจากผลถ้าไม่แก้ ใช้สเกลเดียวกับระดับ 1-4 */
  priority: Urgency;
  /** ความเชื่อมโยงต้นเหตุที่งานนี้อ้าง */
  linkIds: string[];
  /** true เมื่อ linkIds ไม่ว่างและเจ้าหน้าที่ยืนยันครบทุกรายการ (FR5.6) */
  readyToDispatch: boolean;
}

export interface Ticket {
  id: string;
  category: Category;
  urgency: Urgency;
  complaintIds: string[];
  /** จำนวนผู้แจ้งแยกตามช่องทาง มีครบทุกช่องทาง (FR5.2) */
  channelCounts: Record<Channel, number>;
  /** ตำแหน่งสำหรับแผนที่ null เมื่อไม่มีเรื่องที่มีพิกัด (FR1.4, FR5.8) */
  location: GeoPoint | null;
  mergeDecisions: MergeDecision[];
  /** null = ยังไม่ได้วิเคราะห์ หรือ AI ไม่ตอบ */
  rootCause: RootCauseStatus | null;
  impact: ImpactResult | null;
  fixProposal: FixProposal | null;
  /** ความล้มเหลวของขั้นล่าสุดของใบงานนี้ null เมื่อไม่มี (FR8.3) */
  error: AiErrorCode | null;
}

// ---------------------------------------------------------------------------
// บันทึกการใช้ AI และที่เก็บผล
// ---------------------------------------------------------------------------

/** บันทึกของ 1 ขั้น (FR5.7, FR7.1, FR3.4) */
export interface StepLog {
  step: PipelineStep;
  ticketId: string | null;
  complaintId: string | null;
  ms: number;
  /** null ในขั้นที่ไม่ได้เรียก AI (retrieve) */
  inputTokens: number | null;
  outputTokens: number | null;
  /** ผลสรุปของขั้นเป็นภาษาไทย */
  resultTh: string;
  error: AiErrorCode | null;
  /** เฉพาะขั้น rootCause: จำนวนหลักฐานที่ผ่านการเช็กและที่ถูกตัด */
  evidencePassed?: number;
  evidenceDropped?: number;
}

/** ค่า AI จาก token จริง (FR7.2) ราคาเป็น null เมื่อไม่ได้ตั้งใน env ห้ามเดาราคา */
export interface CostSummary {
  inputTokens: number;
  outputTokens: number;
  complaintCount: number;
  priceInputPerMTok: number | null;
  priceOutputPerMTok: number | null;
  /** null เมื่อไม่ได้ตั้งราคาอย่างใดอย่างหนึ่ง */
  costPerComplaint: number | null;
}

/** ที่เก็บผลวิเคราะห์ฝั่ง server เป็นไฟล์ JSON (FR8.1) */
export interface AnalysisStore {
  /** เวลาที่วิเคราะห์ล่าสุด null เมื่อยังไม่เคยวิเคราะห์ */
  analyzedAt: string | null;
  /** ชื่อโมเดลที่ใช้ */
  model: string | null;
  complaints: Complaint[];
  tickets: Ticket[];
  links: RootCauseLink[];
  steps: StepLog[];
}

export type AnalysisMeta = Pick<AnalysisStore, "analyzedAt" | "model">;

// ---------------------------------------------------------------------------
// Error
// ---------------------------------------------------------------------------

export type ApiErrorCode =
  | AiErrorCode
  | "BAD_REQUEST"
  | "IMPORT_FILE_NOT_FOUND"
  | "IMPORT_NOT_JSON"
  | "IMPORT_NOT_ARRAY"
  | "IMPORT_BUSY"
  | "NOT_FOUND"
  | "CONFIRM_REQUIRED"
  | "BASELINE_MISSING"
  | "DATA_FILE_MISSING"
  | "INTERNAL";

/** รูปแบบ error ของทุก endpoint ข้อความเป็นภาษาคน (FR8.3, NFR5) */
export interface ApiError {
  ok: false;
  code: ApiErrorCode;
  message: string;
}

export type ApiResult<T> = T | ApiError;

// ---------------------------------------------------------------------------
// Request และ response ของแต่ละ endpoint (ดู contracts/api.md)
// ---------------------------------------------------------------------------

/** GET /api/import/files */
export interface ImportFilesResponse {
  ok: true;
  /** ชื่อไฟล์ใน data/import/ */
  files: string[];
}

/** POST /api/import: เลือกไฟล์จาก data/import/ หรืออัปโหลดเนื้อไฟล์ */
export type ImportRequest =
  | { source: "file"; file: string }
  | { source: "upload"; fileName: string; content: string };

/** POST /api/import */
export interface ImportStartResponse {
  ok: true;
  jobId: string;
  /** จำนวนรายการใน array ของไฟล์ */
  total: number;
  /** จำนวนเรื่องที่รับเข้าและจะวิเคราะห์ */
  accepted: number;
  skipped: SkippedComplaint[];
}

export type JobState = "running" | "done";

/** GET /api/import/{jobId} */
export interface ImportProgressResponse {
  ok: true;
  jobId: string;
  state: JobState;
  /** จำนวนเรื่องที่ต้องวิเคราะห์ในงานนี้ */
  total: number;
  /** วิเคราะห์เสร็จแล้ว (รวมที่ AI ไม่ตอบ) */
  processed: number;
  /** AI ไม่ตอบ อยู่ในสถานะรอวิเคราะห์ */
  failed: number;
  startedAt: string;
  finishedAt: string | null;
}

/** GET /api/tickets */
export interface TicketsResponse {
  ok: true;
  tickets: Ticket[];
  /** เรื่องที่อยู่ในสถานะรอวิเคราะห์ */
  pending: Complaint[];
  meta: AnalysisMeta;
  cost: CostSummary;
}

/** GET /api/tickets/{id} */
export interface TicketDetailResponse {
  ok: true;
  ticket: Ticket;
  /** ทุกเรื่องที่รวมเข้ามาในใบงานนี้ */
  complaints: Complaint[];
  /** ความเชื่อมโยงต้นเหตุที่ใบงานนี้อยู่ ทั้งเป็นต้นเหตุและเป็นผล */
  links: RootCauseLink[];
  /** ใบงานอื่นที่โยงด้วยต้นเหตุ หรือที่ผลถ้าไม่แก้อ้าง */
  relatedTickets: Ticket[];
  steps: StepLog[];
  cost: CostSummary;
  meta: AnalysisMeta;
}

/** POST /api/tickets/{id}/reanalyze คืนรูปเดียวกับ GET /api/tickets/{id} */
export type TicketReanalyzeResponse = TicketDetailResponse;

export type ReviewDecision = "confirmed" | "rejected";

/** POST /api/links/{linkId}/review */
export interface LinkReviewRequest {
  decision: ReviewDecision;
}

export interface LinkReviewResponse {
  ok: true;
  link: RootCauseLink;
}

/** POST /api/demo/reset */
export interface DemoResetResponse {
  ok: true;
  meta: AnalysisMeta;
  ticketCount: number;
  complaintCount: number;
}

/** POST /api/demo/reanalyze-all ต้องส่ง confirm: true (FR4.3) */
export interface ReanalyzeAllRequest {
  confirm: true;
}

export interface ReanalyzeAllResponse {
  ok: true;
  jobId: string;
  total: number;
}

/** ผลวัดเทียบเฉลยของหน้า /eval มีแต่ตัวเลข (FR6.1) target คือจำนวนจากเฉลยที่ประกาศไว้แล้ว */
export interface EvalResult {
  duplicateGroups: { matched: number; target: 6 };
  tickets: { actual: number; target: 19 };
  rootCause: { matched: number; target: 2; extra: number };
  meta: AnalysisMeta;
}

/** GET /api/eval */
export type EvalResponse = { ok: true } & EvalResult;

/** POST /api/ai/health (มีอยู่แล้ว) */
export interface AiHealthResponse {
  ok: true;
  reply: string;
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  ms: number;
  attempts: number;
}

/** error ของ POST /api/ai/health มี model และ ms เพิ่ม */
export interface AiHealthError extends ApiError {
  model: string;
  ms: number;
}
