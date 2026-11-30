> ⚠️ **เลิกใช้แล้ว (30 พ.ย. 11:35):** สัญญาจริงอยู่ที่ `TonHet/contracts/api.md` และ `TonHet/src/shared/types.ts` ของเต๋า path, ชื่อฟิลด์ และรูปแบบ error ในไฟล์นี้ต่างจากสัญญา **ห้ามใช้ไฟล์นี้ทำหน้าเว็บ**

# TonHet Backend: ร่างแบบและสัญญา API (ฉบับร่างของบุ้ค)

> **สถานะ: ร่าง v2 (30 พ.ย. 11:30) รอเต๋าอนุมัติ** ไฟล์นี้ยังไม่ใช่สัญญา สัญญาจริงคือ `contracts/api.md` และ `shared/types.ts` ซึ่งเต๋าเป็นเจ้าของ
> เต๋าย้ายหัวข้อ 3 และ 4 ไปไว้ที่นั่นได้เลย ถ้ามีจุดไหนต่างกัน ให้ยึดของเต๋า
> ที่มา: `intent.md` และ `requirements.md` (FR1–FR10, NFR1–NFR8) · เปลี่ยนสัญญาได้รอบ 11:45 เป็นรอบสุดท้าย

### สถานะของแต่ละ endpoint (บุ้คอัปเดตตอนทำเสร็จ)

| endpoint | ใช้กับ | FR | สถานะ |
|---|---|---|---|
| `GET /api/meta` | ทุกหน้า | FR5.2, FR8.2 | ⏳ กำลังทำ (Must 1) |
| `GET /api/import-files` | `/` | FR1.1 | ⏳ กำลังทำ (Must 1) |
| `POST /api/import` | `/` | FR1, FR2.1 | ⏳ กำลังทำ (Must 1) |
| `GET /api/runs/{runId}`, `/api/runs/latest` | `/` | FR1.5, FR5.7 | ⏳ กำลังทำ (Must 1) |
| `GET /api/tickets` | `/` | FR4.1 | ⏳ กำลังทำ (Must 1) |
| `POST /api/complaints/{id}/retry` | `/` | FR1.6 | ⏳ กำลังทำ (Must 1) |
| `GET /api/tickets/{id}` | `/tickets/[id]` | FR5 | ยังไม่เริ่ม (Must 2–3) |
| `POST /api/links/{linkId}/review` | `/tickets/[id]` | FR5.5, FR5.6 | ยังไม่เริ่ม (Must 3) |
| `POST /api/tickets/{id}/retry` | `/tickets/[id]` | FR8.3 | ยังไม่เริ่ม (Must 3) |
| `POST /api/reset`, `POST /api/reanalyze` | `/` | FR4.2, FR4.3 | ยังไม่เริ่ม |
| `GET /api/eval` | `/eval` | FR6 | ยังไม่เริ่ม |
| `POST /api/ai/health` | เตรียมเครื่อง | - | ✅ ใช้ได้แล้ว |

ระหว่างที่ endpoint ยังไม่พร้อม ให้หน้าเว็บใช้ข้อมูลตาม types ในหัวข้อ 4 ไปก่อน (fixture ของเต๋าใน `contracts/fixtures/`) ห้ามใส่ผลวิเคราะห์ปลอมลงในโค้ดหน้าเว็บที่จะใช้จริง

---

## 1. ภาพรวม

```
หน้าเว็บ (คิว)                     src/app/api/** (บุ้ค)               src/server/** (บุ้ค)
  /            ── POST /api/import ──▶ รับไฟล์ ตรวจฟิลด์ ──▶ pipeline (ทำงานเบื้องหลัง)
               ◀─ 202 { runId } ──                            │ 1 จัดหมวด (AI)
  แถบความคืบหน้า ─ GET /api/runs/:id (ทุก 1 วิ) ◀───────────── │ 2 ค้นเรื่องใกล้เคียง (โค้ด)
  รายการใบงาน  ─ GET /api/tickets                              │ 3 ตรวจเรื่องซ้ำ (AI)
  /tickets/[id] ─ GET /api/tickets/:id                         │ 4 หาต้นเหตุ (AI) ┐ รันพร้อมกัน
               ─ POST /api/links/:id/review                    │ 5 ถ้ายังไม่แก้ (AI) ┘
  /eval        ─ GET /api/eval                                 │ 6 เสนองานแก้ (AI)
                                                               ▼
                                                   data/store/state.json (ผลวันแข่ง)
```

- Next.js ตัวเดียว ทุก endpoint อยู่ใต้ `/api` รันบน localhost ไม่มี login
- หน้าเว็บ**ไม่เรียก AI เอง** และไม่ต้องรอ AI ตอนเปิดหน้า หน้าแสดงผลอ่านจากผลที่เก็บไว้ (`GET`) เท่านั้น
- งานที่เรียก AI (นำเข้า, วิเคราะห์ใหม่, ลองใหม่) ตอบกลับทันทีด้วย `runId` แล้วทำงานเบื้องหลัง หน้าเว็บ poll ความคืบหน้าเอง
- ทำได้ทีละ 1 run ถ้ามี run ค้างอยู่ จะได้ `409 RUN_IN_PROGRESS`

---

## 2. วิธีเรียกสำหรับหน้าเว็บ (สรุปสั้น)

