# สัญญา API ของ ต้นเหตุ (TonHet)

เอกสารนี้เป็นสัญญากลางระหว่างฝั่ง server (บุ้ค: `src/app/api`, `src/server`) กับหน้าเว็บ (คิว: `src/app`, `src/components`) ชนิดข้อมูลทุกตัวที่อ้างในเอกสารนี้อยู่ใน `src/shared/types.ts` ถ้าเอกสารกับไฟล์ชนิดข้อมูลไม่ตรงกัน ให้แก้ทั้งสองไฟล์พร้อมกัน แล้วรัน test ในหัวข้อ "การตรวจสัญญา"

ที่มาของสัญญา: `requirements.md` (FR1-FR10, NFR1-NFR8) และ `intent.md` ถ้าขัดกัน ให้ยึดคำตอบ Q1-Q6 ใน requirements

## สารบัญ

1. กติการ่วม
2. รูปแบบไฟล์นำเข้า
3. ผลของขั้นจัดหมวด และ `summaryTh`
4. รูปแบบผลต้นเหตุ
5. รูปแบบผลถ้ายังไม่แก้
6. Endpoint ทั้งหมด
7. Fixtures และโหมดข้อมูลตัวอย่าง
8. การตรวจสัญญา

## 1. กติการ่วม

### Base path และรูปแบบข้อมูล

- ทุก endpoint อยู่ใต้ `/api` ของแอป Next.js ที่รันบน localhost รับและคืน JSON (`content-type: application/json`)
- เวลาทุกช่องเป็น ISO 8601 พร้อมเขตเวลา `+07:00` เช่น `2026-11-30T08:30:00+07:00`
- response ที่สำเร็จมี `ok: true` และข้อมูลอยู่ชั้นเดียวกับ `ok` (ไม่ห่อใน `data`) ตามแบบของ `POST /api/ai/health` ที่มีอยู่แล้ว
- ไม่มี login (Out of Scope) ทุก endpoint เปิดเฉพาะบน localhost

### รูปแบบ error

ทุก endpoint คืน error รูปเดียวกัน (`ApiError`):

```json
{ "ok": false, "code": "AI_TIMEOUT", "message": "AI ไม่ตอบ กดลองใหม่" }
```

- `code` เป็นค่าใน `ApiErrorCode` ให้โค้ดใช้ตัดสิน
- `message` เป็นภาษาไทยที่คนอ่านเข้าใจ หน้าเว็บแสดง `message` ได้ตรงๆ (NFR5, NFR6)
- ห้ามใส่รายละเอียดภายใน (stack trace, ข้อความจาก Anthropic, path ของไฟล์บนเครื่อง) ลงใน `message` ให้ log ฝั่ง server แทน

| code | HTTP | message | ใช้เมื่อ |
| --- | --- | --- | --- |
| `AI_TIMEOUT` | 503 | AI ไม่ตอบ กดลองใหม่ | เรียก AI เกิน 10 วินาที (NFR1) |
| `AI_BAD_OUTPUT` | 503 | AI ไม่ตอบ กดลองใหม่ | ผลไม่ผ่าน JSON schema ทั้ง 2 ครั้ง (NFR2 ถือว่า AI ไม่ตอบ) |
| `AI_UNAVAILABLE` | 503 | AI ไม่ตอบ กดลองใหม่ | เน็ตล่ม ไม่มี key หรือ API ตอบ error |
| `BAD_REQUEST` | 400 | ข้อมูลที่ส่งมาไม่ถูกต้อง: (บอกช่องที่ผิด) | body ผิดรูป ชื่อไฟล์มี `/` หรือ `..` เนื้อไฟล์ใหญ่เกิน 1 MB |
| `IMPORT_FILE_NOT_FOUND` | 404 | ไม่พบไฟล์ (ชื่อไฟล์) ในโฟลเดอร์นำเข้า | เลือกไฟล์ที่ไม่มีใน `data/import/` |
| `IMPORT_NOT_JSON` | 400 | ไฟล์นี้ไม่ใช่ JSON: ผิดที่บรรทัด (n) ตัวที่ (m) | parse ไม่ผ่าน (FR1.2) |
| `IMPORT_NOT_ARRAY` | 400 | ไฟล์ต้องเป็นรายการของเรื่อง (JSON array) แต่ไฟล์นี้เป็น (ชนิดที่พบ) | JSON ถูกแต่ไม่ใช่ array (FR1.2) |
| `IMPORT_BUSY` | 409 | กำลังวิเคราะห์ชุดก่อนหน้าอยู่ รอให้เสร็จก่อน | มีงานนำเข้าหรือวิเคราะห์ใหม่ทั้งหมดที่ยังไม่จบ |
| `NOT_FOUND` | 404 | ไม่พบ (ใบงาน / ความเชื่อมโยง / งานนำเข้า) นี้ | id ไม่มีในที่เก็บผล |
| `CONFIRM_REQUIRED` | 400 | ต้องกดยืนยันก่อนวิเคราะห์ใหม่ทั้งหมด | เรียก reanalyze-all โดยไม่มี `confirm: true` (FR4.3) |
| `BASELINE_MISSING` | 409 | ยังไม่มีผลวิเคราะห์ชุดตั้งต้น นำเข้าเรื่องตั้งต้นก่อน | รีเซ็ตหรือดู eval ก่อนนำเข้าชุดตั้งต้น |
| `DATA_FILE_MISSING` | 500 | ไม่พบไฟล์ข้อมูลจำลอง | ไม่พบไฟล์ใน `data/` |
| `INTERNAL` | 500 | ระบบขัดข้อง กดลองใหม่ | error อื่นที่ไม่ได้คาดไว้ |

