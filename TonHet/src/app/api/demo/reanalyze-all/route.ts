import type { ReanalyzeAllResponse } from "@/shared/types";
import { HttpError, handle, readJsonBody } from "@/server/http";
import { startReanalyzeAll } from "@/server/jobs";

// POST /api/demo/reanalyze-all: วิเคราะห์ทุกเรื่องใหม่ด้วย AI ต้องส่ง confirm: true (FR4.3)
export async function POST(req: Request) {
  return handle("demo/reanalyze-all", async () => {
    let body: Record<string, unknown>;
    try {
      body = await readJsonBody(req);
    } catch {
      throw new HttpError("CONFIRM_REQUIRED");
    }
    if (body.confirm !== true) throw new HttpError("CONFIRM_REQUIRED");
    const { jobId, total } = await startReanalyzeAll();
    const res: ReanalyzeAllResponse = { ok: true, jobId, total };
    return Response.json(res, { status: 202 });
  });
}