ทุก endpoint อยู่ origin เดียวกับหน้าเว็บ เรียกด้วย path ตรงๆ เช่น `fetch("/api/tickets")` ไม่ต้องตั้ง base URL

### ทุกหน้า
- เรียก `GET /api/meta` ครั้งเดียวตอนเปิดแอป เพื่อได้ชื่อไทยของหมวด ระดับ ช่องทาง และชื่อขั้น (ไม่ต้องเขียนชื่อเหล่านี้ตายตัวในหน้าเว็บ)

### หน้า `/`
1. เปิดหน้า: `GET /api/tickets` แสดงรายการใบงาน และ `GET /api/import-files` แสดงไฟล์ให้เลือก ถ้า `GET /api/runs/latest` ได้ `status: "running"` ให้แสดงแถบความคืบหน้าต่อ
2. นำเข้า: `POST /api/import` ด้วย `{ "file": "bangna-live.json" }` หรืออัปโหลดด้วย `{ "content": "<ข้อความทั้งไฟล์>" }`
3. ได้ `202 { runId, skipped, ... }` ให้แสดงเรื่องที่ถูกข้ามทันที (`skipped[].message` เป็นภาษาคนแล้ว)
4. poll `GET /api/runs/{runId}` ทุก 1 วินาที แสดง `progress.done / progress.total` จนกว่า `status !== "running"`
5. จบแล้วเรียก `GET /api/tickets` ใหม่
6. ปุ่มรีเซ็ตเดโม: `POST /api/reset` (ไม่เรียก AI เสร็จทันที)
7. ปุ่ม "วิเคราะห์ใหม่ทั้งหมด": ถามยืนยันบนจอก่อน แล้ว `POST /api/reanalyze` ด้วย `{ "confirm": true }` แล้ว poll เหมือนข้อ 4

### หน้า `/tickets/[id]`
- `GET /api/tickets/{id}` ได้ทุกอย่างของหน้านี้ในครั้งเดียว: เรื่องที่รวมเข้ามา, ต้นเหตุ, ถ้ายังไม่แก้, งานแก้ทั้งจุด, แผงขั้นตอน AI
- แผนที่ (FR5.8): หมุดของเรื่องใช้ `complaints[].lat/lng` หมุดของใบงานที่โยงกันใช้ `location` ของใบงานใน `relatedTickets` เรื่องที่ไม่มีพิกัดไม่ต้องปัก ถ้าไม่มี key หรือโหลดแผนที่ไม่ได้ ให้ซ่อนแผนที่ ส่วนอื่นยังใช้ได้
- ปุ่ม "ยืนยัน" / "ไม่ใช่": `POST /api/links/{linkId}/review` ด้วย `{ "decision": "confirm" | "reject" }`
- ส่วนไหนมี `status: "failed"` ให้แสดง "AI ไม่ตอบ กดลองใหม่" แล้วกดเรียก `POST /api/tickets/{id}/retry`

### หน้า `/eval`
- `GET /api/eval` ได้ 3 ตัวเลข + token ที่ใช้

### กติกาที่หน้าเว็บต้องทำตาม
- ข้อความ error ให้แสดง `error.message` ตรงๆ (เป็นภาษาไทยแล้ว) ห้ามแสดง `error.code` ให้ผู้ใช้
- ห้ามเติมผลเองตอน AI ยังไม่เสร็จ ให้แสดงตามสถานะ: `pending` = "รอวิเคราะห์", `running` = "กำลังวิเคราะห์", `failed` = "AI ไม่ตอบ กดลองใหม่"
- ทุกข้อใน "ถ้ายังไม่แก้" ที่ `aiPredicted: true` ต้องติดป้าย "AI คาดการณ์"
- ปุ่มส่งทีมใช้ได้เมื่อ `readyToDispatch: true` เท่านั้น
- ระหว่างพัฒนาหน้าเว็บ ใช้ fixture ใน `contracts/fixtures/*.json` (เต๋าสร้าง) แทนการเรียกจริงได้

### ตัวอย่างโค้ดฝั่งหน้าเว็บ

```ts
// เรียก API แล้วโยน error ที่มีข้อความภาษาไทยให้แสดงได้เลย
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error?.message ?? "ระบบขัดข้อง ลองใหม่อีกครั้ง");
  return body as T;
}

// นำเข้าไฟล์จาก data/import แล้วรอจนเสร็จ
const imp = await api<ImportResult>("/api/import", {
  method: "POST",
  body: JSON.stringify({ file: "bangna-live.json" }),
});
// อัปโหลดไฟล์เอง: body: JSON.stringify({ content: await file.text() })

if (imp.runId) {
  let run: Run;
  do {
    await new Promise((r) => setTimeout(r, 1000));
    run = await api<Run>(`/api/runs/${imp.runId}`);
    setProgress(run.progress);                    // done / total
  } while (run.status === "running");
}
const list = await api<TicketsResponse>("/api/tickets");
```

---

## 3. สัญญา API

รูปแบบทั่วไป
- request และ response เป็น JSON (UTF-8)
- สำเร็จ: HTTP 200 หรือ 202 คืน object ตามที่ระบุ
- ล้มเหลว: HTTP 4xx/5xx คืน `{ "error": { "code": string, "message": string } }` ข้อความเป็นภาษาคน ไม่มี stack trace