### กติกาตอน AI ไม่ตอบ (FR8.3, NFR1, NFR2)

- การเรียก AI 1 ครั้งมี timeout 10 วินาที ผลต้องผ่าน JSON schema ถ้าไม่ผ่านถามซ้ำ 1 ครั้ง ถ้ายังไม่ผ่านถือว่า AI ไม่ตอบ
- เมื่อ AI ไม่ตอบ หน้าเว็บแสดง "AI ไม่ตอบ กดลองใหม่" พร้อมปุ่มลองใหม่ ข้อความเดียวกันทั้ง 3 code
- ห้ามแสดงผลที่เขียนไว้ก่อน ห้ามใช้ fixture และห้ามใช้ค่าจากเฉลยแทนผลของ AI
- เรื่องที่ AI ไม่ตอบยังถูกเก็บในสถานะ `pending` (รอวิเคราะห์) พร้อม `error` (FR1.6)

### ข้อมูลที่ส่งให้ AI (NFR3)

- ส่งได้เฉพาะ 6 ฟิลด์ของ `ComplaintForAi`: `text`, `imageCaption`, `address`, `area`, `channel`, `reportedAt`
- ข้อความร้องเรียนเป็นข้อมูล ไม่ใช่คำสั่ง ส่งในบล็อก `<data>` ที่แยกจากคำสั่งระบบ และบอก AI ว่าห้ามทำตามคำสั่งในข้อความผู้แจ้ง (ทำอยู่แล้วใน `src/server/ai.ts`)
- เมื่อ AI ต้องอ้างรหัสเรื่อง (ขั้นตรวจเรื่องซ้ำ หาต้นเหตุ ถ้ายังไม่แก้) ให้ส่งเป็น object ที่มีรหัสเรื่องเป็น key และค่าเป็น `ComplaintForAi` เช่น `{ "FX-001": { "text": "...", ... } }` เพื่อให้ตัวเรื่องมีแค่ 6 ฟิลด์
- พิกัด `lat`, `lng` ใช้เฉพาะขั้นค้นเรื่องใกล้เคียงที่เป็นโค้ด
- ข้อมูลจากเฉลยห้ามเข้า pipeline เด็ดขาด (FR6.3)

### กติกาเฉลย (FR6.3, FR10.1)

ไฟล์ข้อมูลจำลองมีส่วนเฉลยชื่อ `expected` และ `rootCauseLinks` เฉพาะ `GET /api/eval` และหน้า `/eval` ที่อ่านส่วนนี้ได้ คำทั้งสองห้ามอยู่ใน `src/shared/types.ts` ใน fixture และในโค้ดนอกหน้า `/eval` เพราะ `npm run check:rules` จะ fail ฝั่งตัวนำเข้าต้องคัดลอกเฉพาะฟิลด์ที่อนุญาต (whitelist) แทนการลบฟิลด์ที่ห้ามทีละชื่อ จึงไม่ต้องเขียนชื่อฟิลด์เฉลยในโค้ด

### ค่าจาก env ที่เกี่ยวกับสัญญา

| ชื่อ | ฝั่ง | ความหมาย |
| --- | --- | --- |
| `AI_KEY`, `AI_URL` | server | Anthropic Messages API (มีอยู่แล้ว) |
| `AI_MODEL` | server | โมเดลหลัก ถ้าไม่ตั้งใช้ `claude-opus-5-5` |
| `AI_FAST_MODEL` | server | ไม่บังคับ ใช้กับขั้นจัดหมวดและข้อความสั้น ถ้าไม่ตั้งใช้ `AI_MODEL` |
| `AI_PRICE_INPUT_PER_MTOK`, `AI_PRICE_OUTPUT_PER_MTOK` | server | ราคาต่อล้าน token ถ้าไม่ตั้ง `costPerComplaint` เป็น `null` (FR7.2) |
| `NEXT_PUBLIC_USE_MOCK` | หน้าเว็บ | `true` = หน้าเว็บอ่าน fixtures แทนการเรียก API (ดูหัวข้อ 7) |
| `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` | หน้าเว็บ | key ของแผนที่บน `/tickets/[id]` ถ้าไม่ตั้ง ซ่อนแผนที่ (FR5.8) |

## 2. รูปแบบไฟล์นำเข้า (FR1.1-FR1.4)

ไฟล์ JSON ที่เป็น array ของเรื่อง (`ComplaintInput[]`) ผู้ใช้เลือกไฟล์จาก `data/import/` หรืออัปโหลดเอง

