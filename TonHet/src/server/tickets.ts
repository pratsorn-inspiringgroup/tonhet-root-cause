import "server-only";
import type { AnalysisStore, Complaint, Ticket } from "@/shared/types";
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

/** เรียงตามระดับจากเร่งด่วนมากไปน้อย แล้วตามจำนวนผู้แจ้งจากมากไปน้อย (api.md GET /api/tickets) */
export function sortTickets(list: Ticket[]): Ticket[] {
  return [...list].sort((a, b) => a.urgency - b.urgency || b.complaintIds.length - a.complaintIds.length || a.id.localeCompare(b.id));
}