### 3.0 `GET /api/meta`
ชื่อไทยและค่าที่อนุญาต อ่านจาก `data/A_fix_it_copilot.mock.json` (ไม่มีเฉลย) ได้ `Meta`

```json
{
  "mock": true,
  "mockLabel": "ข้อมูลจำลอง",
  "district": "บางนา",
  "categories": [ { "id": "garbage", "name": "ขยะตกค้าง", "team": "ฝ่ายรักษาความสะอาดและสวนสาธารณะ" } ],
  "urgencyLevels": [ { "level": 1, "label": "วิกฤต", "meaning": "อันตรายต่อชีวิตหรือทรัพย์สินทันที ต้องไปก่อน" } ],
  "channels": [ { "id": "traffy", "label": "Traffy" }, { "id": "line", "label": "LINE" }, { "id": "phone", "label": "โทรศัพท์" }, { "id": "walk-in", "label": "เดินมาแจ้ง" } ],
  "steps": [ { "step": "classify", "label": "จัดหมวด", "kind": "ai" }, { "step": "retrieve", "label": "ค้นเรื่องใกล้เคียง", "kind": "code" } ]
}
```
`categories` มีครบ 11 หมวด, `urgencyLevels` 4 ระดับ, `steps` 6 ขั้นตามลำดับบนแผงขั้นตอน AI

### 3.1 `GET /api/import-files`
รายการไฟล์ใน `data/import/` ที่เลือกนำเข้าได้

```json
{
  "files": [
    { "name": "bangna-live.json", "count": 4 },
    { "name": "bangna-multichannel.json", "count": 30 },
    { "name": "weird-broken.json", "count": null },
    { "name": "weird.json", "count": 2 }
  ]
}
```
`count` เป็น `null` ถ้าไฟล์ไม่ใช่ JSON array (ยังเลือกนำเข้าได้ เพื่อโชว์ข้อความ error)

### 3.2 `POST /api/import`
นำเข้าเรื่องแล้วเริ่มวิเคราะห์ ส่งอย่างใดอย่างหนึ่ง:

```json
{ "file": "bangna-live.json" }
```
```json
{ "content": "[{\"id\":\"RPT-021\",\"channel\":\"traffy\", ...}]" }
```
`content` คือข้อความทั้งไฟล์ที่ผู้ใช้อัปโหลด (หน้าเว็บอ่านด้วย `file.text()` แล้วส่งมาเลย ไม่ต้อง parse เอง) server จะบอกเองว่าผิดตรงไหน

**202**
```json
{
  "runId": "run_20261130_103512",
  "accepted": 4,
  "skipped": [
    { "index": 2, "id": "LIVE-003", "missing": ["reportedAt"], "message": "เรื่อง LIVE-003 ขาดเวลาที่แจ้ง (reportedAt) จึงข้ามเรื่องนี้" }
  ],
  "alreadyImported": ["RPT-021"]
}
```
- เรื่องที่ขาดฟิลด์บังคับ (`id`, `channel`, `text`, `reportedAt`) ถูกข้าม ไม่หยุดทั้งไฟล์
- `channel` ต้องเป็น `traffy` | `line` | `phone` | `walk-in` ไม่ใช่ค่าเหล่านี้ถือว่าผิด และอยู่ใน `skipped`
- รหัสที่มีอยู่แล้วไม่นำเข้าซ้ำ อยู่ใน `alreadyImported`
- ฟิลด์ที่ไม่อยู่ในรูปแบบไฟล์นำเข้า (เช่น `expected`) ถูกตัดทิ้ง ไม่เก็บและไม่ส่งให้ AI
- ถ้า `accepted` เป็น 0 จะไม่สร้าง run และได้ `runId: null`

**400** `IMPORT_BAD_FORMAT` เช่น "ไฟล์ไม่ใช่ JSON ที่ถูกต้อง (ผิดที่บรรทัด 12)" หรือ "ไฟล์ต้องเป็นรายการของเรื่อง ([ ... ])"
**404** `IMPORT_FILE_NOT_FOUND` · **409** `RUN_IN_PROGRESS`

### 3.3 `GET /api/runs/{runId}` และ `GET /api/runs/latest`
ความคืบหน้าของการวิเคราะห์ poll ทุก 1 วินาที

```json
{
  "runId": "run_20261130_103512",
  "kind": "import",
  "status": "running",
  "startedAt": "2026-11-30T10:35:12+07:00",
  "finishedAt": null,
  "progress": { "total": 4, "done": 2, "failed": 0, "currentStep": "classify" },
  "steps": [ /* StepLog[] ดูหัวข้อ 4 */ ],
  "usage": { "inputTokens": 1800, "outputTokens": 420, "cost": null }
}
```
- `kind`: `import` | `reanalyze` | `retry`
- `status`: `running` | `done` | `failed` (`done` ก็ยังมีบางเรื่อง `failed` ได้ ดู `progress.failed`)
- `progress` นับเป็นเรื่อง (จัดหมวดเสร็จกี่เรื่องจากทั้งหมด) หลังจัดหมวดครบ `currentStep` จะเปลี่ยนไปตามขั้น
- `latest` ใช้ตอนเปิดหน้าใหม่ระหว่างที่ run ยังทำงานอยู่ ถ้ายังไม่เคยมี run ได้ **404** `NOT_FOUND`

