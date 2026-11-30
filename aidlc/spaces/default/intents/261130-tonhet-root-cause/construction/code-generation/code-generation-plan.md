# Code Generation Plan: สัญญากลางของ TonHet (contracts, types, fixtures, TASKS)

## Summary

- Builds: สัญญา API, ชนิดข้อมูลกลาง, ตัวอย่าง response ของทุก endpoint และรายการงานของทีม ยังไม่เขียนโค้ดแอป
- Touches: `TonHet/contracts/api.md`, `TonHet/src/shared/types.ts`, `TonHet/contracts/fixtures/*.json`, `TonHet/contracts/tsconfig.json`, `TonHet/contracts/fixtures.typecheck.ts`, `TonHet/contracts/fixtures.test.mjs`, `TASKS.md`
- Tests: ตรวจชนิดของ fixtures กับ `types.ts` 1 ชุด และ test ด้วย `node --test` 6 ข้อ

## ขอบเขต

ผู้ใช้สั่งให้รอบนี้สร้างแค่ 4 อย่าง แล้วหยุดรออนุมัติ:

- `TonHet/contracts/api.md` ต้องมีทุก endpoint, รูปแบบไฟล์นำเข้า, รูปแบบผลต้นเหตุ, รูปแบบผลถ้าไม่แก้ และ `summaryTh`
- `TonHet/src/shared/types.ts`
- `TonHet/contracts/fixtures/*.json` เป็นตัวอย่าง response ของทุก endpoint ใช้เฉพาะตอน `NEXT_PUBLIC_USE_MOCK=true` ห้ามใช้เป็นทางสำรองตอน AI ไม่ตอบ และห้ามเอาค่ามาจาก `expected`
- `TASKS.md` ที่รากของ repo แบ่งงานของบุ้ค (`src/app/api`, `src/server`) กับคิว (หน้าเว็บ, components) เรียงตามลำดับสร้างใน intent.md และมีหัวข้อ Bugs

ไม่แก้โค้ดที่มีอยู่ใน `TonHet/src/` (เช่น `ai.ts`, `page.tsx`, `layout.tsx`) งานแก้เหล่านั้นถูกเขียนเป็นรายการใน `TASKS.md` แทน

## Steps

- [x] Step 1: ติดตั้ง dependency ของ `TonHet/` ด้วย `npm ci --prefix TonHet` จาก `package-lock.json` ที่ทีมมีอยู่ เพื่อให้มี TypeScript ไว้รัน test ของ Step 6 (ไม่เพิ่ม package ใหม่)
- [x] Step 2: สร้าง `TonHet/src/shared/types.ts` (FR1-FR8, NFR3) ชนิดข้อมูลที่ต้องมีและที่มา:
  - `Channel`, `CHANNEL_LABEL_TH` (FR1.1, FR5.2), `Category`, `ImpactCategory`, `Urgency`, `Confidence`, `Likelihood`, `Within`, `ImpactStatus` (FR2.1, FR2.4, FR2.5)
  - `PipelineStep`, `STEP_LABEL_TH` (FR5.7)
  - `ComplaintInput` ที่มีเฉพาะฟิลด์ใน FR1.1, `ComplaintForAi` ที่มีแค่ 6 ฟิลด์ (NFR3), `SkippedComplaint` (FR1.2)
  - `Classification` มี `isComplaint`, `category`, `urgency`, `reason`, `summaryTh`, `detectedLang` (FR2.1)
  - `Complaint` มี `status` (`pending` = รอวิเคราะห์, FR1.6), `isBaseline` (FR6.2), `ticketId`, `error`
  - `Ticket`, `MergeDecision` (FR2.3, FR5.1, FR5.2) โดย `location` ใช้กับแผนที่ (FR5.8)
  - `RootCauseLink`, `EvidenceRef`, `FixProposal`, `ReviewStatus`, `REVIEW_LABEL_TH`, `RootCauseInsufficient` (FR2.4, FR3.1, FR3.4, FR5.5, FR5.6)
  - `ImpactItem`, `ImpactResult` ที่เป็น "ข้อมูลไม่พอ" ได้ และมี `suggestEscalation` (FR2.5, FR3.2, FR5.4)
  - `StepLog`, `CostSummary` (FR7.1, FR7.2)
  - `AnalysisStore` ที่มี `analyzedAt` และ `model` (FR8.1)
  - ชนิดของ request และ response ของทุก endpoint, `ApiError` และ `ApiErrorCode` (FR8.3)
  - `EvalResult` ที่มีแต่ตัวเลข ไม่มีชนิดของเฉลย (FR6.1, FR6.3)
