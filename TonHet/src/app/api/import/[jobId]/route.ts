import { HttpError, handle } from "@/server/http";
import { getJob } from "@/server/jobs";

// GET /api/import/{jobId}: ความคืบหน้าของงานนำเข้าหรืองานวิเคราะห์ใหม่ทั้งหมด (FR1.5)
export async function GET(_req: Request, { params }: { params: Promise<{ jobId: string }> }) {
  return handle("import/job", async () => {
    const { jobId } = await params;
    const job = getJob(jobId);
    if (!job) throw new HttpError("NOT_FOUND", "ไม่พบงานนำเข้านี้");
    return Response.json(job);
  });
}