### 3.4 `GET /api/tickets`
ทุกอย่างของหน้า `/`

```json
{
  "analyzedAt": "2026-11-30T10:20:03+07:00",
  "models": ["claude-opus-5-5", "claude-haiku-5-5"],
  "tickets": [ /* TicketSummary[] เรียงตามระดับ แล้วตามจำนวนผู้แจ้ง */ ],
  "unassigned": [ /* ComplaintBrief[] เรื่องที่ไม่อยู่ในใบงาน */ ],
  "counts": { "complaints": 30, "tickets": 19, "notComplaint": 2, "pending": 0, "failed": 0 }
}
```
`unassigned` คือเรื่องที่ยังไม่ได้เป็นใบงาน: `status` เป็น `pending`/`failed` ("รอวิเคราะห์") หรือ AI ตัดสินว่าไม่ใช่เรื่องร้องเรียน (`isComplaint: false`) เรื่องไม่หายไปไหน

### 3.5 `GET /api/tickets/{id}`
ทุกอย่างของหน้า `/tickets/[id]` ได้ `TicketDetail` · **404** `NOT_FOUND`

### 3.6 `POST /api/links/{linkId}/review`
เจ้าหน้าที่ตัดสินความเชื่อมโยงต้นเหตุ

```json
{ "decision": "confirm" }
```
**200** คืน `RootCauseLink` ที่อัปเดตแล้ว · กดซ้ำเปลี่ยนคำตัดสินได้ (บันทึกเวลาล่าสุด)
**400** `BAD_REQUEST` · **404** `NOT_FOUND`

### 3.7 `POST /api/tickets/{id}/retry`
วิเคราะห์ใหม่เฉพาะใบงานนี้ (หาต้นเหตุ, ถ้ายังไม่แก้, เสนองานแก้) **202** `{ "runId": "..." }` · **404** · **409**

### 3.8 `POST /api/complaints/{id}/retry`
วิเคราะห์ใหม่เฉพาะเรื่องที่อยู่ในสถานะ "รอวิเคราะห์" (เริ่มจากจัดหมวด) **202** `{ "runId": "..." }` · **404** · **409**

### 3.9 `POST /api/reset`
รีเซ็ตเดโม: ลบเรื่องที่นำเข้าสดและการกดยืนยัน/ไม่ใช่ แล้วกลับไปที่ผลวิเคราะห์ 30 เรื่องตั้งต้นที่รันไว้วันนี้ **ไม่เรียก AI**

**200** `{ "ok": true, "analyzedAt": "...", "tickets": 19 }`
**409** `NO_BASELINE` "ยังไม่มีผลวิเคราะห์ตั้งต้น กดวิเคราะห์ใหม่ทั้งหมดก่อน" · **409** `RUN_IN_PROGRESS`

### 3.10 `POST /api/reanalyze`
วิเคราะห์ใหม่ทั้งหมด: ล้างทุกอย่าง นำเข้าเรื่องตั้งต้นจาก `data/import/bangna-multichannel.json` แล้วให้ AI วิเคราะห์ใหม่ เมื่อเสร็จจะบันทึกเป็นผลตั้งต้นที่ `POST /api/reset` ใช้

```json
{ "confirm": true }
```
**202** `{ "runId": "..." }` · ไม่ส่ง `confirm: true` ได้ **400** `CONFIRM_REQUIRED` · **409** `RUN_IN_PROGRESS`
30 เรื่องใช้เวลาราว 1-3 นาที ให้กดก่อนขึ้นเวที

### 3.11 `GET /api/eval`
3 ตัวเลขของหน้า `/eval` นับเฉพาะ 30 เรื่องตั้งต้น เรื่องที่นำเข้าสดไม่นับ

```json
{
  "analyzedAt": "2026-11-30T10:20:03+07:00",
  "models": ["claude-opus-5-5", "claude-haiku-5-5"],
  "duplicates": { "matched": 5, "total": 6 },
  "tickets": { "system": 20, "expected": 19 },
  "rootCause": { "matched": 1, "total": 2, "extra": 1 },
  "usage": { "complaints": 30, "inputTokens": 41000, "outputTokens": 9800, "costPerComplaint": null }
}
```
`costPerComplaint` เป็น `null` เพราะยังไม่ได้ตั้งราคาใน env ให้หน้าเว็บแสดงจำนวน token แทน ห้ามเดาราคา
ถ้ายังไม่เคยวิเคราะห์ได้ **409** `NO_RESULT`

### 3.12 `POST /api/ai/health` (มีแล้ว)
เช็กว่า server เรียก Claude ได้ ใช้ตอนเตรียมเครื่อง ไม่ต้องใส่บนหน้าเว็บ

```json
{ "ok": true, "reply": "pong", "model": "claude-haiku-5-5", "inputTokens": 300, "outputTokens": 12, "ms": 2700, "attempts": 1 }
```
ล้มเหลว: **503** `{ "ok": false, "code": "AI_UNAVAILABLE", "message": "AI ไม่ตอบ กดลองใหม่", ... }`

### 3.13 รหัส error ทั้งหมด