- [x] Step 3: เขียน `TonHet/contracts/api.md` (FR1-FR10, NFR1-NFR4):
  - กติการ่วม: base path, รูปแบบ error, ข้อความ error ภาษาคน, timeout, กติกา `NEXT_PUBLIC_USE_MOCK`
  - รูปแบบไฟล์นำเข้าพร้อมตารางฟิลด์ ตัวอย่าง และกติกาข้ามเรื่องหรือตัดฟิลด์ (FR1.1-FR1.4)
  - ผลของขั้นจัดหมวดรวม `summaryTh` (FR2.1), รูปแบบผลต้นเหตุ (FR2.4, FR3.1), รูปแบบผลถ้าไม่แก้ (FR2.5, FR3.2)
  - ทุก endpoint: `GET /api/import/files`, `POST /api/import`, `GET /api/import/{jobId}`, `GET /api/tickets`, `GET /api/tickets/{id}`, `POST /api/tickets/{id}/reanalyze`, `POST /api/links/{linkId}/review`, `POST /api/demo/reset`, `POST /api/demo/reanalyze-all`, `GET /api/eval`, `POST /api/ai/health` แต่ละตัวมี request, response, error และชื่อไฟล์ fixture
- [x] Step 4: สร้าง `TonHet/contracts/fixtures/` ไฟล์ละ 1 endpoint ได้แก่ `import-files.json`, `import-start.json`, `import-progress.json`, `tickets.json`, `ticket-detail.json`, `ticket-reanalyze.json`, `link-review.json`, `demo-reset.json`, `demo-reanalyze-all.json`, `eval.json`, `ai-health.json` และเพิ่ม `errors.json` (ตัวอย่าง error ทุก code) กับ `sample-import.json` (ตัวอย่างไฟล์นำเข้า) ข้อมูลเป็นของสมมติที่แต่งใหม่ รหัสเรื่องใช้ `FX-` ทั้งหมด ไม่ใช้รหัส `RPT-`/`LIVE-` และไม่เอาค่ามาจาก `expected` หรือ `rootCauseLinks`
- [x] Step 5: สร้าง `TASKS.md` ที่รากของ repo มี 2 ส่วน (บุ้ค: `TonHet/src/app/api`, `TonHet/src/server` / คิว: หน้าเว็บใน `TonHet/src/app`, `TonHet/src/components`) เรียงตามลำดับสร้าง 6 ขั้นใน intent.md โดยแต่ละงานอ้างรหัส FR/NFR ใส่งานแก้โค้ดเดิมที่ requirements กำหนด (อ่านโมเดลจาก env, ข้อความ error ตาม FR8.3, ย้ายแผนที่ออกจากหน้า `/` ไปไว้ที่ `/tickets/[id]`) และมีหัวข้อ Bugs ที่ยังว่าง
- [x] Step 6: เขียน test แล้วรัน
  - `TonHet/contracts/tsconfig.json` ให้ตรวจเฉพาะ `contracts/` และ `src/shared/`
  - `TonHet/contracts/fixtures.typecheck.ts` import fixture ทุกไฟล์แล้วตรวจด้วย `satisfies` กับชนิดใน `types.ts`
  - `TonHet/contracts/fixtures.test.mjs` (ใช้ `node:test`) มี 6 ข้อ: (1) endpoint ทุกตัวใน `api.md` มีไฟล์ fixture (2) fixture ไม่มี key `expected` หรือ `rootCauseLinks` (3) ไม่มีรหัส `RPT-` หรือ `LIVE-` (4) `sample-import.json` มีฟิลด์บังคับครบและมีแค่ฟิลด์ที่อนุญาต (5) ผลถ้าไม่แก้ไม่เกิน 3 ข้อ และทุกข้อที่เป็น "ลามไปแล้ว" มี `existingTicketId` (6) `summaryTh` มีในทุกเรื่องที่จัดหมวดแล้ว
- [x] Step 7: เขียน `code-summary.md` และ `traceability.json` ของขั้นนี้

## Traceability

| Step | Requirement |
|---|---|
| Step 2 | FR1.1-FR1.6, FR2.1-FR2.6, FR3.1-FR3.4, FR5.1-FR5.8, FR6.1-FR6.3, FR7.1-FR7.2, FR8.1, FR8.3, NFR3 |
| Step 3 | FR1-FR10, NFR1-NFR4 |
| Step 4 | FR1-FR8, FR6.3 (ห้ามใช้ค่าจากเฉลย) |
| Step 5 | ลำดับสร้างใน intent.md, FR1-FR10, NFR1-NFR8 |
| Step 6 | NFR2 (ผลต้องตรง schema), FR6.3 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "poc",
  "test_strategy": "minimal",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:8ea1ef920e68ca73437a39f413355d71d0d909a57d5d857da31deb5d9355e261",
  "contract_sha256": "sha256:615d0f211ddcd07aebccb0dd6a68c9e4b811c5fab93b04a37004687ace5379de"
}
```
