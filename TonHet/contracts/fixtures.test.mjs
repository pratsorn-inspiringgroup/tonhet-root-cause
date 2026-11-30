// test โครงสร้างของ fixtures ตามกติกาใน contracts/api.md
// รันด้วย: node --test TonHet/contracts/fixtures.test.mjs

import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const contractsDir = dirname(fileURLToPath(import.meta.url));
const fixturesDir = join(contractsDir, "fixtures");

// ประกอบคำจากชิ้นส่วน เพื่อไม่ให้ไฟล์ test นี้มีคำต้องห้ามอยู่เอง
const FORBIDDEN_KEYS = ["expe" + "cted", "rootCause" + "Links"];
const FORBIDDEN_ID_PREFIXES = ["RPT" + "-", "LIVE" + "-"];

const REQUIRED_FIELDS = ["id", "channel", "text", "reportedAt"];
const OPTIONAL_FIELDS = ["lang", "address", "lat", "lng", "imageCaption", "area"];
const CHANNELS = ["traffy", "line", "phone", "walk-in"];
const ISO_WITH_BANGKOK_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?\+07:00$/;

function readFixtureTexts() {
  return readdirSync(fixturesDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => ({ name, text: readFileSync(join(fixturesDir, name), "utf8") }));
}

function readFixtures() {
  return readFixtureTexts().map(({ name, text }) => ({ name, data: JSON.parse(text) }));
}

/** เดินทุก object ใน JSON แล้วเรียก visit(object, path) */
function walkObjects(value, visit, path = "$") {
  if (Array.isArray(value)) {
    value.forEach((item, i) => walkObjects(item, visit, `${path}[${i}]`));
    return;
  }
  if (value !== null && typeof value === "object") {
    visit(value, path);
    for (const [key, child] of Object.entries(value)) walkObjects(child, visit, `${path}.${key}`);
  }
}

/** รหัสใบงานทั้งหมดที่ปรากฏเป็นใบงานใน fixture เดียวกัน */
function ticketIdsIn(data) {
  const ids = new Set();
  walkObjects(data, (obj) => {
    if (typeof obj.id === "string" && Array.isArray(obj.complaintIds)) ids.add(obj.id);
  });
  return ids;
}

