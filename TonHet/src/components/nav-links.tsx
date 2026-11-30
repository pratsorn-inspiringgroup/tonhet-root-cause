"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./ui/icon";

const ITEMS: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/", label: "ใบงาน", icon: "list", match: (p) => p === "/" || p.startsWith("/tickets") },
  { href: "/eval", label: "วัดผล", icon: "target", match: (p) => p.startsWith("/eval") },
];

/** เมนูที่ไฮไลต์หน้าปัจจุบัน (อ่าน URL ตอน runtime จึงต้องอยู่ใน <Suspense>) */
export function NavLinks() {
  return <NavList pathname={usePathname()} />;
}

/** เมนูแบบไม่รู้หน้าปัจจุบัน ใช้เป็น fallback ใน static shell */
export function NavList({ pathname }: { pathname: string | null }) {
  return (
    <ul className="flex gap-1 lg:flex-col">
      {ITEMS.map((item) => {
        const active = pathname !== null && item.match(pathname);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-3 rounded-lg px-3 text-lg font-medium transition-[background-color,transform] active:scale-[0.98]",
                active
                  ? "bg-linear-to-b from-ink/90 to-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_6px_14px_-6px_var(--ink)]"
                  : "text-foreground hover:bg-muted",
              )}
            >
              <Icon name={item.icon} className={active ? "text-brand-glyph" : "text-muted-foreground"} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
