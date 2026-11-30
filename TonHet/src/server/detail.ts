import "server-only";
import type { AnalysisStore, PipelineStep, TicketDetailResponse } from "@/shared/types";
import { HttpError } from "./http";
import { costSummary, storeMeta } from "./util";

const ORDER: PipelineStep[] = ["classify", "retrieve", "verify", "rootCause", "impact", "generate"];

/** ข้อมูลหน้า /tickets/[id] อ่านจากที่เก็บผล ไม่เรียก AI (api.md GET /api/tickets/{id}) */
export function ticketDetail(s: AnalysisStore, id: string): TicketDetailResponse {
  const ticket = s.tickets.find((t) => t.id === id);
  if (!ticket) throw new HttpError("NOT_FOUND", "ไม่พบใบงานนี้");
  const complaints = s.complaints.filter((c) => ticket.complaintIds.includes(c.id));
  const links = s.links.filter((l) => l.causeTicketId === id || l.effectTicketIds.includes(id));

  const relatedIds = new Set<string>();
  for (const l of links) for (const t of [l.causeTicketId, ...l.effectTicketIds]) relatedIds.add(t);
  if (ticket.impact?.kind === "items") for (const it of ticket.impact.items) if (it.status === "ลามไปแล้ว") relatedIds.add(it.existingTicketId);
  relatedIds.delete(id);
  const relatedTickets = s.tickets.filter((t) => relatedIds.has(t.id));

  // บันทึกของใบงานนี้ ของเรื่องในใบงาน และขั้นหาต้นเหตุ/เสนองานแก้ของต้นเหตุที่โยงมาที่ใบงานนี้
  const causeIds = new Set(links.map((l) => l.causeTicketId));
  const steps = s.steps
    .filter(
      (st) =>
        st.ticketId === id ||
        (st.complaintId !== null && ticket.complaintIds.includes(st.complaintId)) ||
        (st.ticketId !== null && causeIds.has(st.ticketId) && (st.step === "rootCause" || st.step === "generate")),
    )
    .map((st, i) => ({ st, i }))
    .sort((a, b) => ORDER.indexOf(a.st.step) - ORDER.indexOf(b.st.step) || a.i - b.i)
    .map((x) => x.st);

  const mine = s.steps.filter((st) => st.ticketId === id || (st.complaintId !== null && ticket.complaintIds.includes(st.complaintId)));
  return {
    ok: true,
    ticket,
    complaints,
    links,
    relatedTickets,
    steps,
    cost: costSummary(mine, complaints.length),
    meta: storeMeta(s),
  };
}
