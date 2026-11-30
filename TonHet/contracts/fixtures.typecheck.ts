// ตรวจว่า fixture ทุกไฟล์ตรงกับชนิดใน src/shared/types.ts
// รันด้วย: node TonHet/node_modules/typescript/bin/tsc --noEmit -p TonHet/contracts/tsconfig.json
//
// TypeScript อ่านค่าข้อความและตัวเลขใน JSON เป็น string และ number ทั่วไป (ไม่ใช่ literal)
// จึงต้องแปลงชนิดด้วย FromJson ก่อน satisfies การตรวจนี้จับได้ว่าฟิลด์ครบ ชื่อถูก และชนิดพื้นฐานถูก
// ส่วนค่าที่ต้องอยู่ในชุดค่าที่กำหนด (เช่น channel, status) ตรวจบางส่วนใน fixtures.test.mjs

import type {
  AiHealthResponse,
  ApiError,
  ApiErrorCode,
  ComplaintInput,
  DemoResetResponse,
  EvalResponse,
  ImportFilesResponse,
  ImportProgressResponse,
  ImportStartResponse,
  LinkReviewResponse,
  ReanalyzeAllResponse,
  TicketDetailResponse,
  TicketReanalyzeResponse,
  TicketsResponse,
} from "../src/shared/types";

import aiHealth from "./fixtures/ai-health.json";
import demoReanalyzeAll from "./fixtures/demo-reanalyze-all.json";
import demoReset from "./fixtures/demo-reset.json";
import errors from "./fixtures/errors.json";
import evalResult from "./fixtures/eval.json";
import importFiles from "./fixtures/import-files.json";
import importProgress from "./fixtures/import-progress.json";
import importStart from "./fixtures/import-start.json";
import linkReview from "./fixtures/link-review.json";
import sampleImport from "./fixtures/sample-import.json";
import ticketDetail from "./fixtures/ticket-detail.json";
import ticketReanalyze from "./fixtures/ticket-reanalyze.json";
import tickets from "./fixtures/tickets.json";

/** แปลง literal เป็นชนิดพื้นฐาน และ tuple เป็น array ให้ตรงกับชนิดที่ TypeScript อ่านจาก JSON */
type FromJson<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends null | undefined
        ? T
        : T extends readonly (infer U)[]
          ? FromJson<U>[]
          : T extends object
            ? { [K in keyof T]: FromJson<T[K]> }
            : T;

export const checkedFixtures = [
  aiHealth satisfies FromJson<AiHealthResponse>,
  demoReanalyzeAll satisfies FromJson<ReanalyzeAllResponse>,
  demoReset satisfies FromJson<DemoResetResponse>,
  errors satisfies FromJson<Record<ApiErrorCode, ApiError>>,
  evalResult satisfies FromJson<EvalResponse>,
  importFiles satisfies FromJson<ImportFilesResponse>,
  importProgress satisfies FromJson<ImportProgressResponse>,
  importStart satisfies FromJson<ImportStartResponse>,
  linkReview satisfies FromJson<LinkReviewResponse>,
  sampleImport satisfies FromJson<ComplaintInput[]>,
  ticketDetail satisfies FromJson<TicketDetailResponse>,
  ticketReanalyze satisfies FromJson<TicketReanalyzeResponse>,
  tickets satisfies FromJson<TicketsResponse>,
];
