import { analyzeTickets } from "@/server/analyze";
import { ticketDetail } from "@/server/detail";
import { HttpError, errorResponse, handle } from "@/server/http";
import { assertNotBusy } from "@/server/jobs";
import { readStore } from "@/server/store";

// POST /api/tickets/{id}/reanalyze: หาต้นเหตุ ถ้ายังไม่แก้ เสนองานแก้ ของใบงานนี้ใหม่ (FR8.3)
// AI ไม่ตอบ = ผลเดิมไม่ถูกเขียนทับ ticket.error ถูกตั้ง แล้วคืน 503
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("tickets/reanalyze", async () => {
    const { id } = await params;
    assertNotBusy();
    if (!(await readStore()).tickets.some((t) => t.id === id)) throw new HttpError("NOT_FOUND", "ไม่พบใบงานนี้");
    const errors = await analyzeTickets([id]);
    if (errors.length) return errorResponse(errors[0]);
    return Response.json(ticketDetail(await readStore(), id));
  });
}
