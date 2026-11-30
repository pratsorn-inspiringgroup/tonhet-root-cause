"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

// ทางสุดท้ายเมื่อหน้าเกิด error ที่ไม่ได้จับไว้ แสดงภาษาคน ไม่แสดงข้อความ error ภาษาอังกฤษ
export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <section role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-border p-6 shadow-card">
      <Icon name="octagonAlert" className="size-8 text-u1" />
      <h1 className="text-2xl font-semibold">หน้านี้โหลดไม่สำเร็จ</h1>
      <p className="text-lg text-muted-foreground">ระบบหลังบ้านไม่ตอบหรือขัดข้อง กดลองใหม่</p>
      <Button variant="ink" onClick={() => retry()}>
        <Icon name="refresh" />
        ลองใหม่
      </Button>
    </section>
  );
}