test("(1) endpoint ทุกตัวใน api.md มีไฟล์ fixture", () => {
  const apiMd = readFileSync(join(contractsDir, "api.md"), "utf8");
  const sections = apiMd.split(/^### /m).slice(1);
  const endpoints = sections.filter((s) => /^(GET|POST|PUT|PATCH|DELETE) \/api\//.test(s));
  assert.equal(endpoints.length, 11, "api.md ต้องมี endpoint 11 ตัว");
  for (const section of endpoints) {
    const title = section.split("\n")[0].trim();
    const match = section.match(/\*\*Fixture:\*\* `fixtures\/([^`]+\.json)`/);
    assert.ok(match, `${title} ไม่มีบรรทัด Fixture`);
    assert.ok(existsSync(join(fixturesDir, match[1])), `${title}: ไม่พบไฟล์ fixtures/${match[1]}`);
  }
});

test("(2) fixture ไม่มี key หรือคำของเฉลย", () => {
  for (const { name, text } of readFixtureTexts()) {
    for (const word of FORBIDDEN_KEYS) {
      assert.ok(!text.includes(word), `${name} มีคำต้องห้าม`);
    }
  }
  for (const { name, data } of readFixtures()) {
    walkObjects(data, (obj, path) => {
      for (const word of FORBIDDEN_KEYS) {
        assert.ok(!Object.hasOwn(obj, word), `${name} ${path} มี key ต้องห้าม`);
      }
    });
  }
});

test("(3) fixture ไม่มีรหัสเรื่องจริง และรหัสเรื่องใช้ FX- ทั้งหมด", () => {
  for (const { name, text } of readFixtureTexts()) {
    for (const prefix of FORBIDDEN_ID_PREFIXES) {
      assert.ok(!text.includes(prefix), `${name} มีรหัสที่ขึ้นต้นด้วย ${prefix}`);
    }
  }
  const sample = JSON.parse(readFileSync(join(fixturesDir, "sample-import.json"), "utf8"));
  for (const item of sample) assert.match(item.id, /^FX-/, `รหัส ${item.id} ไม่ขึ้นต้นด้วย FX-`);
});

test("(4) sample-import.json มีฟิลด์บังคับครบ และมีแค่ฟิลด์ที่อนุญาต", () => {
  const sample = JSON.parse(readFileSync(join(fixturesDir, "sample-import.json"), "utf8"));
  assert.ok(Array.isArray(sample) && sample.length > 0, "ต้องเป็น array ที่ไม่ว่าง");
  const allowed = new Set([...REQUIRED_FIELDS, ...OPTIONAL_FIELDS]);
  for (const item of sample) {
    for (const field of REQUIRED_FIELDS) {
      assert.ok(typeof item[field] === "string" && item[field] !== "", `${item.id} ขาด ${field}`);
    }
    for (const key of Object.keys(item)) assert.ok(allowed.has(key), `${item.id} มีฟิลด์ ${key} ที่ไม่อนุญาต`);
    assert.ok(CHANNELS.includes(item.channel), `${item.id} channel ไม่ถูกต้อง`);
    assert.match(item.reportedAt, ISO_WITH_BANGKOK_OFFSET, `${item.id} reportedAt ไม่ใช่ ISO 8601 +07:00`);
    assert.equal("lat" in item, "lng" in item, `${item.id} ต้องมี lat และ lng คู่กัน`);
  }
});

test("(5) ผลถ้ายังไม่แก้ไม่เกิน 3 ข้อ และทุกข้อที่ลามไปแล้วมี existingTicketId ที่มีอยู่จริง", () => {
  let checked = 0;
  for (const { name, data } of readFixtures()) {
    const ticketIds = ticketIdsIn(data);
    walkObjects(data, (obj, path) => {
      if (!("suggestEscalation" in obj)) return;
      checked++;
      if (obj.kind === "insufficient") {
        assert.equal(obj.message, "ข้อมูลไม่พอ", `${name} ${path}`);
        return;
      }
      assert.equal(obj.kind, "items", `${name} ${path} kind ไม่ถูกต้อง`);
      assert.ok(obj.items.length <= 3, `${name} ${path} มีเกิน 3 ข้อ`);
      for (const item of obj.items) {
        if (item.status === "ลามไปแล้ว") {
          assert.ok(item.existingTicketId, `${name} ${path} ข้อที่ลามไปแล้วไม่มี existingTicketId`);
          assert.ok(ticketIds.has(item.existingTicketId), `${name} ${path} อ้างใบงาน ${item.existingTicketId} ที่ไม่มี`);
        } else {
          assert.equal(item.status, "อาจลามต่อ", `${name} ${path} status ไม่ถูกต้อง`);
          assert.ok(!("existingTicketId" in item), `${name} ${path} ข้อที่อาจลามต่อห้ามมี existingTicketId`);
        }
      }
    });
  }
  assert.ok(checked > 0, "ไม่พบผลถ้ายังไม่แก้ใน fixture เลย");
});

test("(6) ทุกเรื่องที่จัดหมวดแล้วมี summaryTh", () => {
  let checked = 0;
  for (const { name, data } of readFixtures()) {
    walkObjects(data, (obj, path) => {
      if (!("classification" in obj) || obj.classification === null) return;
      checked++;
      const summary = obj.classification.summaryTh;
      assert.ok(typeof summary === "string" && summary.trim() !== "", `${name} ${path} ไม่มี summaryTh`);
      assert.match(summary, /[\u0E00-\u0E7F]/, `${name} ${path} summaryTh ไม่ใช่ภาษาไทย`);
    });
  }
  assert.ok(checked > 0, "ไม่พบเรื่องที่จัดหมวดแล้วใน fixture เลย");
});
