import type { Channel, ChannelCounts, Level, ReviewStatus, Urgency } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { CHANNEL_ORDER, CHANNELS, URGENCY, languageName } from "@/lib/reference";
import { Icon, type IconName } from "./ui/icon";

// ป้ายที่ใช้บอกความหมาย: ทุกป้ายมี ไอคอน (รูปทรงต่างกัน) + ตัวเลขหรือคำ ไม่ใช้สีอย่างเดียว
// เปิดจอขาวดำแล้วยังแยกได้จากรูปทรงไอคอน ตัวเลข และคำ

const URGENCY_STYLE: Record<Urgency, { icon: IconName; className: string; tint: string }> = {
  1: { icon: "octagonAlert", className: "text-u1 ring-u1/35", tint: "bg-u1/10" },
  2: { icon: "triangleAlert", className: "text-u2 ring-u2/35", tint: "bg-u2/10" },
  3: { icon: "circleDot", className: "text-u3 ring-u3/30", tint: "bg-u3/8" },
  4: { icon: "circleMinus", className: "text-u4 ring-u4/30", tint: "bg-u4/8" },
};

export function UrgencyBadge({ level, onBrand = false, className }: { level: Urgency; onBrand?: boolean; className?: string }) {
  const s = URGENCY_STYLE[level];
  return (
    <span
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-lg font-semibold whitespace-nowrap ring-1 ring-inset",
        s.className,
        onBrand ? "bg-background" : s.tint,
        className,
      )}
    >
      <Icon name={s.icon} />
      <span className="tabular-nums">{level}</span>
      <span>{URGENCY[level].label}</span>
    </span>
  );
}

const CHANNEL_ICON: Record<Channel, IconName> = {
  traffy: "smartphone",
  line: "messageCircle",
  phone: "phone",
  "walk-in": "building",
};

export function ChannelLabel({ channel, className }: { channel: Channel; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap", className)}>
      <Icon name={CHANNEL_ICON[channel]} className="size-[1.1em]" />
      {CHANNELS[channel].name}
    </span>
  );
}

/** จำนวนผู้แจ้งแยกตามช่องทาง: "Traffy 2 · โทรศัพท์ 1" */
export function ChannelCountList({ counts, className }: { counts: ChannelCounts; className?: string }) {
  const items = CHANNEL_ORDER.filter((c) => counts[c]);
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-x-3 gap-y-1", className)}>
      {items.map((c) => (
        <span key={c} className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <ChannelLabel channel={c} />
          <span className="font-semibold tabular-nums text-foreground">{counts[c]}</span>
        </span>
      ))}
    </span>
  );
}

/** ระดับ สูง/กลาง/ต่ำ: แท่ง 3 ขั้น + คำ */
export function LevelMeter({ label, level }: { label: string; level: Level }) {
  const n = level === "สูง" ? 3 : level === "กลาง" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className="inline-flex h-4 items-end gap-0.5">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn("w-1.5 rounded-sm", i <= n ? "bg-foreground" : "bg-border-strong")}
            style={{ height: `${33 * i}%` }}
          />
        ))}
      </span>
      {label} <span className="font-semibold text-foreground">{level}</span>
    </span>
  );
}

const REVIEW: Record<ReviewStatus, { icon: IconName; label: string; className: string }> = {
  pending: { icon: "hourglass", label: "รอเจ้าหน้าที่ยืนยัน", className: "text-foreground bg-muted" },
  confirmed: { icon: "circleCheck", label: "เจ้าหน้าที่ยืนยันแล้ว", className: "bg-ink text-white [&_svg]:text-brand-glyph" },
  rejected: { icon: "circleX", label: "เจ้าหน้าที่ปฏิเสธ", className: "text-foreground bg-background ring-1 ring-inset ring-input" },
};

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const r = REVIEW[status];
  return (
    <span
      key={status}
      className={cn("pop inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-base font-medium whitespace-nowrap", r.className)}
    >
      <Icon name={r.icon} />
      {r.label}
    </span>
  );
}

export function LanguageBadge({ code }: { code?: string }) {
  const name = languageName(code);
  if (!name || code === "th") return null;
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-md bg-muted px-2 text-base font-medium whitespace-nowrap">
      <Icon name="languages" className="size-4" />
      {name}
    </span>
  );
}

/** ป้ายเล็กสีกลาง: ไอคอน + คำ */
export function Tag({ icon, children, className }: { icon?: IconName; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-8 items-center gap-1.5 rounded-md bg-muted px-2 text-base font-medium whitespace-nowrap", className)}>
      {icon && <Icon name={icon} className="size-4" />}
      {children}
    </span>
  );
}