| ฟิลด์ | ชนิด | บังคับ | ความหมาย |
| --- | --- | --- | --- |
| `id` | string | ใช่ | รหัสเรื่องจากต้นทาง |
| `channel` | `"traffy"` \| `"line"` \| `"phone"` \| `"walk-in"` | ใช่ | ช่องทางที่เรื่องเข้ามา |
| `text` | string | ใช่ | ข้อความที่ผู้แจ้งเขียน |
| `reportedAt` | string (ISO 8601 +07:00) | ใช่ | เวลาที่แจ้ง |
| `lang` | string (รหัสภาษา เช่น `th`, `en`, `my`) | ไม่ | ถ้าไม่มี AI ตรวจเอง |
| `address` | string | ไม่ | สถานที่ตามที่ผู้แจ้งบอก |
| `lat`, `lng` | number | ไม่ | พิกัด |
| `imageCaption` | string | ไม่ | คำบรรยายรูป |
| `area` | string | ไม่ | แขวง เช่น บางนาเหนือ |

ตัวอย่าง 1 รายการ (ข้อมูลสมมติ ดูทั้งไฟล์ที่ `fixtures/sample-import.json`):

```json
{"id":"FX-001","channel":"traffy","text":"ท่อระบายน้ำหน้าซอยตัวอย่าง 1 มีเศษขยะอุดตัน น้ำไม่ไหล","lang":"th","address":"หน้าซอยตัวอย่าง 1","area":"บางนาเหนือ","lat":13.6701,"lng":100.6102,"reportedAt":"2026-11-27T08:00:00+07:00"}
```

กติกาการนำเข้า:

- **ไฟล์ทั้งไฟล์:** ถ้า parse ไม่ได้ คืน `IMPORT_NOT_JSON` พร้อมบรรทัดและตำแหน่งที่ผิด ถ้าไม่ใช่ array คืน `IMPORT_NOT_ARRAY` พร้อมชนิดที่พบ (FR1.2)
- **ข้ามเรื่อง:** รายการที่ไม่ใช่ object หรือขาดฟิลด์บังคับ หรือฟิลด์บังคับผิดรูป (`channel` ไม่อยู่ใน 4 ค่า, `reportedAt` ไม่ใช่ ISO 8601 พร้อมเขตเวลา, `id`/`text` ว่าง) ถูกข้าม และขึ้นใน `skipped` ว่ารายการที่เท่าไร รหัสอะไร ขาดฟิลด์ไหน ไม่หยุดทั้งไฟล์ (FR1.2) ฟิลด์ไม่บังคับที่ผิดชนิด (เช่น `lat` เป็นข้อความ) ถูกตัดทิ้งเฉยๆ และเรื่องยังนำเข้าได้
- **รหัสซ้ำ:** เรื่องที่ `id` ซ้ำกับเรื่องที่มีอยู่แล้วถูกข้าม โดยบอกเหตุผลใน `skipped` ส่วนเรื่องเดิมที่อยู่ในสถานะรอวิเคราะห์ถูกวิเคราะห์ใหม่ (FR2.7)
- **ตัดฟิลด์:** ฟิลด์ที่ไม่อยู่ในตารางถูกตัดทิ้ง ไม่เก็บและไม่ส่งให้ AI (FR1.3)
- **ไม่มีพิกัด:** นำเข้าได้ แต่ไม่ขึ้นแผนที่และไม่ตรวจเรื่องซ้ำ (FR1.4) ต้องมีทั้ง `lat` และ `lng` จึงนับว่ามีพิกัด
- **ชุดตั้งต้น:** การนำเข้าครั้งแรกตอนที่ยังไม่มีผลตั้งต้นถือเป็นชุดตั้งต้น เรื่องในชุดนี้มี `isBaseline: true` เมื่อวิเคราะห์ครบ server เก็บสำเนาผลไว้ให้ปุ่มรีเซ็ตใช้ (FR4.2, FR6.2) เรื่องที่นำเข้าหลังจากนั้นมี `isBaseline: false`
- **ไม่เก็บข้อมูลส่วนตัว:** ไม่มีฟิลด์ชื่อหรือเบอร์โทรของผู้แจ้ง (NFR4)

## 3. ผลของขั้นจัดหมวด และ `summaryTh` (FR2.1)

ผลต่อ 1 เรื่อง (`Classification`) เก็บที่ `Complaint.classification`:

| ฟิลด์ | ชนิด | ความหมาย |
| --- | --- | --- |
| `isComplaint` | boolean | `false` = ไม่ใช่เรื่องร้องเรียน (เช่น คำขอบคุณ) ไม่เปิดใบงาน `ticketId` เป็น `null` |
| `category` | `Category` | 1 ใน 11 หมวด: `flood`, `drain`, `road`, `streetlight`, `garbage`, `tree`, `walkway`, `animal`, `nuisance`, `traffic`, `other` |
| `urgency` | 1 \| 2 \| 3 \| 4 | 1 = วิกฤต, 2 = เร่งด่วน, 3 = ปกติ, 4 = ไม่เร่งด่วน (ตัวเลขน้อย = เร่งด่วนกว่า) |
| `reason` | string | เหตุผล 1 ประโยค |
| `summaryTh` | string | สรุปเรื่องเป็นภาษาไทย 1 ประโยค ทุกเรื่องที่จัดหมวดแล้วต้องมี ไม่ว่าเรื่องเดิมเป็นภาษาอะไร |
| `detectedLang` | string | รหัสภาษาที่ AI ตรวจได้ ใช้ทำป้ายภาษาเมื่อเรื่องไม่มี `lang` |

