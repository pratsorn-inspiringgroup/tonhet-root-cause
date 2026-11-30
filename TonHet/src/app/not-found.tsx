import type { Metadata } from "next";
import { EmptyState } from "@/components/page-parts";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

// หน้า 404 ของทั้งแอป แทนหน้าภาษาอังกฤษของ Next.js (ชื่อแท็บไม่ซ้ำกับหน้าอื่น)
export const metadata: Metadata = { title: "ไม่พบหน้านี้" };

export default function NotFound() {
  return (
    <Card className="p-5">
      <EmptyState
        icon="file"
        title="ไม่พบหน้านี้"
        action={
          <ButtonLink href="/" variant="ink">
            <Icon name="arrowLeft" />
            กลับไปที่ใบงานทั้งหมด
          </ButtonLink>
        }
      >
        ลิงก์อาจพิมพ์ผิด หรือหน้านี้ถูกย้ายแล้ว
      </EmptyState>
    </Card>
  );
}
