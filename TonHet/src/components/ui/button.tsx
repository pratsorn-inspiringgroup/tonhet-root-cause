import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

// ปุ่มชุดเดียวของทั้งแอป สูง 44px ทุกขนาด (ข้อกำหนด Inclusive Design: ปุ่มสูงอย่างน้อย 44px)
// ห้ามแก้ความสูงด้วย className ตอนใช้งาน ถ้าต้องการหน้าตาใหม่ให้เพิ่ม variant ที่นี่

const VARIANTS = {
  primary: "bg-brand text-brand-foreground hover:bg-brand-hover",
  ink: "bg-linear-to-b from-ink/90 to-ink text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] hover:to-ink/90 [&_svg]:text-brand-glyph",
  outline: "border border-input bg-background text-foreground hover:bg-muted",
  ghost: "text-foreground hover:bg-muted",
  onBrand: "bg-white/12 text-brand-foreground ring-1 ring-white/35 ring-inset hover:bg-white/20",
  /** ปุ่มทึบสีขาวบนพื้นสีแบรนด์ ใช้กับปุ่มที่ต้องเห็นชัด เช่น ปุ่มย้อนกลับในหัวหน้า */
  onBrandSolid: "bg-white text-brand font-semibold shadow-float hover:bg-brand-tint [&_svg]:text-brand",
} as const;

const SIZES = {
  default: "h-11 px-4 text-lg",
  sm: "h-11 px-3 text-base",
  icon: "size-11",
} as const;

export type ButtonVariant = keyof typeof VARIANTS;
export type ButtonSize = keyof typeof SIZES;

export function buttonClass({
  variant = "outline",
  size = "default",
  className,
}: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(
    "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap select-none",
    "transition-[background-color,transform,box-shadow] duration-150 active:scale-[0.98] motion-reduce:active:scale-100",
    "disabled:pointer-events-none disabled:opacity-55 aria-disabled:pointer-events-none aria-disabled:opacity-55",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
}

type ButtonProps = ComponentProps<"button"> & { variant?: ButtonVariant; size?: ButtonSize };

export function Button({ variant, size, className, type = "button", ...props }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size, className })} {...props} />;
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize };

export function ButtonLink({ variant, size, className, ...props }: ButtonLinkProps) {
  return <Link className={buttonClass({ variant, size, className })} {...props} />;
}
