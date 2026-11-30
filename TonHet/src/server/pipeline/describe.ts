import "server-only";
import type { AnalysisStore, ComplaintForAi, Ticket } from "@/shared/types";
import type { Reference } from "../data";
import { keyedForAi } from "./for-ai";

// รูปใบงานที่ส่งให้ AI: รหัสใบงาน หมวด ระดับ และเรื่องในใบงาน (6 ฟิลด์ตาม NFR3)

export interface TicketForAi {
  ticketId: string;
  category: string;
  categoryName: string;
  urgency: number;
  complaints: Record<string, ComplaintForAi>;
}

export function ticketForAi(s: AnalysisStore, ref: Reference, t: Ticket): TicketForAi {
  const members = s.complaints.filter((c) => t.complaintIds.includes(c.id));
  return {
    ticketId: t.id,
    category: t.category,
    categoryName: ref.categories.find((c) => c.id === t.category)?.name ?? t.category,
    urgency: t.urgency,
    complaints: keyedForAi(members),
  };
}