| code | HTTP | ข้อความตัวอย่าง |
|---|---|---|
| `BAD_REQUEST` | 400 | ข้อมูลที่ส่งมาไม่ถูกต้อง |
| `CONFIRM_REQUIRED` | 400 | ต้องกดยืนยันก่อนวิเคราะห์ใหม่ทั้งหมด |
| `IMPORT_BAD_FORMAT` | 400 | ไฟล์ไม่ใช่ JSON ที่ถูกต้อง (ผิดที่บรรทัด 12) |
| `IMPORT_FILE_NOT_FOUND` | 404 | ไม่พบไฟล์นำเข้าชื่อนี้ |
| `NOT_FOUND` | 404 | ไม่พบใบงานนี้ |
| `RUN_IN_PROGRESS` | 409 | ระบบกำลังวิเคราะห์อยู่ รอให้เสร็จก่อน |
| `NO_BASELINE` | 409 | ยังไม่มีผลวิเคราะห์ตั้งต้น กดวิเคราะห์ใหม่ทั้งหมดก่อน |
| `NO_RESULT` | 409 | ยังไม่มีผลวิเคราะห์ |
| `INTERNAL` | 500 | ระบบขัดข้อง ลองใหม่อีกครั้ง |

AI error (`AI_TIMEOUT`, `AI_BAD_OUTPUT`, `AI_UNAVAILABLE`) ไม่ออกมาเป็น HTTP error เพราะการวิเคราะห์ทำเบื้องหลัง จะไปอยู่ใน `status: "failed"` + `error` ของเรื่อง ใบงาน หรือขั้นนั้นๆ แทน

---

## 4. Types (ร่างสำหรับ `shared/types.ts`)

