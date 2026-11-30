import "server-only";
import { readFile } from "node:fs/promises";
import type { AnalysisStore, EvalResult } from "@/shared/types";
import { MOCK_FILE } from "@/server/config";
import { HttpError } from "@/server/http";
import { storeMeta } from "@/server/util";

// วัดผลเทียบเฉลยของหน้า /eval (FR6.1-FR6.3)
// ไฟล์นี้กับ route.ts ข้างกันเป็นโค้ดเดียวฝั่ง server ที่อ่านส่วน expected ของไฟล์ข้อมูล
// อ่านแล้วคืนแค่ตัวเลข ไม่เขียนอะไรกลับลงที่เก็บผล และไม่มีโค้ดใน pipeline import ไฟล์นี้

interface ExpectedGroup {
  id: string;
  complaintIds: string[];
}
interface ExpectedLink {
  from: string;
  to: string;
}
interface ExpectedPart {
  groups: ExpectedGroup[];
  tickets: number;
  rootCauseLinks: ExpectedLink[];
}

async function loadExpected(): Promise<{ expected: ExpectedPart; seedIds: Set<string> }> {
  let raw: string;
  try {
    raw = await readFile(MOCK_FILE, "utf8");
  } catch {
    throw new HttpError("DATA_FILE_MISSING");
  }
  const j = JSON.parse(raw) as { expected: ExpectedPart; complaints: { id: string }[] };
  return { expected: j.expected, seedIds: new Set(j.complaints.map((c) => c.id)) };
}

const key = (ids: Iterable<string>) => [...ids].sort().join("|");

export async function score(s: AnalysisStore): Promise<EvalResult> {
  const { expected, seedIds } = await loadExpected();

  // นับเฉพาะ 30 เรื่องตั้งต้น เรื่องที่นำเข้าสดไม่นับ (FR6.2)
  const seedOf = (complaintIds: string[]) => complaintIds.filter((id) => seedIds.has(id));
  const systemTickets = s.tickets.map((t) => ({ id: t.id, seeds: seedOf(t.complaintIds) })).filter((t) => t.seeds.length > 0);

  // 1. กลุ่มเรื่องซ้ำที่ตรง: ใบงานของระบบมีเรื่องตั้งต้นชุดเดียวกับกลุ่มในเฉลยพอดี
  const systemSets = new Set(systemTickets.map((t) => key(t.seeds)));
  const dupMatched = expected.groups.filter((g) => systemSets.has(key(g.complaintIds))).length;

  // 3. ต้นเหตุ: แปลง from/to ของเฉลย (รหัสกลุ่มหรือรหัสเรื่อง) เป็นชุดเรื่อง
  const resolve = (ref: string) => expected.groups.find((g) => g.id === ref)?.complaintIds ?? [ref];
  const ticketOf = (cid: string) => systemTickets.find((t) => t.seeds.includes(cid))?.id ?? null;
  const systemPairs = new Set<string>();
  for (const l of s.links) {
    const cause = systemTickets.find((t) => t.id === l.causeTicketId);
    if (!cause) continue;
    for (const e of l.effectTicketIds) if (systemTickets.some((t) => t.id === e)) systemPairs.add(`${l.causeTicketId}>${e}`);
  }
  const matchedPairs = new Set<string>();
  let rcMatched = 0;
  for (const link of expected.rootCauseLinks) {
    const causes = new Set(resolve(link.from).map(ticketOf).filter((x): x is string => Boolean(x)));
    const effects = new Set(resolve(link.to).map(ticketOf).filter((x): x is string => Boolean(x)));
    const hit = [...systemPairs].find((p) => {
      const [c, e] = p.split(">");
      return causes.has(c) && effects.has(e);
    });
    if (hit) {
      rcMatched += 1;
      matchedPairs.add(hit);
    }
  }

  return {
    duplicateGroups: { matched: dupMatched, target: 6 },
    tickets: { actual: systemTickets.length, target: 19 },
    rootCause: { matched: rcMatched, target: 2, extra: [...systemPairs].filter((p) => !matchedPairs.has(p)).length },
    meta: storeMeta(s),
  };
}

/** จำนวนเป้าที่ประกาศไว้ใน types ต้องตรงกับไฟล์ข้อมูล ถ้าไม่ตรงให้ log เตือน */
export async function checkTargets(): Promise<void> {
  const { expected } = await loadExpected();
  if (expected.groups.length !== 6 || expected.tickets !== 19 || expected.rootCauseLinks.length !== 2) {
    console.warn("[eval] จำนวนเป้าในไฟล์ข้อมูลไม่ตรงกับ EvalResult", expected.groups.length, expected.tickets, expected.rootCauseLinks.length);
  }
}
