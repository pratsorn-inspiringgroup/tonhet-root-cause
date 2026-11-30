# Code Generation Plan: ใช้สัญญาของทีมเป็นหลัก (รอบแก้ตามคำขอ)

## Summary

- Builds: รวมสัญญาไว้ที่ของทีม (`TonHet/docs/api-draft.md` และ `TonHet/src/lib/api/types.ts`) ลบชุดที่ซ้ำ เพิ่มกติกา R-01 R-03 R-04 แก้ข้อความ error และแก้ TASKS.md
- Touches: ลบ `TonHet/src/shared/` และ `TonHet/contracts/`, แก้ `TonHet/docs/api-draft.md`, `TonHet/src/app/api/ai/health/route.ts`, `TASKS.md`
- Tests: รัน typecheck และ lint ของโปรเจกต์ `TonHet/` ที่มีอยู่ ไม่เพิ่ม test ใหม่

## ขอบเขต

ผู้ใช้ขอแก้ที่จุดอนุมัติของรอบก่อนดังนี้ ทำแค่นี้แล้วพักงาน ยังไม่ไป Build and Test:

1. สัญญาหลักคือของทีม: `TonHet/docs/api-draft.md` และ `TonHet/src/lib/api/types.ts` เพราะหน้าเว็บใช้อยู่แล้ว
2. ลบ `TonHet/src/shared/types.ts` และ `TonHet/contracts/` ที่ซ้ำ ถ้ามีกติกาที่ `api-draft.md` ยังไม่มี ให้ย้ายไปใส่ใน `api-draft.md`
3. เพิ่มกติกาใน `api-draft.md`: R-01, R-03, R-04 ตามข้อความของผู้ใช้
4. R-02 ยอมรับ (เรื่องที่ค้างรอวิเคราะห์ให้นำเข้าไฟล์เดิมซ้ำ), R-05 แก้ข้อความเป็น "ระบบขัดข้อง กดลองใหม่", R-06 ย้าย `/developers` ไปเป็นงานของคิว, R-07 ใช้ป้ายภาษาไทยที่หน้าเว็บมีอยู่แล้ว
5. แก้ `TASKS.md` ให้อ้างสัญญาของทีม แล้ว commit, push และพักงาน

ไม่แก้ `TonHet/src/lib/api/types.ts` และโค้ดหน้าเว็บของทีม นอกจากที่ข้อ 4 สั่ง

## Steps

- [x] Step 1: เทียบ `TonHet/contracts/api.md` กับ `TonHet/docs/api-draft.md` และ `TonHet/src/lib/api/types.ts` แล้วจดกติกาที่สัญญาของทีมยังไม่มี เช่น กติกา `NEXT_PUBLIC_USE_MOCK` (ข้อมูลตัวอย่างใช้เฉพาะตอนเปิดโหมดนี้ ห้ามใช้เป็นทางสำรองตอน AI ไม่ตอบ และห้ามเอาค่ามาจากเฉลย), การตัดฟิลด์นอกรายการตอนนำเข้า, ฟิลด์ 6 ตัวที่ส่งให้ AI, การเช็กหลักฐาน, ป้าย "ควรพิจารณาเลื่อนระดับ" กติกาไหนที่ทีมมีแล้ว ไม่ต้องเพิ่มซ้ำ
- [x] Step 2: แก้ `TonHet/docs/api-draft.md`
  - เปลี่ยนหมายเหตุสถานะด้านบนว่าไฟล์นี้คือสัญญาหลัก แทนข้อความเดิมที่อ้าง `contracts/api.md` และ `shared/types.ts` และเปลี่ยนทุกที่ที่อ้าง `contracts/fixtures/` ให้ชี้ไปที่ mock ของทีมใน `TonHet/src/lib/api/mock/`
  - ใส่กติกาที่จดไว้ใน Step 1
  - R-01: ชุดตั้งต้นคือการนำเข้า `bangna-multichannel.json` เท่านั้น และต้องมีทางล้างข้อมูลทั้งหมดก่อนนำเข้าชุดตั้งต้นในวันแข่ง ให้เขียนเป็นกติกาและเป็นรายการใน endpoint โดยใช้ชื่อที่เข้ากับ endpoint เดิมของทีม (เช่น `POST /api/reset` ที่รับ `{ "scope": "all", "confirm": true }`)
  - R-03: เรื่องใหม่ที่รวมเข้าใบงานเดิมใช้รหัสใบงานเดิม ระดับของใบงานคือระดับที่เร่งด่วนที่สุดในใบงาน และคู่ต้นเหตุเดิมเก็บเป็นความเชื่อมโยงเดียว
  - R-04: run จะเป็น done ก็ต่อเมื่อทุกใบงานที่เปลี่ยนรันครบทุกขั้นแล้ว
  - R-02: เขียนว่าการนำเข้าไฟล์เดิมซ้ำจะวิเคราะห์เรื่องที่ค้างรอวิเคราะห์ใหม่ โดยไม่ลบ endpoint `POST /api/complaints/{id}/retry` ที่ทีมมีอยู่
  - R-06: ถ้าไฟล์ระบุผู้ทำหน้า `/developers` ให้เปลี่ยนเป็นคิว
- [x] Step 3: แก้ข้อความ `INTERNAL` ใน `TonHet/src/app/api/ai/health/route.ts` จาก "ระบบขัดข้อง" เป็น "ระบบขัดข้อง กดลองใหม่" (R-05) และแก้ตารางหรือตัวอย่าง error ใน `api-draft.md` ให้ตรงกัน
- [x] Step 4: ลบ `TonHet/src/shared/` (มีแค่ `types.ts`) และ `TonHet/contracts/` ทั้งโฟลเดอร์ ด้วย `git rm -r TonHet/src/shared TonHet/contracts` หลังลบแล้ว ค้นใน `TonHet/src/` ให้แน่ใจว่าไม่มีไฟล์ไหน import ของที่ถูกลบ
- [x] Step 5: แก้ `TASKS.md`
  - ให้ทุกงานอ้าง `TonHet/docs/api-draft.md` และ `TonHet/src/lib/api/types.ts` แทน `contracts/` และ `shared/` และใช้ชื่อ endpoint ตามสัญญาของทีม
  - ย้าย `/developers` ไปเป็นงานของคิว (R-06)
  - เพิ่มงาน R-01 (ล้างข้อมูลทั้งหมด และกำหนดชุดตั้งต้น) R-03 และ R-04 ให้บุ้ค
  - เขียนว่า R-02 ใช้การนำเข้าไฟล์เดิมซ้ำ และงาน R-05 เสร็จแล้ว
  - งานป้ายภาษาไทยให้ใช้ป้ายที่หน้าเว็บมีอยู่แล้ว (R-07)
  - เปลี่ยน path ของข้อมูลจำลองเป็น `TonHet/data/` ตามที่ทีมวางไว้
  - เก็บหัวข้อ Bugs ไว้
- [x] Step 6: รัน typecheck และ lint ของ `TonHet/` ตาม `unit-test-instructions.md`
- [x] Step 7: แก้ `code-summary.md` และ `traceability.json` ของขั้นนี้

## Traceability

| Step | Requirement |
|---|---|
| Step 1-2 | FR1.1-FR1.6, FR2.3, FR2.4, FR2.7, FR3.1-FR3.4, FR4.2, FR5.4, NFR3 |
| Step 3 | FR8.3 |
| Step 4 | คำขอของผู้ใช้ข้อ 2 |
| Step 5 | ลำดับสร้างใน intent.md, FR1-FR10 |
| Step 6 | NFR5 |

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
