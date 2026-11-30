import "server-only";
import type { AiErrorCode, AnalysisStore, EvidenceRef, ImpactResult, RootCauseLink, StepLog } from "@/shared/types";
import { AiError, type AiUsage } from "./ai";
import { MAX_CONCURRENCY, CAUSE_RADIUS_M, CAUSE_WINDOW_DAYS } from "./config";
import { loadReference } from "./data";
import { proposeFix, readyToDispatch } from "./pipeline/generate";
import { assessImpact } from "./pipeline/impact";
import { causeCandidates, type CauseCandidate } from "./pipeline/retrieve";
import { judgeRootCause, type RootCauseAnswer } from "./pipeline/root-cause";
import { readStore, updateStore } from "./store";
import { mapLimit, nextId } from "./util";

// ขั้น 4-6 ของใบงานที่เปลี่ยน (FR2.4-FR2.7): หาต้นเหตุ + ถ้ายังไม่แก้ รันพร้อมกัน แล้วเสนองานแก้
// AI ไม่ตอบ = ไม่เขียนทับผลเดิม ตั้ง ticket.error (api.md POST /api/tickets/{id}/reanalyze)

type Outcome<T> = { ok: true; value: T; usage: AiUsage } | { ok: false; code: AiErrorCode; usage: AiUsage | null };

async function attempt<T>(label: string, fn: () => Promise<{ v: T; usage: AiUsage }>): Promise<Outcome<T>> {
  try {
    const { v, usage } = await fn();
    return { ok: true, value: v, usage };
  } catch (e) {
    if (e instanceof AiError) {
      console.error(`[${label}]`, e.code, e.detail ?? "");
      return { ok: false, code: e.code, usage: e.usage };
    }
    console.error(`[${label}]`, e);
    return { ok: false, code: "AI_UNAVAILABLE", usage: null };
  }
}

const sameSet = (a: string[], b: string[]) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

function stepOf(step: StepLog["step"], ticketId: string, o: Outcome<unknown>, resultTh: string, extra: Partial<StepLog> = {}): StepLog {
  return {
    step,
    ticketId,
    complaintId: null,
    ms: o.usage?.ms ?? 0,
    inputTokens: o.usage?.inputTokens ?? null,
    outputTokens: o.usage?.outputTokens ?? null,
    resultTh,
    error: o.ok ? null : o.code,
    ...extra,
  };
}