`summaryTh`:

- เขียนเป็นภาษาไทย 1 ประโยค ไม่เกินราว 120 ตัวอักษร บอกว่าเกิดอะไร ที่ไหน
- สรุปจากข้อความในเรื่องเท่านั้น ห้ามเพิ่มตัวเลขหรือรายละเอียดที่ไม่มีในข้อมูล (FR3.3)
- หน้าใบงานแสดงข้อความเดิมคู่กับ `summaryTh` และป้ายภาษา (FR5.1)
- เรื่องที่ไม่ใช่ร้องเรียนก็มี `summaryTh`

## 4. รูปแบบผลต้นเหตุ (FR2.4, FR3.1, FR5.5)

ผลต่อ 1 ความเชื่อมโยง (`RootCauseLink`) เก็บรวมใน `AnalysisStore.links` และใบงานอ้างผ่าน `Ticket.rootCause`:

| ฟิลด์ | ชนิด | ความหมาย |
| --- | --- | --- |
| `id` | string | รหัสความเชื่อมโยง server ตั้งเอง |
| `causeTicketId` | string | ใบงานที่เป็นต้นเหตุ |
| `effectTicketIds` | string[] | ใบงานที่เป็นผล อย่างน้อย 1 ใบ |
| `cause` | string | ต้นเหตุ 1 ประโยค |
| `evidence` | `EvidenceRef[]` | รหัสเรื่อง + ช่องทาง + เวลา เหลือเฉพาะที่ผ่านการเช็ก อย่างน้อย 1 ชิ้น |
| `confidence` | `"สูง"` \| `"กลาง"` \| `"ต่ำ"` | ความมั่นใจ |
| `fix` | `{ task, team }` | งานแก้ทั้งจุด + ทีมที่รับ |
| `review` | `"pending"` \| `"confirmed"` \| `"rejected"` | ผลการยืนยันของเจ้าหน้าที่ เริ่มที่ `pending` |
| `reviewedAt` | string \| null | เวลาที่เจ้าหน้าที่กด |

`Ticket.rootCause` มี 3 แบบ:

- `{ "kind": "links", "linkIds": [...] }` รายการความเชื่อมโยงที่ใบงานนี้อยู่ ว่างได้เมื่อไม่มีใบงานใกล้เคียงให้ตรวจ หรือ AI ตัดสินว่าไม่เกี่ยวกัน
- `{ "kind": "insufficient", "message": "หลักฐานไม่พอ" }` AI ตอบว่าหลักฐานไม่พอ หน้าเว็บแสดงตามนั้น
- `null` ยังไม่วิเคราะห์ หรือ AI ไม่ตอบ (ดู `Ticket.error`)

กันการแต่งเรื่อง (โค้ดทำหลัง AI ตอบ ก่อนเก็บ):

- รหัสเรื่องใน `evidence` ต้องมีอยู่จริง และอยู่ในใบงานต้นเหตุหรือใบงานผลที่ความเชื่อมโยงนั้นอ้าง ตัวที่ไม่ผ่านถูกตัด (FR3.1)
- `channel` และ `reportedAt` ของหลักฐานเอามาจากเรื่องในที่เก็บ ไม่เชื่อค่าที่ AI ส่งมา
- ถ้าตัดแล้วไม่เหลือหลักฐาน ทิ้งความเชื่อมโยงนั้น
- `causeTicketId` และ `effectTicketIds` ต้องมีอยู่จริง ไม่อย่างนั้นทิ้งความเชื่อมโยงนั้น
- บันทึกจำนวนหลักฐานที่ผ่านและที่ถูกตัดใน `StepLog.evidencePassed` และ `StepLog.evidenceDropped` ของขั้น `rootCause` (FR3.4)

เจ้าหน้าที่ยืนยัน: ทุกความเชื่อมโยงมีปุ่ม "ยืนยัน" และ "ไม่ใช่" (`POST /api/links/{linkId}/review`) ป้ายบนจอใช้ `REVIEW_LABEL_TH` งานแก้ทั้งจุด (`FixProposal`) ขึ้น "พร้อมส่งทีม" ได้ก็ต่อเมื่อ `readyToDispatch` เป็น `true` คือ `linkIds` ไม่ว่าง และทุกความเชื่อมโยงใน `linkIds` ถูกยืนยันแล้ว (FR5.6)

ผลของขั้นเสนองานแก้ (`FixProposal`, FR2.6) เก็บที่ `Ticket.fixProposal`: `task`, `team`, `reason`, `priority` (1-4 สเกลเดียวกับระดับ คิดจากผลถ้ายังไม่แก้), `linkIds`, `readyToDispatch` งานที่เสนอต้องแก้ทั้งจุด ไม่ใช่การแก้ใบงานเดียวซ้ำ

## 5. รูปแบบผลถ้ายังไม่แก้ (FR2.5, FR3.2, FR5.4)

ผลต่อ 1 ใบงาน (`ImpactResult`) เก็บที่ `Ticket.impact` มี 2 แบบ:

