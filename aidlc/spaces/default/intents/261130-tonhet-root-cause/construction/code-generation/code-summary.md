# Code Summary: สัญญากลางของ TonHet

รอบนี้สร้างเฉพาะสัญญา ชนิดข้อมูล ตัวอย่าง response และรายการงาน ตามที่ผู้ใช้สั่ง ยังไม่มีโค้ดแอปที่ทำงานจริง และไม่ได้แก้ไฟล์เดิมใน `TonHet/src/`

## ไฟล์ที่สร้าง

| ไฟล์ | เนื้อหา |
|---|---|
| `TonHet/src/shared/types.ts` | ค่าคงที่และป้ายภาษาไทย (`CHANNEL_LABEL_TH`, `STEP_LABEL_TH`, `REVIEW_LABEL_TH`), ชนิดของเรื่อง ใบงาน ต้นเหตุ ผลถ้าไม่แก้ บันทึกขั้น ที่เก็บผล และ request/response/error ของทุก endpoint |
| `TonHet/contracts/api.md` | กติการ่วม, ตาราง error, รูปแบบไฟล์นำเข้า, `summaryTh`, รูปแบบผลต้นเหตุ, รูปแบบผลถ้าไม่แก้, endpoint 11 ตัว, กติกา fixtures กับ `NEXT_PUBLIC_USE_MOCK`, วิธีตรวจสัญญา |
| `TonHet/contracts/fixtures/*.json` | 13 ไฟล์: 11 ไฟล์ตาม endpoint, `errors.json`, `sample-import.json` |
| `TonHet/contracts/tsconfig.json` | ตรวจเฉพาะ `contracts/` และ `src/shared/` |
| `TonHet/contracts/fixtures.typecheck.ts` | ตรวจ fixture ทุกไฟล์กับชนิดใน `types.ts` |
| `TonHet/contracts/fixtures.test.mjs` | test 6 ข้อด้วย `node:test` |
| `TASKS.md` | งานของบุ้ค (B) และคิว (Q) เรียงตามลำดับสร้าง 6 ขั้นใน intent.md ทุกงานอ้าง FR/NFR และมีหัวข้อ Bugs |

ติดตั้ง dependency ของ `TonHet/` ด้วย `npm ci --prefix TonHet` (363 package, 0 vulnerabilities) ไม่เพิ่ม package ใหม่

## การตัดสินใจหลัก

- response ที่สำเร็จเป็น `{ ok: true, ...ข้อมูล }` ชั้นเดียว ตามแบบของ `/api/ai/health` ที่มีอยู่ ส่วน error เป็น `{ ok: false, code, message }` AI ล้มเหลวทุก code แสดง "AI ไม่ตอบ กดลองใหม่"
- `ImpactItem` เป็น union ที่บังคับว่าข้อ "ลามไปแล้ว" ต้องมี `existingTicketId` ส่วน `suggestEscalation` เป็นค่าที่โค้ดคำนวณ ไม่ให้ AI ตอบเอง
- `FixProposal.readyToDispatch` เป็น true เมื่อเจ้าหน้าที่ยืนยันความเชื่อมโยงครบทุกรายการแล้ว (FR5.6)
- ชุดตั้งต้นคือการนำเข้าครั้งแรกตอนที่ยังไม่มีผลตั้งต้น pipeline จึงรู้ว่าเรื่องไหนเป็นชุดตั้งต้นโดยไม่ต้องอ่านเฉลย
- `EvalResult` มีแต่ตัวเลขและใช้ชื่อ `target` แทนคำของเฉลย เพื่อไม่ให้ `check:rules` จับ
- fixtures แต่งใหม่ทั้งหมด รหัสเรื่องเป็น `FX-` ทั้งหมด ใช้เฉพาะตอน `NEXT_PUBLIC_USE_MOCK=true` และห้ามใช้เป็นทางสำรองตอน AI ไม่ตอบ

## ผลทดสอบ

- `node TonHet/node_modules/typescript/bin/tsc --noEmit -p TonHet/contracts/tsconfig.json` ผ่าน (exit 0) และนักพัฒนาลองใส่ fixture ผิดชนิดแล้วพบว่าคำสั่งนี้จับได้
- `node --test TonHet/contracts/fixtures.test.mjs` ผ่าน 6 จาก 6 ข้อ

ข้อจำกัด: การตรวจชนิดจาก JSON จับฟิลด์ที่ขาด ชื่อผิด และชนิดพื้นฐานผิดได้ แต่จับค่าที่อยู่นอกชุด (เช่น `channel` ที่สะกดผิด) ไม่ได้ test ข้อ 4 และ 5 จึงตรวจค่าของ `channel` และ `status` ของผลถ้าไม่แก้แทน

ไม่มี test ที่เขียนไว้แล้วแต่ไม่ได้รัน

## เรื่องที่ต้องให้เต๋าตัดสิน (อยู่ใน TASKS.md แล้ว)

- ยังไม่มี endpoint สำหรับวิเคราะห์ใหม่เฉพาะเรื่องที่ค้าง "รอวิเคราะห์" (FR1.6) (TASKS B1.10)
- `check:rules` จะ fail กับโค้ดเดิม เพราะข้อความ log ใน `TonHet/src/app/api/ai/health/route.ts` บรรทัด 33 มีคำต้องห้ามอยู่ข้างใน (TASKS B5.4)
- `check:rules` ควรยกเว้นทั้ง `src/app/eval/` และ `src/app/api/eval/` หรือไม่ (TASKS B5.3)
- `.gitignore` ที่รากยังไม่มี `.env*` มีแค่ใน `TonHet/.gitignore` (TASKS B5.5)
- path ของ `data/` และที่เก็บไฟล์ผลวิเคราะห์ เสนอให้ใช้ env `TONHET_DATA_DIR` (TASKS B1.4)

## ที่ต่างจากแผน

- ไม่ได้เพิ่ม `CATEGORY_LABEL_TH` และป้ายระดับลงใน `types.ts` เพราะแผนไม่ได้ขอ หน้าเว็บต้องใช้ชื่อไทยจาก intent.md เอง
