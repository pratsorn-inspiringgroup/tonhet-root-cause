import "server-only";

// ค่า AI จาก token จริง × ราคาต่อล้าน token ใน env (หน่วยบาท)
// ไม่ได้ตั้งราคา → คืน null ให้หน้าเว็บแสดงเฉพาะจำนวน token (ห้ามเดาราคา)

function price(name: string): number | null {
  const raw = process.env[name]?.trim();
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function costThb(inputTokens: number, outputTokens: number): number | null {
  const pin = price("AI_PRICE_INPUT_PER_MTOK");
  const pout = price("AI_PRICE_OUTPUT_PER_MTOK");
  if (pin === null || pout === null) return null;
  return (inputTokens * pin + outputTokens * pout) / 1_000_000;
}
