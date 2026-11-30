import type { LinkReviewResponse, ReviewDecision } from "@/shared/types";
import { refreshDispatch } from "@/server/analyze";
import { HttpError, handle, readJsonBody } from "@/server/http";
import { updateStore } from "@/server/store";
import { nowIso } from "@/server/util";

const DECISIONS: ReviewDecision[] = ["confirmed", "rejected"];

// POST /api/links/{linkId}/review: เจ้าหน้าที่ยืนยันหรือปฏิเสธความเชื่อมโยงต้นเหตุ (FR5.5, FR5.6)
export async function POST(req: Request, { params }: { params: Promise<{ linkId: string }> }) {
  return handle("links/review", async () => {
    const { linkId } = await params;
    const body = await readJsonBody(req);
    if (!DECISIONS.includes(body.decision as ReviewDecision)) {
      throw new HttpError("BAD_REQUEST", 'ข้อมูลที่ส่งมาไม่ถูกต้อง: decision ต้องเป็น "confirmed" หรือ "rejected"');
    }
    const link = await updateStore((s) => {
      const l = s.links.find((x) => x.id === linkId);
      if (!l) return null;
      l.review = body.decision as ReviewDecision;
      l.reviewedAt = nowIso();
      refreshDispatch(s);
      return structuredClone(l);
    });
    if (!link) throw new HttpError("NOT_FOUND", "ไม่พบความเชื่อมโยงนี้");
    const res: LinkReviewResponse = { ok: true, link };
    return Response.json(res);
  });
}
