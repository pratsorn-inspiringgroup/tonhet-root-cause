import { EmptyState } from "@/components/page-parts";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

export default function NotFound() {
  return (
    <Card className="p-5">
      <EmptyState
        icon="file"
        title="ไม่พบใบงานนี้"
        action={
          <ButtonLink href="/" variant="ink">
            <Icon name="arrowLeft" />
            กลับไปที่ใบงานทั้งหมด
          </ButtonLink>
        }
      >
        ใบงานอาจถูกลบตอนรีเซ็ตเดโม
      </EmptyState>
    </Card>
  );
}