```ts
// ===== ค่าที่อนุญาต =====
export type Channel = "traffy" | "line" | "phone" | "walk-in";
export type CategoryId =
  | "flood" | "drain" | "road" | "streetlight" | "garbage" | "tree"
  | "walkway" | "animal" | "nuisance" | "traffic" | "other";
export type Urgency = 1 | 2 | 3 | 4;              // 1 = วิกฤต ตัวเลขน้อย = เร่งด่วนกว่า
export type Level = "สูง" | "กลาง" | "ต่ำ";
export type Within = "24 ชม." | "3 วัน" | "1 สัปดาห์" | "1 เดือน";
export type AnalysisStatus = "pending" | "running" | "done" | "failed";
export type ReviewStatus = "pending" | "confirmed" | "rejected";

export interface ApiError { code: string; message: string }
export interface ErrorResponse { error: ApiError }
export interface LatLng { lat: number; lng: number }

// ===== GET /api/meta =====
export interface Meta {
  mock: true;
  mockLabel: "ข้อมูลจำลอง";                       // ป้ายทุกหน้า (FR8.2)
  district: string;
  categories: { id: CategoryId; name: string; team: string }[];
  urgencyLevels: { level: Urgency; label: string; meaning: string }[];
  channels: { id: Channel; label: string }[];
  steps: { step: StepId; label: string; kind: "ai" | "code" }[];
}

// ===== POST /api/import, GET /api/import-files =====
export interface ImportFilesResponse { files: { name: string; count: number | null }[] }

export interface ImportResult {
  runId: string | null;                         // null เมื่อ accepted = 0
  accepted: number;
  skipped: { index: number; id: string | null; missing: string[]; message: string }[];
  alreadyImported: string[];
}

// ===== เรื่องร้องเรียน =====
export interface ComplaintInput {               // รูปแบบไฟล์นำเข้า (ตาม intent)
  id: string;
  channel: Channel;
  text: string;
  reportedAt: string;                           // ISO 8601 +07:00
  lang?: string;
  address?: string;
  area?: string;
  lat?: number;
  lng?: number;
  imageCaption?: string;
}

export interface Classification {
  isComplaint: boolean;
  category: CategoryId | null;                  // null เมื่อ isComplaint = false
  urgency: Urgency | null;
  reason: string;                               // เหตุผล 1 ประโยค
  summaryTh: string;                            // สรุปภาษาไทย 1 ประโยค (รับเรื่องได้ทุกภาษา)
  lang: string;                                 // AI ตรวจจากข้อความ ใช้ทำป้ายภาษา (FR5.1)
  by: "ai" | "manual";
}

export interface Complaint extends ComplaintInput {
  importedAt: string;
  origin: "seed" | "live";                      // seed = 30 เรื่องตั้งต้น, live = นำเข้าเพิ่ม
  status: AnalysisStatus;                       // pending/failed บนจอ = "รอวิเคราะห์"
  classification: Classification | null;
  ticketId: string | null;
  error: ApiError | null;
}

export type ComplaintBrief = Pick<
  Complaint, "id" | "channel" | "text" | "reportedAt" | "lang" | "status" | "error"
> & { classification: Classification | null };

// ===== ใบงาน =====
export interface TicketSummary {
  id: string;                                   // ระบบตั้งเอง เช่น "T-007" ไม่เกี่ยวกับเฉลย
  category: CategoryId;
  urgency: Urgency;                             // เร่งด่วนที่สุดในกลุ่ม
  title: string;                                // summaryTh ของเรื่องแรก
  address: string | null;
  area: string | null;
  location: LatLng | null;                      // ค่าเฉลี่ยพิกัดของเรื่องในใบงาน null ถ้าไม่มีเรื่องที่มีพิกัด
  complaintCount: number;                       // จำนวนผู้แจ้ง
  channelCounts: Partial<Record<Channel, number>>;
  firstReportedAt: string;
  lastReportedAt: string;
  hasNewComplaint: boolean;                     // มีเรื่อง live ในใบงาน
  rootCause: { asCause: number; asEffect: number };   // จำนวนความเชื่อมโยง
  escalateSuggested: boolean;                   // ป้าย "ควรพิจารณาเลื่อนระดับ"
  analysisStatus: AnalysisStatus;               // ของขั้น 4-6 ของใบงานนี้
}

export interface TicketDetail extends TicketSummary {
  complaints: Complaint[];                      // ทุกเรื่องที่รวมเข้ามา ไม่มีเรื่องถูกลบ
  mergeReasons: MergeDecision[];                // เหตุผลที่รวมแต่ละคู่
  links: RootCauseLink[];                       // ทั้งที่ใบงานนี้เป็นต้นเหตุและเป็นผล
  relatedTickets: TicketSummary[];              // ใบงานที่อ้างใน links และ impact (ใช้แสดงชื่อและปักหมุด)
  rootCauseChecks: RootCauseCheck[];            // คู่ที่ส่งให้ AI ดู รวมที่ได้ "หลักฐานไม่พอ"
  impact: Impact;
  steps: StepLog[];                             // แผงขั้นตอน AI ของใบงานนี้
}

export interface MergeDecision {
  complaintIds: [string, string];
  same: boolean;
  reason: string;
}

// ===== ต้นเหตุ =====
export interface Evidence { complaintId: string; channel: Channel; reportedAt: string }

export interface Fix {
  task: string;                                 // งานแก้ทั้งจุด
  team: string;                                 // ทีมที่รับ AI เลือกจาก categories[].team ในไฟล์ข้อมูล โค้ดตรวจว่าอยู่ในรายการ
  reason: string;
  priority: Level;                              // จากผลถ้ายังไม่แก้
}

export interface RootCauseLink {
  id: string;                                   // เช่น "L-002"
  causeTicketId: string;
  effectTicketIds: string[];
  cause: string;                                // ต้นเหตุ 1 ประโยค
  evidence: Evidence[];                         // ผ่านการเช็กโดยโค้ดแล้วทุกตัว
  evidenceCheck: { passed: number; dropped: number };
  confidence: Level;
  fix: Fix | null;                              // null = ขั้นเสนองานแก้ยังไม่เสร็จหรือล้มเหลว
  fixStatus: AnalysisStatus;
  review: { status: ReviewStatus; at: string | null };
  reviewLabel: "รอเจ้าหน้าที่ยืนยัน" | "เจ้าหน้าที่ยืนยันแล้ว" | "เจ้าหน้าที่ปฏิเสธ";
  readyToDispatch: boolean;                     // true เมื่อยืนยันแล้ว และมี fix
}

export interface RootCauseCheck {
  causeTicketId: string;
  effectTicketIds: string[];
  outcome: "linked" | "insufficient" | "failed";   // insufficient = "หลักฐานไม่พอ"
  reason: string | null;
  linkId: string | null;
}

// ===== ถ้ายังไม่แก้ =====
export interface ImpactItem {
  effect: string;
  category: CategoryId | "people";
  status: "ลามไปแล้ว" | "อาจลามต่อ";
  existingTicketId: string | null;              // มีเฉพาะ "ลามไปแล้ว"
  within: Within;
  likelihood: Level;
  reason: string;
  evidence: string[];                           // รหัสเรื่อง
  aiPredicted: boolean;                         // true = ติดป้าย "AI คาดการณ์"
}

export interface Impact {
  status: AnalysisStatus;
  items: ImpactItem[];                          // ไม่เกิน 3 ข้อ เรียง ลามไปแล้ว → อาจลามต่อ
  insufficientData: boolean;                    // true = แสดง "ข้อมูลไม่พอ"
  error: ApiError | null;
}

// ===== แผงขั้นตอน AI =====
export type StepId = "classify" | "retrieve" | "verify" | "rootCause" | "impact" | "generate";

export interface StepLog {
  step: StepId;
  label: string;          // "จัดหมวด" | "ค้นเรื่องใกล้เคียง" | "ตรวจเรื่องซ้ำ" | "หาต้นเหตุ" | "ถ้ายังไม่แก้" | "เสนองานแก้"
  kind: "ai" | "code";    // retrieve = code
  status: "ok" | "failed" | "skipped";
  startedAt: string;
  ms: number;
  summary: string;        // เช่น "เสนอคู่ที่อาจซ้ำ 5 คู่"
  model: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  checks?: { passed: number; dropped: number };
  error?: ApiError;
}

// ===== GET /api/tickets =====
export interface TicketsResponse {
  analyzedAt: string | null;                    // null = ยังไม่เคยวิเคราะห์
  models: string[];
  tickets: TicketSummary[];
  unassigned: ComplaintBrief[];
  counts: { complaints: number; tickets: number; notComplaint: number; pending: number; failed: number };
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
```

ชื่อบนจอ (หน้าเว็บแปลงเอง backend ส่งเป็น id):
- ช่องทาง: `traffy` Traffy · `line` LINE · `phone` โทรศัพท์ · `walk-in` เดินมาแจ้ง
- ระดับ: 1 วิกฤต · 2 เร่งด่วน · 3 ปกติ · 4 ไม่เร่งด่วน (ต้องมีคำ + ตัวเลข + ไอคอนเสมอ)
- หมวด: ชื่อไทยจาก `categories` ในไฟล์ข้อมูล

