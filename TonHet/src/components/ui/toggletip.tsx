"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { Icon } from "./icon";

// ⓘ แบบกดเปิด (ไม่ใช่ hover tooltip): ใช้ popover ของเบราว์เซอร์ กดซ้ำ, Esc หรือกดที่อื่นเพื่อปิด
// ใช้ได้ทั้งเมาส์ จอสัมผัส คีย์บอร์ด และโปรแกรมอ่านหน้าจอ
// กล่องคำอธิบายเป็น <span> เพื่อวางใน <p> / <dt> ได้โดยไม่ผิดโครง HTML

export function Toggletip({ label, children, onBrand = false }: { label: string; children: ReactNode; onBrand?: boolean }) {
  const raw = useId();
  const id = `tip${raw.replace(/[^a-zA-Z0-9]/g, "")}`;
  const anchor = `--${id}`;
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        aria-label={`คำอธิบาย: ${label}`}
        style={{ anchorName: anchor } as CSSProperties}
        className={
          onBrand
            ? "grid size-11 shrink-0 place-items-center rounded-full text-brand-soft-foreground hover:bg-white/15"
            : "grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
        }
      >
        <Icon name="info" />
      </button>
      <span
        id={id}
        popover="auto"
        style={{ positionAnchor: anchor } as CSSProperties}
        className="toggletip m-0 max-w-sm rounded-lg border border-border bg-background p-4 text-base leading-relaxed font-normal text-foreground shadow-float"
      >
        {children}
      </span>
    </>
  );
}
