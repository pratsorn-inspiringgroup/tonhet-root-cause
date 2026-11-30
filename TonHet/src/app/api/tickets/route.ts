import type { TicketsResponse } from "@/shared/types";
import { handle } from "@/server/http";
import { readStore } from "@/server/store";
import { sortTickets } from "@/server/tickets";
import { costSummary, storeMeta } from "@/server/util";

// GET /api/tickets: รายการใบงานของหน้า / อ่านจากที่เก็บผล ไม่เรียก AI (FR4.1, FR8.1)
export async function GET() {
  return handle("tickets", async () => {
    const s = await readStore();
    const body: TicketsResponse = {
      ok: true,
      tickets: sortTickets(s.tickets),
      pending: s.complaints.filter((c) => c.status === "pending"),
      meta: storeMeta(s),
      cost: costSummary(s.steps, s.complaints.length),
    };
    return Response.json(body);
  });
}