---

## 5. แบบภายใน backend (สำหรับบุ้คและเต๋า หน้าเว็บไม่ต้องอ่าน)

### 5.1 ไฟล์

| ไฟล์ | หน้าที่ |
|---|---|
| `src/server/ai.ts` | ตัวเรียก Claude ตัวเดียว (มีแล้ว) อ่านโมเดลจาก `AI_MODEL` / `AI_FAST_MODEL`: timeout 10 วิ, JSON schema, ถามซ้ำ 1 ครั้ง, คืน token |
| `src/server/config.ts` | ระยะ/เวลา: เรื่องซ้ำ 100 ม. 24 ชม. (จาก `duplicateRule`), ต้นเหตุ 300 ม. 7 วัน, พร้อมกันไม่เกิน 4 |
| `src/server/data.ts` | อ่าน `categories`, `urgencyLevels`, `duplicateRule`, `causedBy` จาก `data/A_fix_it_copilot.mock.json` (**ไม่อ่าน `expected`**) |
| `src/server/import.ts` | ตรวจฟิลด์ ตัดฟิลด์เกิน ทำข้อความ error ภาษาคน |
| `src/server/store.ts` | อ่าน/เขียน `data/store/state.json` และ `baseline.json` แบบเขียนไฟล์ชั่วคราวแล้ว rename |
| `src/server/pipeline/*.ts` | 1 ไฟล์ต่อขั้น: `classify`, `retrieve`, `verify`, `root-cause`, `impact`, `generate` |
| `src/server/run.ts` | คุม run: ทีละ 1 run, จำกัดพร้อมกัน 4, ความคืบหน้า, log ของขั้น |
| `src/server/eval.ts` | ที่เดียวที่อ่าน `expected` เพื่อเทียบผล ไม่ส่งค่าใดกลับเข้า pipeline |
| `src/app/api/**/route.ts` | แปลง request/response และ error ตามหัวข้อ 3 |

run ทำงานเบื้องหลังด้วย `after()` ของ `next/server` (ตอบ 202 ก่อนแล้วทำงานต่อ) รันบน `next dev`/`next start` บนโน้ตบุ๊กเครื่องเดียว จึงเก็บสถานะ run ในหน่วยความจำ + เขียนผลลงไฟล์ทุกครั้งที่ขั้นเสร็จ

### 5.2 Pipeline ต่อ 1 run (วิเคราะห์เฉพาะส่วนที่เปลี่ยน)

| # | ขั้น | ชนิด | โมเดล (main = `AI_MODEL`, fast = `AI_FAST_MODEL`) | ทำอะไร | เป้าเวลา (4 เรื่อง) |
|---|---|---|---|---|---|
| 1 | จัดหมวด | AI | fast | 1 เรื่องต่อการเรียก พร้อมกันไม่เกิน 4 ได้ `isComplaint`, หมวด, ระดับ, เหตุผล, `summaryTh` | ≤ 8 วิ |
| 2a | ค้นเรื่องใกล้เคียง (ซ้ำ) | code | - | คู่เรื่องหมวดเดียวกัน ≤ 100 ม. ≤ 24 ชม. (flood กับ drain นับเป็นหมวดเดียวกัน) เรื่องไม่มีพิกัดไม่ตรวจซ้ำ | < 0.1 วิ |
| 3 | ตรวจเรื่องซ้ำ | AI | main | ส่งทุกคู่ในการเรียกเดียว ได้ `same` + เหตุผลต่อคู่ แล้วรวมเป็นใบงาน (union-find) | ≤ 6 วิ |
| 2b | ค้นเรื่องใกล้เคียง (ต้นเหตุ) | code | - | ใบงานหมวดตาม `causedBy` ≤ 300 ม. ≤ 7 วัน และอ่าน `causedBy` กลับด้านเพื่อหาใบงานที่ลามไปแล้วสำหรับขั้น 5 | < 0.1 วิ |
| 4 | หาต้นเหตุ | AI | main | 1 ครั้งต่อคู่ที่เป็นไปได้ ได้ความเชื่อมโยง หรือ "หลักฐานไม่พอ" | ≤ 8 วิ ┐ |
| 5 | ถ้ายังไม่แก้ | AI | main | 1 ครั้งต่อใบงานที่เปลี่ยน ได้ไม่เกิน 3 ข้อ หรือ "ข้อมูลไม่พอ" | ≤ 8 วิ ┘ รันพร้อมขั้น 4 |
| 6 | เสนองานแก้ | AI | fast | 1 ครั้งต่อความเชื่อมโยงที่ได้ ใช้ผลขั้น 5 จัดลำดับความสำคัญ | ≤ 6 วิ |

รวมเป้า ≤ 30 วินาทีสำหรับเรื่องใหม่ 4-5 เรื่อง ใบงานที่ไม่ได้รับเรื่องใหม่และไม่ได้อยู่ใกล้ใบงานที่เปลี่ยน ใช้ผลเดิมที่วิเคราะห์ไว้วันนี้

