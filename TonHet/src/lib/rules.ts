import type { ImpactResult, Urgency } from "./api/types";

/**
 * ป้าย "ควรพิจารณาเลื่อนระดับ": มีผลถ้าไม่แก้ที่เป็นอันตรายต่อคน โอกาสสูง ภายใน 24 ชม.
 * ระบบแค่ขึ้นป้าย ไม่เลื่อนระดับให้เอง ใบงานระดับ 1 อยู่สูงสุดแล้วจึงไม่ขึ้นป้าย
 */
export function shouldSuggestEscalate(urgency: Urgency, impact: ImpactResult | null | undefined): boolean {
  return (
    urgency > 1 &&
    impact?.kind === "items" &&
    impact.items.some((i) => i.category === "people" && i.likelihood === "สูง" && i.within === "24 ชม.")
  );
}
