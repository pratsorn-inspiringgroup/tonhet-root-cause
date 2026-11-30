import { AiError, callAi } from "@/server/ai";

// POST /api/ai/health: เช็กว่า server เรียก Claude ได้จริง
// ใช้ POST เพื่อไม่ให้ถูก prerender หรือ prefetch แล้วเสีย token เอง
export async function POST() {
  try {
    const { value, usage } = await callAi({
      system: "ตอบ JSON ตาม schema โดยให้ reply เป็นคำว่า pong",
      input: { ping: true },
      schema: {
        type: "object",
        properties: { reply: { type: "string" } },
        required: ["reply"],
        additionalProperties: false,
      },
      validate: (v) => {
        const reply = (v as { reply?: unknown })?.reply;
        if (typeof reply !== "string") throw new Error("reply ต้องเป็น string");
        return reply;
      },
      fast: true,
      maxTokens: 256,
    });
    return Response.json({ ok: true, reply: value, ...usage });
  } catch (e) {
    if (e instanceof AiError) {
      console.error("[ai/health]", e.code, e.detail ?? "");
      return Response.json(
        { ok: false, code: e.code, message: e.message, model: e.usage.model, ms: e.usage.ms },
        { status: 503 },
      );
    }
    console.error("[ai/health] internal error", e);
    return Response.json({ ok: false, code: "INTERNAL", message: "ระบบขัดข้อง กดลองใหม่" }, { status: 500 });
  }
}
