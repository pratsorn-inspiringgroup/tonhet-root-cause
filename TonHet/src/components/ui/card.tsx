import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

// การ์ดขาวชั้นเดียว (เส้นขอบบาง + shadow-card) บนจอ md ขึ้นไป
// ต่ำกว่า md การ์ดแบนลงเป็นพื้นขาว คั่นด้วยเส้นบาง (ห้ามซ้อนการ์ดในการ์ด)

// data-card ใช้กับโหมดกรอบนำสายตา (globals.css)
export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-card=""
      className={cn(
        "rounded-xl border border-border bg-background shadow-card",
        "max-md:rounded-none max-md:border-x-0 max-md:border-t-0 max-md:shadow-none",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({
  title,
  titleId,
  action,
  className,
}: {
  title: ReactNode;
  titleId?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex min-h-16 items-center justify-between gap-3 px-5 pt-4 pb-2", className)}>
      <h2 id={titleId} className="text-xl font-semibold text-balance">
        {title}
      </h2>
      {action}
    </header>
  );
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div className={cn("px-5 pb-5", className)} {...props} />;
}