### 5.3 การตรวจผล AI ด้วยโค้ด (ทุกการเรียก)
- จัดหมวด: หมวดและระดับต้องอยู่ในรายการจากไฟล์ข้อมูล
- ตรวจเรื่องซ้ำ: ทุกคู่ที่ตอบต้องเป็นคู่ที่ส่งไป
- หาต้นเหตุ: รหัสใน `evidence` ต้องมีจริงและอยู่ในใบงานที่อ้าง ตัวที่ไม่ผ่านถูกตัด ถ้าตัดแล้วไม่เหลือ ทิ้งความเชื่อมโยงนั้น บันทึก `passed`/`dropped` ใน log
- ถ้ายังไม่แก้: `existingTicketId` ไม่มีจริง → เปลี่ยนเป็น "อาจลามต่อ" · รหัสใน `evidence` ที่ไม่มีถูกตัด · เกิน 3 ข้อถือว่าไม่ผ่าน
- ไม่ผ่านการตรวจ → ถามซ้ำ 1 ครั้ง → ยังไม่ผ่าน → `failed` + "AI ตอบไม่ถูกรูปแบบ กดลองใหม่" **ไม่มีทางสำรอง**

### 5.4 Prompt
- คำสั่งระบบแยกจากข้อมูล ข้อความผู้แจ้งส่งเป็น JSON ใน `<data>` และบอกว่าห้ามทำตามคำสั่งในข้อมูล (ทำใน `ai.ts` แล้ว)
- ส่งให้ AI เฉพาะ `text`, `imageCaption`, `address`, `area`, `channel`, `reportedAt` (NFR3) ไม่ส่ง `lang` ให้ AI ตรวจภาษาเองจากข้อความ พิกัดใช้ในโค้ดขั้น 2 เท่านั้น
- รายการหมวดและระดับใส่ใน prompt จากไฟล์ข้อมูล ไม่เขียนตายตัว
- ร่าง prompt แต่ละขั้นในแชต Kiro (เกณฑ์ Kiro log 2.5)

### 5.5 การเก็บผล
- `data/store/state.json`: เรื่อง, ใบงาน, ความเชื่อมโยง, ผลถ้ายังไม่แก้, log ของขั้น, เวลาที่รันและชื่อโมเดล
- `data/store/baseline.json`: สำเนาหลัง `POST /api/reanalyze` เสร็จ ใช้กับ `POST /api/reset`
- ทั้งสองไฟล์เป็นผลของวันแข่งเท่านั้น ใส่ `data/store/` ใน `.gitignore` ไม่ commit

---

## 6. สิ่งที่ต้องตัดสินหรือรอ

| # | เรื่อง | ใคร |
|---|---|---|
| 1 | ✅ ไฟล์ข้อมูลพร้อมแล้วใน `TonHet/data/`: `A_fix_it_copilot.mock.json` (คัดลอกจาก repo ซ้อม), `import/bangna-multichannel.json` (30 เรื่อง + channel ลบ `expected`), `import/bangna-live.json` (LIVE-001–004), `import/weird.json`, `import/weird-broken.json` | บุ้ค (เสร็จ) |
| 1b | intent/requirements บอกว่าไฟล์นำเข้าสดมี 5 เรื่อง รวม LIVE-005 ภาษาพม่า แต่เอกสารชุด input เดโมมีแค่ 4 เรื่อง ขอข้อความ LIVE-005 | เต๋า |
| 2 | ย้ายหัวข้อ 3 และ 4 ไปเป็น `contracts/api.md` + `shared/types.ts` และทำ `contracts/fixtures/*.json` ให้คิว | เต๋า |
| 3 | โมเดลอ่านจาก env ตาม intent แล้ว (`AI_MODEL`=claude-opus-5-5, `AI_FAST_MODEL`=claude-haiku-5-5 ถ้าไม่ตั้งใช้ `AI_MODEL`) ยังไม่ได้ใส่ `AI_PRICE_*` ค่า AI เป็นเงินจึงเป็น `null` | เต๋า/บุ้ค |
| 4 | intent กำหนดเรียก AI ด้วย `@anthropic-ai/sdk` แต่ตอนนี้ `ai.ts` ใช้ `fetch` ตรง (ทำงานแล้ว) | เต๋า |
| 5 | ตัดสินแล้ว: เก็บ Google Maps และ `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` ไว้ แม้ intent ระบุว่า "ไม่ทำ: แผนที่" ควรแจ้งเต๋าให้แก้ intent ให้ตรง | บุ้ค (ตัดสินแล้ว) |
| 6 | ✅ ตัดสินแล้ว: `team` ใน `Fix` ให้ AI เลือกจาก `categories[].team` ในไฟล์ข้อมูล | บุ้ค (ตัดสินแล้ว) |
| 8 | v2 เพิ่ม `GET /api/meta`, `TicketSummary.location`, `TicketDetail.relatedTickets`, `ImportResult`, `TicketsResponse` และตัด `lang` ออกจากข้อมูลที่ส่งให้ AI ตาม NFR3 | เต๋า (ตรวจรอบ 11:45) |
| 7 | ปุ่มให้เจ้าหน้าที่แก้หมวด/เลื่อนระดับเอง (`by: "manual"`) intent ให้ทำถ้ามีเวลา ยังไม่อยู่ในสัญญานี้ | เต๋า |
