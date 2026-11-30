"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { reanalyzeTicketAction, reviewLinkAction } from "@/app/actions";
import type { ReviewStatus } from "@/lib/api/types";
import { Button } from "./ui/button";
import { Icon, Spinner } from "./ui/icon";

/** ข้อความหลังบันทึกคำตอบสำเร็จ (ประกาศผ่าน role="status") */
const SAVED: Record<"confirmed" | "rejected", string> = {
  confirmed: "ยืนยันแล้ว บันทึกว่าต้นเหตุนี้ถูกต้อง",
  rejected: "บันทึกแล้วว่าไม่ใช่ต้นเหตุนี้",
};

/** ปุ่ม ยืนยัน / ไม่ใช่ ของความเชื่อมโยงต้นเหตุ (AI เสนอ เจ้าหน้าที่ตัดสิน) */
export function ReviewButtons({ linkId, status }: { linkId: string; status: ReviewStatus }) {
  const [pending, start] = useTransition();
  const [which, setWhich] = useState<"confirmed" | "rejected" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const confirmHelp = useId();
  const rejectHelp = useId();
  const ruleId = useId();

  const decide = (decision: "confirmed" | "rejected") => {
    setWhich(decision);
    setError(null);
    setSaved(null);
    start(async () => {
      const res = await reviewLinkAction(linkId, decision);
      if (res.ok) setSaved(SAVED[decision]);
      else setError(res.message);
    });
  };

  return (
    <div className="flex max-w-xl flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={status === "confirmed" ? "ink" : "primary"}
          aria-pressed={status === "confirmed"}
          aria-describedby={`${confirmHelp} ${ruleId}`}
          disabled={pending}
          onClick={() => decide("confirmed")}
        >
          {pending && which === "confirmed" ? <Spinner /> : <Icon name="check" />}
          ยืนยันต้นเหตุ
        </Button>
        <Button
          variant={status === "rejected" ? "ink" : "outline"}
          aria-pressed={status === "rejected"}
          aria-describedby={`${rejectHelp} ${ruleId}`}
          disabled={pending}
          onClick={() => decide("rejected")}
        >
          {pending && which === "rejected" ? <Spinner /> : <Icon name="x" />}
          ไม่ใช่
        </Button>
      </div>

      {/* ผลของการกดแต่ละปุ่ม ให้รู้ก่อนกด (ปุ่มอ่านข้อความนี้ผ่าน aria-describedby) */}
      <ul className="flex flex-col gap-1 text-base leading-relaxed text-muted-foreground">
        <li id={confirmHelp} className="flex items-start gap-2">
          <Icon name="check" className="mt-1 size-4 shrink-0 text-success" />
          <span>
            <span className="font-semibold text-foreground">ยืนยันต้นเหตุ</span> บันทึกว่าต้นเหตุนี้ถูกต้อง งานแก้ทั้งจุดขึ้น &quot;พร้อมส่งทีม&quot; เมื่อยืนยันครบทุกต้นเหตุที่งานนั้นอ้าง
          </span>
        </li>
        <li id={rejectHelp} className="flex items-start gap-2">
          <Icon name="x" className="mt-1 size-4 shrink-0 text-u1" />
          <span>
            <span className="font-semibold text-foreground">ไม่ใช่</span> บันทึกว่าต้นเหตุนี้ไม่ถูก งานแก้ทั้งจุดนี้จะไม่ขึ้นพร้อมส่งทีม ใบงานทุกใบยังอยู่ให้แก้ตามปกติ
          </span>
        </li>
      </ul>
      <p id={ruleId} className="flex items-center gap-2 text-base font-semibold text-foreground">
        <Icon name="users" className="size-4 text-brand" />
        AI เสนอ เจ้าหน้าที่เป็นผู้ตัดสิน
        <span className="font-normal text-muted-foreground">· กดอีกปุ่มเพื่อเปลี่ยนคำตอบได้</span>
      </p>

      {/* อยู่ใน DOM ตลอดเพื่อให้โปรแกรมอ่านหน้าจอประกาศ ตอนว่างหักระยะ gap ออก */}
      <p role="status" className="flex items-center gap-2 text-lg font-medium empty:-mt-3">
        {saved && (
          <>
            <Icon name="circleCheck" className="text-success" />
            {saved}
          </>
        )}
      </p>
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