- `{ "kind": "items", "items": [...], "suggestEscalation": boolean }` รายการ 0-3 ข้อ
- `{ "kind": "insufficient", "message": "ข้อมูลไม่พอ", "suggestEscalation": false }` AI ตอบว่าข้อมูลไม่พอ
- `Ticket.impact` เป็น `null` เมื่อยังไม่วิเคราะห์ หรือ AI ไม่ตอบ

แต่ละข้อ (`ImpactItem`):

| ฟิลด์ | ชนิด | บังคับ | ความหมาย |
| --- | --- | --- | --- |
| `effect` | string | ใช่ | ปัญหาที่จะลามไป 1 ประโยค |
| `category` | `Category` \| `"people"` | ใช่ | หมวดของปัญหาที่ลาม หรือ `people` เมื่อเป็นอันตรายต่อคนโดยตรง |
| `status` | `"ลามไปแล้ว"` \| `"อาจลามต่อ"` | ใช่ | |
| `existingTicketId` | string | เฉพาะ "ลามไปแล้ว" | ใบงานที่มีอยู่แล้วซึ่งแสดงว่าลามไปแล้ว ข้อที่เป็น "อาจลามต่อ" ห้ามมีฟิลด์นี้ |
| `within` | `"24 ชม."` \| `"3 วัน"` \| `"1 สัปดาห์"` \| `"1 เดือน"` | ใช่ | |
| `likelihood` | `"สูง"` \| `"กลาง"` \| `"ต่ำ"` | ใช่ | |
| `reason` | string | ใช่ | เหตุผล 1 ประโยค อ้างจากข้อความในใบงาน |
| `evidence` | string[] | ไม่ | รหัสเรื่องในใบงานที่แสดงสัญญาณว่ากำลังลาม |

กันการขู่เกินจริง (โค้ดทำหลัง AI ตอบ ก่อนเก็บ):

- ถ้า `existingTicketId` ไม่มีอยู่จริง เปลี่ยน `status` เป็น "อาจลามต่อ" และลบ `existingTicketId` (FR3.2)
- รหัสใน `evidence` ที่ไม่มีอยู่จริงถูกตัดทิ้ง
- ถ้า AI ส่งมาเกิน 3 ข้อ ถือว่าไม่ผ่าน schema (ถามซ้ำ 1 ครั้งตาม NFR2)
- prompt ห้ามใส่ตัวเลขที่ไม่มีในข้อมูล เช่น จำนวนคนเจ็บ หรือค่าเสียหายเป็นเงิน (FR3.3)
- `suggestEscalation` เป็น `true` เมื่อมีข้อที่ `category` เป็น `people`, `likelihood` เป็น "สูง" และ `within` เป็น "24 ชม." โค้ดคำนวณเอง ไม่ให้ AI ตอบ ระบบไม่เลื่อนระดับให้เอง (FR5.4)

บนจอ: ทุกข้อที่เป็น "อาจลามต่อ" ติดป้าย "AI คาดการณ์" ถ้า `suggestEscalation` เป็น `true` ขึ้นป้าย "ควรพิจารณาเลื่อนระดับ" ส่วนต้นเหตุเรียงเป็น ต้นเหตุ → ลามไปแล้ว → อาจลามต่อ (FR5.3)

ขั้นนี้รันพร้อมขั้นหาต้นเหตุได้ เพราะไม่ต้องรอผลต้นเหตุ

## 6. Endpoint ทั้งหมด

| Method | Path | ใช้ทำอะไร | Fixture |
| --- | --- | --- | --- |
| GET | `/api/import/files` | รายชื่อไฟล์ใน `data/import/` | `import-files.json` |
| POST | `/api/import` | เริ่มนำเข้าและวิเคราะห์ | `import-start.json` |
| GET | `/api/import/{jobId}` | ความคืบหน้าของงานนำเข้า | `import-progress.json` |
| GET | `/api/tickets` | รายการใบงานบนหน้า `/` | `tickets.json` |
| GET | `/api/tickets/{id}` | ข้อมูลหน้า `/tickets/[id]` | `ticket-detail.json` |
| POST | `/api/tickets/{id}/reanalyze` | วิเคราะห์ใบงานใหม่ | `ticket-reanalyze.json` |
| POST | `/api/links/{linkId}/review` | ยืนยันหรือปฏิเสธความเชื่อมโยง | `link-review.json` |
| POST | `/api/demo/reset` | รีเซ็ตเดโม | `demo-reset.json` |
| POST | `/api/demo/reanalyze-all` | วิเคราะห์ใหม่ทั้งหมด | `demo-reanalyze-all.json` |
| GET | `/api/eval` | ตัวเลขวัดผลเทียบเฉลย | `eval.json` |
| POST | `/api/ai/health` | เช็กว่าเรียก AI ได้ (มีอยู่แล้ว) | `ai-health.json` |

ตัวอย่าง error ทุก code อยู่ที่ `fixtures/errors.json`

### GET /api/import/files

**Fixture:** `fixtures/import-files.json`

รายชื่อไฟล์ `.json` ใน `data/import/` ให้ผู้ใช้เลือก (FR1.1)

- Request: ไม่มี
- Response 200: `ImportFilesResponse` `{ ok: true, files: string[] }` เรียงตามชื่อ
- Error: `DATA_FILE_MISSING` (ไม่พบโฟลเดอร์ `data/import/`), `INTERNAL`

