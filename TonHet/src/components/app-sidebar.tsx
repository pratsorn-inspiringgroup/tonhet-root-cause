import { connection } from "next/server";
import { Suspense } from "react";
import { isMockMode } from "@/lib/api";
import { DisplaySettings } from "./display-settings";
import { NavLinks, NavList } from "./nav-links";
import { Icon } from "./ui/icon";

// แถบข้างแบบลอย (floating sidebar): ตัวตนของระบบ เมนู ตั้งค่าการแสดงผล และป้ายข้อมูลจำลองที่ต้องเห็นทุกหน้า
// จอเล็กกว่า lg กลายเป็นแถบบนสุดเต็มความกว้าง

async function ModeNotice() {
  await connection(); // อ่าน USE_MOCK ตอนมีคำขอ ไม่ฝังค่าไว้ตอน build
  if (!isMockMode()) return null;
  return (
    <p className="flex items-start gap-2 rounded-lg bg-warning-tint px-3 py-2 text-base text-u2-on">
      <Icon name="flask" className="mt-1 text-u2" />
      <span>
        <span className="font-semibold">โหมดตัวอย่างหน้าเว็บ</span>
        <br />
        ผลบนจอแต่งขึ้นเอง ไม่ได้เรียก AI
      </span>
    </p>
  );
}

export function AppSidebar() {
  return (
    <aside
      aria-label="เมนูหลัก"
      className="flex flex-col gap-4 border-b border-border bg-background p-3 lg:fixed lg:inset-y-3 lg:left-3 lg:z-20 lg:w-72 lg:overflow-y-auto lg:rounded-2xl lg:border lg:p-4 lg:shadow-card"
    >
      <div className="flex items-center gap-3 px-1">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-xl font-bold text-brand-glyph"
        >
          ต
        </span>
        <span className="min-w-0">
          <span className="block text-xl leading-tight font-semibold">ต้นเหตุ</span>
          <span className="block truncate text-base text-muted-foreground">สำนักงานเขตบางนา</span>
        </span>
      </div>

      <nav aria-label="หน้า" className="flex flex-col gap-1">
        <Suspense fallback={<NavList pathname={null} />}>
          <NavLinks />
        </Suspense>
      </nav>

      <section aria-labelledby="display-heading" className="flex flex-col gap-1 max-lg:hidden">
        <h2 id="display-heading" className="px-3 text-base font-medium text-muted-foreground">
          การแสดงผล
        </h2>
        <DisplaySettings />
      </section>

      <div className="flex flex-col gap-2 lg:mt-auto">
        <Suspense fallback={null}>
          <ModeNotice />
        </Suspense>
        <p className="flex items-start gap-2 px-1 text-base text-muted-foreground">
          <Icon name="info" className="mt-1" />
          <span>
            <span className="font-semibold text-foreground">ข้อมูลจำลอง</span> ไม่ได้เชื่อมกับ Traffy Fondue จริง
          </span>
        </p>
      </div>
    </aside>
  );
}