/** หาต้นเหตุ ถ้ายังไม่แก้ และเสนองานแก้ ของใบงานที่เปลี่ยน คืน code ของความล้มเหลว (ว่าง = สำเร็จทั้งหมด) */
export async function analyzeTickets(changedIds: Iterable<string>): Promise<AiErrorCode[]> {
  const ref = await loadReference();
  const changed = new Set(changedIds);
  const errors: AiErrorCode[] = [];
  const snap = await readStore();
  if (!changed.size) return errors;

  // ขั้น 2 ส่วนต้นเหตุ (โค้ด)
  const t0 = Date.now();
  const cands = causeCandidates(snap, ref, changed);
  const retrieveMs = Date.now() - t0;
  const targets = new Set<string>([...changed, ...cands.flatMap((c) => [c.causeTicketId, ...c.effectTicketIds])]);
  const tickets = snap.tickets.filter((t) => targets.has(t.id));

  // ขั้น 4 + 5 พร้อมกัน ไม่เกิน 4 การเรียก
  const rc = new Map<CauseCandidate, Outcome<RootCauseAnswer>>();
  const im = new Map<string, Outcome<ImpactResult>>();
  const tasks: (() => Promise<void>)[] = [
    ...cands.map((c) => async () => {
      rc.set(c, await attempt("rootCause", async () => {
        const r = await judgeRootCause(snap, ref, c);
        return { v: r.answer, usage: r.usage };
      }));
    }),
    ...tickets.map((t) => async () => {
      im.set(t.id, await attempt("impact", async () => {
        const r = await assessImpact(snap, ref, t);
        return { v: r.result, usage: r.usage };
      }));
    }),
  ];
  await mapLimit(tasks, MAX_CONCURRENCY, (f) => f());

  const failedTickets = new Map<string, AiErrorCode>();
  const causesWithLinks = new Set<string>();

  await updateStore((s: AnalysisStore) => {
    // retrieve log ของใบงานที่เปลี่ยน
    for (const id of changed) {
      const n = cands.filter((c) => c.causeTicketId === id || c.effectTicketIds.includes(id)).length;
      s.steps.push({
        step: "retrieve", ticketId: id, complaintId: null, ms: retrieveMs, inputTokens: null, outputTokens: null, error: null,
        resultTh: n ? `พบชุดใบงานที่อาจเป็นต้นเหตุหรือผล ${n} ชุด (ไม่เกิน ${CAUSE_RADIUS_M} ม. ภายใน ${CAUSE_WINDOW_DAYS} วัน) ส่งให้ AI ตัดสิน` : "ไม่พบใบงานใกล้เคียงที่อาจเป็นต้นเหตุหรือผล",
      });
    }

    const insufficientFor = new Set<string>();
    for (const [c, o] of rc) {
      const involved = [c.causeTicketId, ...c.effectTicketIds];
      if (!o.ok) {
        for (const id of involved) failedTickets.set(id, o.code);
        errors.push(o.code);
        s.steps.push(stepOf("rootCause", c.causeTicketId, o, "AI ไม่ตอบ ผลต้นเหตุเดิมยังอยู่"));
        continue;
      }
      // ลบความเชื่อมโยงเดิมของต้นเหตุนี้ที่ AI เพิ่งตัดสินใหม่
      const old = s.links.filter((l) => l.causeTicketId === c.causeTicketId && l.effectTicketIds.every((e) => c.effectTicketIds.includes(e)));
      s.links = s.links.filter((l) => !old.includes(l));

      const a = o.value;
      if (a.decision !== "linked") {
        if (a.decision === "insufficient") for (const id of involved) insufficientFor.add(id);
        s.steps.push(stepOf("rootCause", c.causeTicketId, o, a.decision === "insufficient" ? `หลักฐานไม่พอ: ${a.reason}` : `ไม่เกี่ยวกัน: ${a.reason}`, { evidencePassed: 0, evidenceDropped: 0 }));
        continue;
      }

      // FR3.1: ใบงานต้องมีจริง หลักฐานต้องมีจริงและอยู่ในใบงานที่อ้าง channel/reportedAt เอาจากที่เก็บ
      const cause = s.tickets.find((t) => t.id === c.causeTicketId);
      const effectIds = a.effectTicketIds.filter((id) => s.tickets.some((t) => t.id === id));
      const allowed = new Set([...(cause?.complaintIds ?? []), ...effectIds.flatMap((id) => s.tickets.find((t) => t.id === id)!.complaintIds)]);
      const evidence: EvidenceRef[] = [];
      let dropped = 0;
      for (const cid of new Set(a.evidence)) {
        const comp = s.complaints.find((x) => x.id === cid);
        if (comp && allowed.has(cid)) evidence.push({ complaintId: cid, channel: comp.channel, reportedAt: comp.reportedAt });
        else dropped += 1;
      }
      if (!cause || !effectIds.length || !evidence.length) {
        s.steps.push(stepOf("rootCause", c.causeTicketId, o, "AI เสนอความเชื่อมโยง แต่หลักฐานไม่ผ่านการเช็ก จึงทิ้งความเชื่อมโยงนี้", { evidencePassed: evidence.length, evidenceDropped: dropped }));
        continue;
      }
      const prev = old.find((l) => sameSet(l.effectTicketIds, effectIds));
      const link: RootCauseLink = {
        id: prev?.id ?? nextId("L-", s.links.map((l) => l.id).concat(old.map((l) => l.id))),
        causeTicketId: c.causeTicketId,
        effectTicketIds: effectIds,
        cause: a.cause,
        evidence,
        confidence: a.confidence,
        fix: a.fix,
        review: prev?.review ?? "pending",
        reviewedAt: prev?.reviewedAt ?? null,
      };
      s.links.push(link);
      causesWithLinks.add(c.causeTicketId);
      s.steps.push(stepOf("rootCause", c.causeTicketId, o, `${a.cause} (ความมั่นใจ${a.confidence}) หลักฐานผ่าน ${evidence.length} ตัด ${dropped}`, { evidencePassed: evidence.length, evidenceDropped: dropped }));
    }

    for (const t of s.tickets) {
      if (!targets.has(t.id)) continue;
      // ผลต้นเหตุของใบงาน: ถ้า AI ไม่ตอบในชุดที่เกี่ยว และไม่มีชุดอื่นสำเร็จ เก็บผลเดิมไว้
      const anyOk = [...rc].some(([c, o]) => o.ok && (c.causeTicketId === t.id || c.effectTicketIds.includes(t.id)));
      const anyFail = failedTickets.has(t.id);
      if (!anyFail || anyOk) {
        const linkIds = s.links.filter((l) => l.causeTicketId === t.id || l.effectTicketIds.includes(t.id)).map((l) => l.id);
        t.rootCause = !linkIds.length && insufficientFor.has(t.id) ? { kind: "insufficient", message: "หลักฐานไม่พอ" } : { kind: "links", linkIds };
      }
      const io = im.get(t.id);
      if (io?.ok) {
        t.impact = io.value;
        const r = io.value;
        s.steps.push(stepOf("impact", t.id, io, r.kind === "insufficient" ? "ข้อมูลไม่พอ" : `ลามไปแล้ว ${r.items.filter((i) => i.status === "ลามไปแล้ว").length} ข้อ อาจลามต่อ ${r.items.filter((i) => i.status === "อาจลามต่อ").length} ข้อ${r.suggestEscalation ? " ควรพิจารณาเลื่อนระดับ" : ""}`));
      } else if (io && !io.ok) {
        failedTickets.set(t.id, io.code);
        errors.push(io.code);
        s.steps.push(stepOf("impact", t.id, io, "AI ไม่ตอบ ผลถ้ายังไม่แก้เดิมยังอยู่"));
      }
    }
  });

  // ขั้น 6 เสนองานแก้ ของใบงานต้นเหตุที่มีความเชื่อมโยง
  const after = await readStore();
  const causeIds = [...new Set(after.links.map((l) => l.causeTicketId))].filter((id) => targets.has(id) || causesWithLinks.has(id));
  const gen = new Map<string, Outcome<Awaited<ReturnType<typeof proposeFix>>["proposal"]>>();
  await mapLimit(causeIds, MAX_CONCURRENCY, async (id) => {
    const t = after.tickets.find((x) => x.id === id);
    if (!t) return;
    const links = after.links.filter((l) => l.causeTicketId === id);
    gen.set(id, await attempt("generate", async () => {
      const r = await proposeFix(after, ref, t, links);
      return { v: r.proposal, usage: r.usage };
    }));
  });

  await updateStore((s) => {
    for (const t of s.tickets) {
      if (!targets.has(t.id)) continue;
      const hasLinks = s.links.some((l) => l.causeTicketId === t.id);
      const g = gen.get(t.id);
      if (!hasLinks) t.fixProposal = null;
      else if (g?.ok) {
        t.fixProposal = { ...g.value, readyToDispatch: readyToDispatch(g.value.linkIds, s.links) };
        s.steps.push(stepOf("generate", t.id, g, `${g.value.task} (${g.value.team} ลำดับ ${g.value.priority})`));
      } else if (g && !g.ok) {
        failedTickets.set(t.id, g.code);
        errors.push(g.code);
        s.steps.push(stepOf("generate", t.id, g, "AI ไม่ตอบ งานแก้เดิมยังอยู่"));
      }
      t.error = failedTickets.get(t.id) ?? null;
    }
  });

  return errors;
}

/** คำนวณ readyToDispatch ของทุกงานแก้ใหม่ หลังเจ้าหน้าที่กดยืนยันหรือไม่ใช่ (FR5.6) */
export function refreshDispatch(s: AnalysisStore): void {
  for (const t of s.tickets) if (t.fixProposal) t.fixProposal.readyToDispatch = readyToDispatch(t.fixProposal.linkIds, s.links);
}
