import "server-only";
import type { AnalysisStore, Complaint, MergeDecision, Ticket } from "@/shared/types";
import { centroid, channelCounts, nextId } from "./util";

// สร้างและอัปเดตใบงานจากเรื่องที่จัดหมวดแล้ว
// ขั้น 1: เรื่องร้องเรียนที่ยังไม่มีใบงาน = 1 ใบงานใหม่ (ขั้น 2 จะรวมเรื่องซ้ำ)

/** คำนวณช่องที่ได้จากเรื่องในใบงานใหม่: หมวด ระดับ ช่องทาง พิกัด */
export function refreshTicket(t: Ticket, complaints: Complaint[]): void {
  const members = complaints.filter((c) => t.complaintIds.includes(c.id));
  const classified = members.filter((c) => c.classification);
  if (classified.length) {
    t.urgency = Math.min(...classified.map((c) => c.classification!.urgency)) as Ticket["urgency"];
    // หมวดของใบงาน = หมวดที่พบมากที่สุดในใบงาน ถ้าเท่ากันใช้ของเรื่องแรก
    const count = new Map<string, number>();
    for (const c of classified) count.set(c.classification!.category, (count.get(c.classification!.category) ?? 0) + 1);
    let best = classified[0].classification!.category;
    for (const [k, v] of count) if (v > (count.get(best) ?? 0)) best = k as Ticket["category"];
    t.category = best;
  }
  t.channelCounts = channelCounts(members);
  t.location = centroid(members);
}

/** เปิดใบงานให้เรื่องร้องเรียนที่ยังไม่มีใบงาน คืนรหัสใบงานที่สร้างใหม่ */
export function openSingletonTickets(s: AnalysisStore, complaintIds: string[]): string[] {
  const created: string[] = [];
  for (const id of complaintIds) {
    const c = s.complaints.find((x) => x.id === id);
    if (!c?.classification?.isComplaint || c.ticketId) continue;
    const tid = nextId("T-", s.tickets.map((t) => t.id));
    const t: Ticket = {
      id: tid,
      category: c.classification.category,
      urgency: c.classification.urgency,
      complaintIds: [c.id],
      channelCounts: channelCounts([c]),
      location: centroid([c]),
      mergeDecisions: [],
      rootCause: null,
      impact: null,
      fixProposal: null,
      error: null,
    };
    s.tickets.push(t);
    c.ticketId = tid;
    created.push(tid);
  }
  return created;
}

/** ถ้าเรื่องเปลี่ยนเป็นไม่ใช่เรื่องร้องเรียน เอาออกจากใบงาน และลบใบงานที่ว่าง */
export function detachNonComplaints(s: AnalysisStore): void {
  for (const c of s.complaints) {
    if (c.ticketId && c.classification && !c.classification.isComplaint) {
      const t = s.tickets.find((x) => x.id === c.ticketId);
      if (t) t.complaintIds = t.complaintIds.filter((id) => id !== c.id);
      c.ticketId = null;
    }
  }
  s.tickets = s.tickets.filter((t) => t.complaintIds.length > 0);
}

/** เปลี่ยนรหัสใบงานที่ถูกรวมไปในทุกที่ที่อ้างถึง */
function remapTicketId(s: AnalysisStore, from: string, to: string): void {
  for (const l of s.links) {
    if (l.causeTicketId === from) l.causeTicketId = to;
    l.effectTicketIds = [...new Set(l.effectTicketIds.map((e) => (e === from ? to : e)))];
  }
  s.links = s.links.filter((l) => !l.effectTicketIds.includes(l.causeTicketId));
  for (const t of s.tickets) {
    if (t.impact?.kind === "items") {
      for (const it of t.impact.items) if (it.status === "ลามไปแล้ว" && it.existingTicketId === from) it.existingTicketId = to;
    }
  }
  for (const st of s.steps) if (st.ticketId === from) st.ticketId = to;
}

const idNum = (id: string) => Number(id.replace(/\D/g, "")) || 0;

/**
 * รวมใบงานตามผลตรวจเรื่องซ้ำ (FR2.3): คู่ที่ sameProblem = true ย้ายเรื่องไปใบงานที่เปิดก่อน
 * เก็บเหตุผลทุกคู่ไว้ในใบงานที่เกี่ยวข้อง คืนรหัสใบงานที่เปลี่ยน
 */
export function applyMergeDecisions(s: AnalysisStore, decisions: MergeDecision[]): Set<string> {
  const changed = new Set<string>();
  const ticketOf = (cid: string) => s.complaints.find((c) => c.id === cid)?.ticketId ?? null;

  for (const d of decisions) {
    const ta = ticketOf(d.pair[0]);
    const tb = ticketOf(d.pair[1]);
    if (!ta || !tb) continue;
    if (d.sameProblem && ta !== tb) {
      const [keepId, dropId] = idNum(ta) <= idNum(tb) ? [ta, tb] : [tb, ta];
      const keep = s.tickets.find((t) => t.id === keepId)!;
      const drop = s.tickets.find((t) => t.id === dropId)!;
      keep.complaintIds = [...keep.complaintIds, ...drop.complaintIds];
      keep.mergeDecisions = [...keep.mergeDecisions, ...drop.mergeDecisions];
      for (const c of s.complaints) if (c.ticketId === dropId) c.ticketId = keepId;
      s.tickets = s.tickets.filter((t) => t.id !== dropId);
      remapTicketId(s, dropId, keepId);
      changed.delete(dropId);
      changed.add(keepId);
    }
    const now = [ticketOf(d.pair[0]), ticketOf(d.pair[1])];
    for (const tid of new Set(now)) {
      const t = s.tickets.find((x) => x.id === tid);
      if (t && !t.mergeDecisions.some((m) => m.pair.join("|") === d.pair.join("|"))) t.mergeDecisions.push(d);
      if (tid) changed.add(tid);
    }
  }
  for (const t of s.tickets) if (changed.has(t.id)) refreshTicket(t, s.complaints);
  return changed;
}

/** เรียงตามระดับจากเร่งด่วนมากไปน้อย แล้วตามจำนวนผู้แจ้งจากมากไปน้อย (api.md GET /api/tickets) */
export function sortTickets(list: Ticket[]): Ticket[] {
  return [...list].sort((a, b) => a.urgency - b.urgency || b.complaintIds.length - a.complaintIds.length || a.id.localeCompare(b.id));
}
