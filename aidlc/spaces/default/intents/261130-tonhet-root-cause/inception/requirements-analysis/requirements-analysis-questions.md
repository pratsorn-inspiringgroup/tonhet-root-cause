# คำถาม Requirements Analysis: ต้นเหตุ (TonHet)

intent.md ที่ผู้ใช้อ้างถึงกำหนด requirement ไว้ละเอียดแล้ว (หน้าจอ, AI pipeline 6 ขั้น, รูปแบบไฟล์นำเข้า, รูปแบบผลต้นเหตุและผลถ้าไม่แก้, NFR, Inclusive Design) คำถามด้านล่างถามเฉพาะจุดที่ขัดกันหรือยังไม่ชัด

## Q1. [นักพัฒนา] โค้ดที่ทีมดันขึ้น main แล้วใน `TonHet/` ขัดกับ intent.md ให้ยึดอะไร

ใน `origin/main` มีโค้ดใน `TonHet/` ที่ต่างจาก intent.md หลายจุด: ใช้ Tailwind 4 และ `@vis.gl/react-google-maps` (intent.md: ไม่เพิ่ม UI library และไม่ทำแผนที่), มี PWA, `src/server/ai.ts` ฝังชื่อโมเดล `claude-sonnet-5-5` / `claude-haiku-5-5` ในโค้ด (intent.md: อ่าน `AI_MODEL` / `AI_FAST_MODEL` จาก `.env.local` โมเดลหลัก claude-opus-5-5), เรียก API ด้วย `fetch` เอง (intent.md: `@anthropic-ai/sdk`), และโค้ดอยู่ในโฟลเดอร์ย่อย `TonHet/` (intent.md: `src/` ที่ราก)

A. ยึด intent.md เป็นหลัก requirement เขียนตาม intent.md และบันทึกจุดที่โค้ดใน `TonHet/` ต้องแก้ให้ตรง
B. ยึดโค้ดใน `TonHet/` และแก้ requirement ให้ตรงกับโค้ด
C. ผสม: ยึด intent.md แต่ยอมรับบางอย่างจากโค้ด (บอกว่าข้อไหน)
X. Other (please specify)

[Answer]: C **Mode:** chat (ผู้ใช้ตอบ: "C เรื่อง model ที่ใช้ code จะปรับตาม intent แต่ google map ยังต้องมีอยู่")

## Q2. [เจ้าของผลิตภัณฑ์] เกณฑ์ผ่านของ "ทุกช่องทางนับเท่ากัน" ต่อจากเรื่องภาษาพม่า

ผลตรวจขั้นก่อน (R-08) ชี้ว่ามีเกณฑ์ผ่านเฉพาะเรื่องภาษาพม่า ยังไม่มีเกณฑ์สำหรับเรื่องที่โทรหรือเดินมาแจ้ง

A. ผ่านเมื่อมีใบงานอย่างน้อย 1 ใบที่รวมเรื่องจาก Traffy กับโทรศัพท์หรือเดินมาแจ้ง และใบงานแสดงจำนวนผู้แจ้งแยกตามช่องทางเป็นชื่อไทย (Traffy, LINE, โทรศัพท์, เดินมาแจ้ง)
B. ใช้แค่เกณฑ์ภาษาพม่าพอ
C. Not yet defined
X. Other (please specify)

[Answer]: A **Mode:** chat

## Q3. [เจ้าของผลิตภัณฑ์] หลังอนุมัติ requirements จะทำอะไรต่อ

intent.md บอกว่าหลังอนุมัติ requirements ให้สร้าง `contracts/api.md`, `shared/types.ts`, `contracts/fixtures/*.json`, `TASKS.md` แล้วหยุด ไม่เข้า Construction แต่ขั้นถัดไปในแผน poc คือ Code Generation

A. ตาม intent.md: หลังอนุมัติ ผมสร้างไฟล์ 4 ชุดนั้นแล้วพักงานไว้ก่อนเข้า Code Generation
B. ไปต่อ Code Generation เลย (สร้างไฟล์ 4 ชุดเป็นส่วนแรกของโค้ด)
X. Other (please specify)

[Answer]: A **Mode:** chat

## Q4. [นักพัฒนา] ไฟล์ข้อมูลจำลองอยู่ที่ไหน

intent.md อ้าง `data/A_fix_it_copilot.mock.json` และ `data/import/*.json` (`bangna-multichannel.json`, `bangna-live.json`, `weird.json`) แต่ในโปรเจกต์ตอนนี้ยังไม่มีโฟลเดอร์ `data/`

A. จะนำไฟล์มาวางที่ `data/` ที่รากโปรเจกต์ทีหลัง requirement อ้างตามชื่อใน intent.md ได้เลย
B. จะวางไว้ใน `TonHet/data/`
C. ยังไม่มีไฟล์ ต้องสร้างใหม่
X. Other (please specify)

[Answer]: A **Mode:** chat

## Q5. [นักพัฒนา] ส่วนอื่นของโค้ดใน `TonHet/` ที่ Q1 ยังไม่ได้พูดถึง

คำถามต่อจาก Q1: คำตอบครอบคลุมเรื่องโมเดล (ปรับตาม intent.md) และ Google Maps (เก็บไว้) แต่ยังมี Tailwind, PWA, การเรียก API ด้วย `fetch` แทน `@anthropic-ai/sdk` และโฟลเดอร์ `TonHet/` แทน `src/` ที่ราก

A. เก็บตามโค้ดทั้งหมด: Tailwind, PWA, `fetch` และโฟลเดอร์ `TonHet/` (แก้ requirement ให้ตรงกับโค้ด)
B. ยึด intent.md ทั้งหมด: เอา Tailwind และ PWA ออก, เปลี่ยนไปใช้ `@anthropic-ai/sdk`, ย้ายโค้ดมา `src/` ที่ราก
C. เก็บ Tailwind และโฟลเดอร์ `TonHet/` แต่เอา PWA ออก และใช้ `fetch` ต่อ
X. Other (please specify)

[Answer]: A **Mode:** chat

## Q6. [เจ้าของผลิตภัณฑ์] Google Maps ใช้ทำอะไรบนหน้าจอ

คำถามต่อจาก Q1: intent.md เขียนว่าไม่ทำแผนที่ และระบบเชื่อมแค่ Anthropic API ตัวเดียว การเก็บ Google Maps จึงต้องกำหนดว่าแผนที่อยู่หน้าไหน แสดงอะไร และถ้าไม่มี Google Maps key หรือเน็ตล่มจะเป็นอย่างไร

A. หน้า `/tickets/[id]` แสดงหมุดตำแหน่งของเรื่องที่รวมเข้ามาและใบงานที่โยงกันด้วยต้นเหตุ ถ้าไม่มี key หรือโหลดไม่ได้ ให้ซ่อนแผนที่และแสดงข้อความ ส่วนอื่นของหน้ายังใช้ได้
B. หน้า `/` แสดงหมุดของทุกใบงาน และหน้า `/tickets/[id]` แสดงหมุดของใบงานนั้น ถ้าโหลดไม่ได้ให้ซ่อนแผนที่
C. เป็นของเสริม ทำถ้ามีเวลา ตัดได้ก่อน `/developers`
X. Other (please specify)

[Answer]: A **Mode:** chat