### POST /api/import

**Fixture:** `fixtures/import-start.json`

ตรวจไฟล์ นำเรื่องเข้าที่เก็บผล แล้วเริ่มวิเคราะห์ทั้ง 6 ขั้นแบบเบื้องหลัง (FR1.1-FR1.5, FR2)

- Request body (`ImportRequest`) แบบใดแบบหนึ่ง:
  - `{ "source": "file", "file": "bangna-live.json" }` ชื่อไฟล์ใน `data/import/` เท่านั้น ห้ามมี `/`, `\` หรือ `..`
  - `{ "source": "upload", "fileName": "my.json", "content": "<เนื้อไฟล์ทั้งหมดเป็นข้อความ>" }` เนื้อไฟล์ไม่เกิน 1 MB server เป็นคน parse เพื่อบอกได้ว่าผิดตรงไหน
- Response 202: `ImportStartResponse` `{ ok: true, jobId, total, accepted, skipped }`
  - `total` จำนวนรายการใน array, `accepted` จำนวนเรื่องที่รับเข้า, `skipped` รายการ `SkippedComplaint` (`index`, `id`, `missingFields`, `reason` ภาษาไทย)
  - ถ้า `accepted` เป็น 0 ยังคืน 202 พร้อม `jobId` ที่จบทันที (`state: "done"`)
- การวิเคราะห์: วิเคราะห์พร้อมกันไม่เกิน 4 เรื่อง (FR1.5) วิเคราะห์ใหม่เฉพาะใบงานที่เปลี่ยน (FR2.7) ขั้นหาต้นเหตุกับขั้นถ้ายังไม่แก้รันพร้อมกัน นำเข้าสด 5 เรื่องต้องจบทุกขั้นภายใน 30 วินาที (NFR1)
- Error: `BAD_REQUEST`, `IMPORT_FILE_NOT_FOUND`, `IMPORT_NOT_JSON`, `IMPORT_NOT_ARRAY`, `IMPORT_BUSY`, `INTERNAL`

### GET /api/import/{jobId}

**Fixture:** `fixtures/import-progress.json`

ความคืบหน้าของงานนำเข้าหรืองานวิเคราะห์ใหม่ทั้งหมด หน้าเว็บเรียกทุก 500-1000 มิลลิวินาทีจน `state` เป็น `done` (FR1.5)

- Request: `jobId` จาก `POST /api/import` หรือ `POST /api/demo/reanalyze-all`
- Response 200: `ImportProgressResponse` `{ ok: true, jobId, state, total, processed, failed, startedAt, finishedAt }`
  - `processed` นับเรื่องที่วิเคราะห์จบแล้ว รวมเรื่องที่ AI ไม่ตอบ แถบความคืบหน้าใช้ `processed / total`
  - `failed` จำนวนเรื่องที่อยู่ในสถานะรอวิเคราะห์ เมื่อมากกว่า 0 หน้าเว็บบอกว่ามีเรื่องรอวิเคราะห์
- Error: `NOT_FOUND` (ไม่มีงานนี้ หรือ server เริ่มใหม่แล้ว), `INTERNAL`

### GET /api/tickets

**Fixture:** `fixtures/tickets.json`

รายการใบงานสำหรับหน้า `/` อ่านจากที่เก็บผล ไม่เรียก AI (FR4.1, FR8.1)

- Request: ไม่มี
- Response 200: `TicketsResponse` `{ ok: true, tickets, pending, meta, cost }`
  - `tickets` เรียงตาม `urgency` จากน้อยไปมาก แล้วตามจำนวนผู้แจ้งจากมากไปน้อย จำนวนผู้แจ้ง = `complaintIds.length`
  - `pending` เรื่องในสถานะรอวิเคราะห์ (FR1.6)
  - `meta` เวลาที่วิเคราะห์และชื่อโมเดล (FR8.1)
  - `cost` ค่า AI ทั้งหมด (FR7.2)
- ถ้ายังไม่มีข้อมูล คืน 200 ที่ `tickets` และ `pending` ว่าง และ `meta` เป็น `null` ทั้งสองช่อง
- Error: `INTERNAL`

### GET /api/tickets/{id}

**Fixture:** `fixtures/ticket-detail.json`

ข้อมูลของหน้า `/tickets/[id]` อ่านจากที่เก็บผล ไม่เรียก AI (FR5.1-FR5.8, FR8.1)

- Request: `id` ของใบงาน
- Response 200: `TicketDetailResponse`
  - `ticket` ใบงานนี้
  - `complaints` ทุกเรื่องในใบงาน (ข้อความเดิม, `classification.summaryTh`, ป้ายภาษาจาก `lang` หรือ `classification.detectedLang`)
  - `links` ความเชื่อมโยงต้นเหตุที่ใบงานนี้เป็นต้นเหตุหรือเป็นผล
  - `relatedTickets` ใบงานอื่นที่อยู่ใน `links` หรือที่ `existingTicketId` อ้าง ใช้แสดงลำดับต้นเหตุและหมุดบนแผนที่
  - `steps` บันทึกทุกขั้นของใบงานนี้และของเรื่องในใบงาน เรียงตามลำดับ 6 ขั้น (FR5.7)
  - `cost` ค่า AI ของใบงานนี้ (`complaintCount` = จำนวนเรื่องในใบงาน)
  - `meta` เวลาที่วิเคราะห์และชื่อโมเดล
- แผนที่ (FR5.8): หมุดของเรื่องที่มีพิกัดใน `complaints` และ `location` ของ `relatedTickets` ที่ไม่เป็น `null`
- Error: `NOT_FOUND`, `INTERNAL`

### POST /api/tickets/{id}/reanalyze

**Fixture:** `fixtures/ticket-reanalyze.json`

วิเคราะห์ใบงานนี้ใหม่ (หาต้นเหตุ ถ้ายังไม่แก้ เสนองานแก้) ใช้กับปุ่ม "กดลองใหม่" บนหน้าใบงาน (FR8.3)

เรื่องในสถานะรอวิเคราะห์ยังไม่มีใบงาน จึงใช้ endpoint นี้ไม่ได้ ตอนนี้วิเคราะห์ใหม่ได้โดยนำเข้าไฟล์เดิมอีกครั้ง (ดูกติการหัสซ้ำในหัวข้อ 2) หรือใช้ `POST /api/demo/reanalyze-all` ถ้าทีมต้องการปุ่มลองใหม่รายเรื่อง (FR1.6) ต้องเพิ่ม endpoint ใหม่ ดูงานใน `TASKS.md`

- Request: `id` ของใบงาน ไม่มี body
- ระหว่างรัน server เรียก AI แบบรอผล (ไม่สร้าง job) แต่ละการเรียกมี timeout 10 วินาที
- Response 200: `TicketReanalyzeResponse` รูปเดียวกับ `GET /api/tickets/{id}` หลังเก็บผลใหม่
- ความเชื่อมโยงที่ AI ตอบเหมือนเดิม (ต้นเหตุและผลชุดเดิม) เก็บผลการยืนยันเดิมไว้
- ถ้า AI ไม่ตอบ ผลเดิมของขั้นนั้นไม่ถูกเขียนทับ `ticket.error` ถูกตั้ง แล้วคืน error 503
- Error: `NOT_FOUND`, `IMPORT_BUSY`, `AI_TIMEOUT`, `AI_BAD_OUTPUT`, `AI_UNAVAILABLE`, `INTERNAL`

### POST /api/links/{linkId}/review

**Fixture:** `fixtures/link-review.json`

บันทึกผลการยืนยันของเจ้าหน้าที่ (FR5.5, FR5.6)

- Request body (`LinkReviewRequest`): `{ "decision": "confirmed" }` หรือ `{ "decision": "rejected" }`
- server บันทึก `review`, `reviewedAt` (เวลาปัจจุบัน) แล้วคำนวณ `readyToDispatch` ของ `FixProposal` ที่อ้างความเชื่อมโยงนี้ใหม่
- Response 200: `LinkReviewResponse` `{ ok: true, link }` หน้าเว็บโหลด `GET /api/tickets/{id}` ใหม่เพื่อดูสถานะ "พร้อมส่งทีม"
- กดซ้ำได้ ค่าล่าสุดชนะ
- Error: `BAD_REQUEST` (`decision` ไม่ใช่ 2 ค่านี้), `NOT_FOUND`, `INTERNAL`

### POST /api/demo/reset

**Fixture:** `fixtures/demo-reset.json`

ลบเรื่องที่นำเข้าสด และผลการกดยืนยันหรือไม่ใช่ แล้วกลับไปใช้ผลวิเคราะห์ชุดตั้งต้นที่เก็บไว้ ไม่เรียก AI (FR4.2)

- Request: ไม่มี body
- Response 200: `DemoResetResponse` `{ ok: true, meta, ticketCount, complaintCount }`
- Error: `BASELINE_MISSING`, `IMPORT_BUSY`, `INTERNAL`

### POST /api/demo/reanalyze-all

**Fixture:** `fixtures/demo-reanalyze-all.json`

วิเคราะห์ทุกเรื่องในที่เก็บผลใหม่ด้วย AI แยกจากปุ่มรีเซ็ต และต้องกดยืนยันก่อน (FR4.3)

- Request body (`ReanalyzeAllRequest`): `{ "confirm": true }`
- Response 202: `ReanalyzeAllResponse` `{ ok: true, jobId, total }` ดูความคืบหน้าที่ `GET /api/import/{jobId}`
- ผลการยืนยันเดิมถูกล้าง เมื่อจบ ผลของเรื่องชุดตั้งต้นกลายเป็นผลตั้งต้นใหม่ที่ปุ่มรีเซ็ตใช้
- Error: `CONFIRM_REQUIRED`, `IMPORT_BUSY`, `INTERNAL`

### GET /api/eval

**Fixture:** `fixtures/eval.json`

ตัวเลขวัดผลเทียบเฉลย 3 ตัว จากผลที่รันจริง (FR6.1-FR6.3)

- Request: ไม่มี
- Response 200: `EvalResponse`
  - `duplicateGroups: { matched, target: 6 }` กลุ่มเรื่องซ้ำที่ตรงกับเฉลย
  - `tickets: { actual, target: 19 }` จำนวนใบงานที่ได้
  - `rootCause: { matched, target: 2, extra }` ความเชื่อมโยงที่ตรงกับเฉลย และที่ระบบหาได้แต่เฉลยไม่มี
  - `meta` เวลาที่วิเคราะห์และชื่อโมเดลของผลที่ใช้นับ
- นับเฉพาะเรื่องที่มีรหัสอยู่ในเฉลย (30 เรื่องตั้งต้น) เรื่องที่นำเข้าสดไม่นับ (FR6.2)
- route นี้เป็นโค้ดเดียวฝั่ง server ที่อ่านเฉลยได้ อ่านแล้วคืนแค่ตัวเลข ห้ามเขียนค่าใดจากเฉลยกลับลงที่เก็บผลหรือส่งเข้า pipeline (FR6.3)
- Error: `BASELINE_MISSING`, `DATA_FILE_MISSING`, `INTERNAL`

### POST /api/ai/health

**Fixture:** `fixtures/ai-health.json`

เช็กว่า server เรียก AI ได้จริง มีอยู่แล้วที่ `src/app/api/ai/health/route.ts` ใช้ POST เพื่อไม่ให้ถูก prefetch แล้วเสีย token

- Request: ไม่มี body
- Response 200: `AiHealthResponse` `{ ok: true, reply, model, inputTokens, outputTokens, ms, attempts }`
- Error 503: `AiHealthError` คือ `ApiError` ที่มี `model` และ `ms` เพิ่ม สำหรับ `AI_TIMEOUT`, `AI_BAD_OUTPUT`, `AI_UNAVAILABLE`
- Error 500: `INTERNAL` รูป `ApiError` ปกติ

## 7. Fixtures และโหมดข้อมูลตัวอย่าง

`contracts/fixtures/` มีตัวอย่าง response ของทุก endpoint ไฟล์ละ 1 endpoint ตามตารางในหัวข้อ 6 และมีอีก 2 ไฟล์:

- `errors.json` ตัวอย่าง `ApiError` ของทุก `ApiErrorCode`
- `sample-import.json` ตัวอย่างไฟล์นำเข้าตามหัวข้อ 2

กติกา (ห้ามแก้โดยไม่ถามทีม):

1. **ใช้เฉพาะตอน `NEXT_PUBLIC_USE_MOCK=true`:** หน้าเว็บอ่าน fixture แทนการเรียก API ได้เมื่อค่านี้เป็น `"true"` ตรงตัวเท่านั้น ค่าอื่นหรือไม่ได้ตั้ง = เรียก API จริง ใช้ตอนคิวสร้างหน้าเว็บก่อนที่ API ของบุ้คจะเสร็จ
2. **ห้ามเป็นทางสำรอง:** เมื่อ API คืน error หรือ AI ไม่ตอบ ห้ามสลับไปอ่าน fixture ให้แสดง error ตามหัวข้อ 1 ("AI ไม่ตอบ กดลองใหม่") ฝั่ง server (`src/app/api`, `src/server`) ห้าม import fixture เลย
3. **ห้ามเอาค่ามาจากเฉลย:** ข้อมูลใน fixture เป็นของสมมติที่แต่งใหม่ ห้ามคัดลอกค่าจากส่วน `expected` หรือ `rootCauseLinks` ของไฟล์ข้อมูลจำลอง และห้ามมีคำทั้งสองใน fixture
4. **รหัสสมมติ:** รหัสเรื่องใช้ `FX-` เท่านั้น ห้ามใช้ `RPT-` หรือ `LIVE-` ใบงานใช้ `T-FX-`, ความเชื่อมโยงใช้ `L-FX-`, งานนำเข้าใช้ `J-FX-`
5. **ห้ามโชว์ในเดโมเป็นผลจริง:** วันแข่งต้องรันด้วย `NEXT_PUBLIC_USE_MOCK` ที่ไม่ได้ตั้ง หรือเป็น `false`
6. ราคาใน `tickets.json` เป็นตัวเลขสมมติเพื่อแสดงรูปแบบ ไม่ใช่ราคาจริงของโมเดล

## 8. การตรวจสัญญา

รันจากรากของ repo:

```
node TonHet/node_modules/typescript/bin/tsc --noEmit -p TonHet/contracts/tsconfig.json
node --test TonHet/contracts/fixtures.test.mjs
```

- คำสั่งแรกตรวจว่า fixture ทุกไฟล์ตรงกับชนิดใน `src/shared/types.ts` (`contracts/fixtures.typecheck.ts`) TypeScript อ่านค่าข้อความใน JSON เป็น `string` ทั่วไป คำสั่งนี้จึงตรวจได้ว่าฟิลด์ครบและชนิดพื้นฐานถูก แต่ไม่ตรวจว่าค่าอยู่ในชุดค่าที่กำหนด (เช่น `channel`)
- คำสั่งที่สองตรวจกติกาในหัวข้อ 7, endpoint ทุกตัวมี fixture, ไฟล์นำเข้าตัวอย่าง, ผลถ้ายังไม่แก้ และ `summaryTh`
- แก้สัญญาเมื่อไร ให้แก้ `api.md`, `src/shared/types.ts` และ fixture ที่เกี่ยวข้องพร้อมกัน แล้วรันทั้งสองคำสั่ง
