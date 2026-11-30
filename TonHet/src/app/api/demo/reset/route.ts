import type { DemoResetResponse } from "@/shared/types";
import { handle } from "@/server/http";
import { resetDemo } from "@/server/jobs";
import { storeMeta } from "@/server/util";

// POST /api/demo/reset: กลับไปที่ผลวิเคราะห์ชุดตั้งต้น ไม่เรียก AI (FR4.2)
export async function POST() {
  return handle("demo/reset", async () => {
    const s = await resetDemo();
    const body: DemoResetResponse = { ok: true, meta: storeMeta(s), ticketCount: s.tickets.length, complaintCount: s.complaints.length };
    return Response.json(body);
  });
}
