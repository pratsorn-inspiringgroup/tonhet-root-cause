# Unit Test Instructions: สัญญากลางของ TonHet

## Test framework

- ตรวจชนิดด้วย TypeScript ที่อยู่ใน `TonHet/node_modules` (ติดตั้งตอน Step 1 ด้วย `npm ci --prefix TonHet`)
- test ด้วย `node:test` ที่มากับ Node 24 ไม่ต้องติดตั้งอะไรเพิ่ม

## คำสั่งรัน (เฉพาะงานรอบนี้ รันจากรากของ repo)

1. ตรวจชนิดของ fixtures เทียบกับ `types.ts`:

   ```
   node TonHet/node_modules/typescript/bin/tsc --noEmit -p TonHet/contracts/tsconfig.json
   ```

2. test โครงสร้างของ fixtures:

   ```
   node --test TonHet/contracts/fixtures.test.mjs
   ```

## สิ่งที่ test ครอบคลุม

- fixture ทุกไฟล์ตรงกับชนิดใน `TonHet/src/shared/types.ts` (คำสั่ง 1)
- endpoint ทุกตัวใน `api.md` มีไฟล์ fixture
- ไม่มี key `expected` หรือ `rootCauseLinks` ใน fixture
- ไม่มีรหัสเรื่อง `RPT-` หรือ `LIVE-` ใน fixture
- `sample-import.json` มีฟิลด์บังคับครบและมีแค่ฟิลด์ที่อนุญาต
- ผลถ้าไม่แก้ไม่เกิน 3 ข้อ และทุกข้อที่เป็น "ลามไปแล้ว" มี `existingTicketId`
- ทุกเรื่องที่จัดหมวดแล้วมี `summaryTh`

## Coverage

แผนงาน poc ไม่มีเกณฑ์ coverage รอบนี้ไม่มีโค้ดที่ทำงานจริง จึงไม่วัด coverage

## Mocking และข้อมูลทดสอบ

- fixtures เป็นข้อมูลสมมติที่แต่งใหม่ ใช้รหัส `FX-` ทั้งหมด
- ห้ามคัดลอกค่ามาจาก `data/A_fix_it_copilot.mock.json` ส่วน `expected` หรือ `rootCauseLinks`
