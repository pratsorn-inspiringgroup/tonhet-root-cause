import type { EvalResponse } from "@/shared/types";
import { HttpError, handle } from "@/server/http";
import { readBaseline, readStore } from "@/server/store";
import { checkTargets, score } from "./score";

// GET /api/eval: 3 ตัวเลขเทียบเฉลยจากผลที่รันจริง (FR6.1-FR6.3)
export async function GET() {
  return handle("eval", async () => {
    if (!(await readBaseline())) throw new HttpError("BASELINE_MISSING");
    await checkTargets();
    const body: EvalResponse = { ok: true, ...(await score(await readStore())) };
    return Response.json(body);
  });
}
