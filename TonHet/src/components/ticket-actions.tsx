"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { reanalyzeTicketAction, reviewLinkAction } from "@/app/actions";
import type { ReviewStatus } from "@/lib/api/types";
import { Button } from "./ui/button";
import { Icon, Spinner } from "./ui/icon";

/** ปุ่ม ยืนยัน / ไม่ใช่ ของความเชื่อมโยงต้นเหตุ (AI เสนอ เจ้าหน้าที่ตัดสิน) */
export function ReviewButtons({ linkId, status }: { linkId: string; status: ReviewStatus }) {
  const [pending, start] = useTransition();
  const [which, setWhich] = useState<"confirmed" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const decide = (decision: "confirmed" | "rejected") => {
    setWhich(decision);
    setError(null);
    start(async () => {
      const res = await reviewLinkAction(linkId, decision);
      if (!res.ok) setError(res.message);
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={status === "confirmed" ? "ink" : "primary"}
          aria-pressed={status === "confirmed"}
          disabled={pending}
          onClick={() => decide("confirmed")}
        >
          {pending && which === "confirmed" ? <Spinner /> : <Icon name="check" />}
          ยืนยันต้นเหตุ
        </Button>
        <Button
          variant={status === "rejected" ? "ink" : "outline"}
          aria-pressed={status === "rejected"}
          disabled={pending}
          onClick={() => decide("rejected")}
        >
          {pending && which === "rejected" ? <Spinner /> : <Icon name="x" />}
          ไม่ใช่
        </Button>
      </div>
      {error && (
        <p role="alert" className="flex items-center gap-2 text-lg text-u1">
          <Icon name="octagonAlert" />
          {error}
        </p>
      )}
    </div>
  );
}

/** วิเคราะห์ใบงานนี้ใหม่ (ใช้เมื่อ AI ไม่ตอบหรือยังรอวิเคราะห์) */
export function ReanalyzeButton({ ticketId, label = "วิเคราะห์ใบงานนี้ใหม่" }: { ticketId: string; label?: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="ink"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await reanalyzeTicketAction(ticketId);
            if (!res.ok) setError(res.message);
          })
        }
      >
        {pending ? <Spinner /> : <Icon name="refresh" />}
        {pending ? "กำลังวิเคราะห์" : label}
      </Button>
      {pending && (
        <p role="status" className="text-base text-muted-foreground">
          AI ตอบภายใน 10 วินาทีต่อขั้น
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-center gap-2 text-lg text-u1">
          <Icon name="octagonAlert" />
          {error}
        </p>
      )}
    </div>
  );
}

/** ปุ่มลองใหม่ของการ์ด error: โหลดหน้าเดิมใหม่จากเซิร์ฟเวอร์ */
export function RetryButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button variant="ink" disabled={pending} onClick={() => start(() => router.refresh())}>
      {pending ? <Spinner /> : <Icon name="refresh" />}
      ลองใหม่
    </Button>
  );
}
