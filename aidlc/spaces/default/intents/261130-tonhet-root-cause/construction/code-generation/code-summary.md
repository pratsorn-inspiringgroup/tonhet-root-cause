# Code Summary: ใช้สัญญาของทีมเป็นหลัก (รอบแก้ตามคำขอ)

ผู้ใช้ขอให้รอบนี้รวมสัญญาไว้ที่ของทีม ลบชุดที่ซ้ำ เพิ่มกติกา และแก้ TASKS.md แล้วพักงานไว้ก่อน Build and Test ยังไม่มีโค้ดแอปใหม่

## ไฟล์ที่เปลี่ยน

| ไฟล์ | สิ่งที่เปลี่ยน |
|---|---|
| `TonHet/docs/api-draft.md` | หัวไฟล์บอกว่าไฟล์นี้กับ `src/lib/api/types.ts` เป็นสัญญาหลัก, การอ้าง fixtures ชี้ไปที่ `src/lib/api/mock/`, เพิ่มหัวข้อ `USE_MOCK`, R-01 (หัวข้อ 3.9: `POST /api/reset` แบบ `{ "scope": "all", "confirm": true }`, ชุดตั้งต้นคือ `bangna-multichannel.json` เท่านั้น และลำดับเตรียมเครื่องวันแข่ง), R-02 (หัวข้อ 3.2), R-03 (หัวข้อ 5.2 กติการวมใบงาน), R-04 (หัวข้อ 3.3), R-05 ในตาราง error และกติกาที่ย้ายมาจาก `contracts/api.md` |
| `TonHet/src/app/api/ai/health/route.ts` | ข้อความ `INTERNAL` เป็น "ระบบขัดข้อง กดลองใหม่" (R-05) |
| `TASKS.md` | อ้างสัญญาของทีมและใช้ชื่อ endpoint ของทีม, ข้อมูลอยู่ที่ `TonHet/data/`, เพิ่มงาน R-01 (B5.1), R-03 (B2.3, B3.1), R-04 (B3.4), R-02 ตัดสินแล้ว (B1.11), R-05 เสร็จแล้ว (B5.6), `/developers` เป็นงานของคิว (Q6.1), ป้ายภาษาไทยใช้ `src/lib/reference.ts` และ `badges.tsx` ที่มีอยู่ (R-07), เก็บหัวข้อ Bugs |
| `TonHet/src/shared/` | ลบแล้ว |
| `TonHet/contracts/` | ลบแล้ว (api.md, fixtures 13 ไฟล์, tsconfig, typecheck และไฟล์ test) |

## การตัดสินใจหลัก

- ใช้ชื่อ `USE_MOCK` ตามที่โค้ดของทีม (`src/lib/api/index.ts`, `.env.example`) ใช้อยู่ แทน `NEXT_PUBLIC_USE_MOCK`
- การล้างข้อมูลทั้งหมด (R-01) เรียกด้วยคำสั่งตอนเตรียมเครื่อง ไม่มีปุ่มบนหน้าเว็บ จึงไม่ต้องแก้ `types.ts` ของทีม
- ใช้ error code `CONFIRM_REQUIRED` ที่ทีมมีอยู่กับการล้างข้อมูล ไม่เพิ่ม code ใหม่
- เก็บ endpoint `POST /api/complaints/{id}/retry` ของทีมไว้ และเพิ่มกติกาว่าการนำเข้าไฟล์เดิมซ้ำจะวิเคราะห์เรื่องที่ค้างใหม่ (R-02)

## ผลทดสอบ

- `npm --prefix TonHet run typecheck` ผ่าน ทั้งก่อนและหลังลบ `TonHet/src/shared/` และ `TonHet/contracts/`
- `npm --prefix TonHet run lint -- src/app/api/ai/health/route.ts` ผ่าน

รอบนี้ไม่ได้เพิ่ม test ใหม่ และ test ของรอบก่อน (`TonHet/contracts/fixtures.test.mjs`) ถูกลบไปพร้อม `contracts/` ตามคำขอ

## เรื่องที่ยังค้าง

- สัญญาสองไฟล์ของทีมยังไม่ตรงกัน: `TonHet/src/lib/api/http.ts` เรียก `/api/overview`, `/api/import/sources`, `/api/import/{jobId}`, `/api/tickets/{id}/analyze`, `/api/demo/reset`, `/api/demo/reanalyze` ซึ่งไม่มีใน `api-draft.md` และชื่อฟิลด์ก็ต่างกัน (เช่น `CauseLink` กับ `RootCauseLink`, `fix.work` กับ `fix.task`) ต้องให้เต๋าตัดสินว่าจะแก้ฝั่งไหน (TASKS Q1.1)
- R-03 ยังไม่ได้กำหนดว่าถ้าเรื่องใหม่ทำให้ใบงานเดิม 2 ใบรวมเป็นใบเดียว จะใช้รหัสของใบไหน (api-draft.md หัวข้อ 6 ข้อ 10)
- log `"[ai/health] unexpected"` ที่บรรทัด 33 ของ `route.ts` จะทำให้ `check:rules` fail (TASKS B5.5)
- comment บรรทัด 2 ของ `TonHet/src/lib/api/types.ts` ยังพูดถึง `shared/types.ts` ไม่ได้แก้ เพราะผู้ใช้ไม่ได้ให้แตะไฟล์นี้
