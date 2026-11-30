import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { RetryButton } from "./ticket-actions";
import { Card } from "./ui/card";
import { Icon, type IconName } from "./ui/icon";
import { Toggletip } from "./ui/toggletip";

/**
 * หัวหน้าแบบ brand header block (จาก Upwork contract): พื้นสีแบรนด์ทึบ ไม่มี gradient
 * ชื่อหน้า แถวข้อมูลประจำตัว และแท็บอยู่ในบล็อก เว้นที่ด้านล่างให้ stat band ลอยคร่อมขอบ
 */
export function BrandHeader({
  title,
  eyebrow,
  meta,
  actions,
  tabs,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  tabs?: ReactNode;
}) {
  return (
    <header className="rounded-2xl bg-brand px-6 pt-5 pb-16 text-brand-foreground max-md:-mx-4 max-md:-mt-4 max-md:rounded-none">
      {eyebrow && <div className="mb-4">{eyebrow}</div>}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-3xl leading-snug font-bold text-balance">{title}</h1>
          {meta && (
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-lg text-brand-soft-foreground">
              {meta}
            </div>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {tabs && (
        <nav aria-label="ส่วนของหน้า" className="mt-4 -mb-3 flex gap-2 overflow-x-auto">
          {tabs}
        </nav>
      )}
    </header>
  );
}

/**
 * variant "tab" = สลับมุมมองของหน้า (มีแท็บที่เลือกอยู่ ขีดเส้นใต้)
 * variant "jump" = ลิงก์กระโดดไปส่วนในหน้า ไม่มีแท็บที่เลือก จึงต้องเป็นปุ่มมีพื้นและขอบให้เห็นว่ากดได้
 */
export function BrandTab({
  href,
  active,
  variant = "tab",
  children,
}: {
  href: string;
  active?: boolean;
  variant?: "tab" | "jump";
  children: ReactNode;
}) {
  const base =
    "relative inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-lg whitespace-nowrap transition-colors";
  // ลิงก์ในหน้าใช้ <a> ธรรมดา ให้เบราว์เซอร์เลื่อนไปที่ #id เอง (Link ที่ scroll={false} จะไม่เลื่อน)
  if (variant === "jump") {
    return (
      <a
        href={href}
        className={cn(
          base,
          "bg-white/10 font-medium text-brand-foreground ring-1 ring-white/25 ring-inset hover:bg-white/20",
        )}
      >
        <Icon name="arrowDown" className="size-[1.1em] text-brand-glyph" />
        {children}
      </a>
    );
  }
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      scroll={false}
      className={cn(
        base,
        "hover:bg-white/12",
        active ? "font-semibold text-brand-foreground" : "text-brand-soft-foreground",
        active && "after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:rounded-full after:bg-brand-glyph",
      )}
    >
      {children}
    </Link>
  );
}

/** Stat band ลอยคร่อมขอบล่างของ brand header (ชั้น edge/float) */
export function StatBand({ children, label }: { children: ReactNode; label: string }) {
  return (
    <dl
      aria-label={label}
      className="relative mx-4 -mt-10 grid grid-cols-2 gap-y-2 rounded-xl border border-border bg-background py-3 shadow-float md:grid-flow-col md:auto-cols-fr md:grid-cols-none lg:mx-6"
    >
      {children}
    </dl>
  );
}

export function Stat({
  label,
  value,
  sub,
  help,
  emphasis = false,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  help?: ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col px-5 md:border-l md:border-border md:first:border-l-0", emphasis && "md:order-last md:border-l-2")}>
      <dt className="flex min-h-11 items-center gap-1 text-base text-muted-foreground">
        {label}
        {help && <Toggletip label={label}>{help}</Toggletip>}
      </dt>
      <dd className={cn("leading-tight font-semibold tabular-nums", emphasis ? "text-4xl" : "text-3xl")}>{value}</dd>
      {sub && <dd className="mt-1 text-base text-muted-foreground">{sub}</dd>}
    </div>
  );
}

export function ErrorCard({ message, title = "โหลดข้อมูลไม่สำเร็จ" }: { message: string; title?: string }) {
  return (
    <Card role="alert" className="flex flex-wrap items-center gap-4 p-5">
      <Icon name="octagonAlert" className="size-8 text-u1" />
      <div className="min-w-0 flex-1">
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="text-lg text-muted-foreground">{message}</p>
      </div>
      <RetryButton />
    </Card>
  );
}

export function EmptyState({
  icon,
  title,
  children,
  action,
}: {
  icon: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-start gap-2 py-6">
      <span className="grid size-12 place-items-center rounded-full bg-muted">
        <Icon name={icon} className="size-6 text-muted-foreground" />
      </span>
      <p className="text-xl font-semibold">{title}</p>
      {children && <div className="text-lg text-muted-foreground">{children}</div>}
      {action}
    </div>
  );
}
