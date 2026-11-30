import { ticketDetail } from "@/server/detail";
import { handle } from "@/server/http";
import { readStore } from "@/server/store";

// GET /api/tickets/{id}: ข้อมูลหน้า /tickets/[id] อ่านจากที่เก็บผล ไม่เรียก AI (FR5, FR8.1)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle("tickets/id", async () => {
    const { id } = await params;
    return Response.json(ticketDetail(await readStore(), id));
  });
}
