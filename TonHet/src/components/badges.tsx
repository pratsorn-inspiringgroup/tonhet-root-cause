import type { Channel, ChannelCounts, Level, ReviewStatus, Urgency } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { CHANNEL_ORDER, CHANNELS, URGENCY, languageName } from "@/lib/reference";
import { Icon, type IconName } from "./ui/icon";

// ป้ายที่บอกความหมาย: สีเต็มตามปกติ และมีไอคอน (รูปทรงต่างกัน) + ตัวเลขหรือคำเสมอ
// คนที่เห็นสีอ่านจากสีได้ทันที คนตาบอดสีหรือเปิดจอขาวดำยังแยกได้จากรูปทรง ตัวเลข และคำ

const URGENCY_STYLE: Record<Urgency, { icon: IconName; className: string }> = {
  1: { icon: "octagonAlert", className: "bg-u1-solid text-u1-on" },
  2: { icon: "triangleAlert", className: "bg-u2-solid text-u2-on" },
  3: { icon: "circleDot", className: "bg-u3-solid text-u3-on" },
  4: { icon: "circleMinus", className: "bg-u4-solid text-u4-on" },
};

export function UrgencyBadge({ level, className }: { level: Urgency; onBrand?: boolean; className?: string }) {
  const s = URGENCY_STYLE[level];
  return (
    <span
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-lg font-semibold whitespace-nowrap shadow-[inset_0_-1px_0_rgb(0_0_0/0.12)]",
        s.className,
        className,
      )}
    >
      <Icon name={s.icon} />
      <span className="tabular-nums">{level}</span>
      <span>{URGENCY[level].label}</span>
    </span>
  );
}

/** ไอคอนระดับแบบเล็ก ใช้ในบรรทัดข้อความ (สี + รูปทรง + ตัวเลข) */
export function UrgencyInline({ level }: { level: Urgency }) {
  const s = URGENCY_STYLE[level];
  const text = { 1: "text-u1", 2: "text-u2", 3: "text-u3", 4: "text-u4" }[level];
  return (
    <span className={cn("inline-flex items-center gap-1 font-semibold whitespace-nowrap", text)}>
      <Icon name={s.icon} className="size-4" />
      <span className="tabular-nums">{level}</span>
      {URGENCY[level].label}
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
      <Icon name={CHANNEL_ICON[channel]} className="size-[1.1em] text-brand" />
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

/** ระดับ สูง/กลาง/ต่ำ: แท่ง 3 ขั้นสีแบรนด์ + คำ */
export function LevelMeter({ label, level }: { label: string; level: Level }) {
  const n = level === "สูง" ? 3 : level === "กลาง" ? 2 : 1;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span aria-hidden className="inline-flex h-4 items-end gap-0.5">
        {[1, 2, 3].map((i) => (
          <span
            key={i}
            className={cn("w-1.5 rounded-sm", i <= n ? "bg-brand" : "bg-border-strong")}
            style={{ height: `${33 * i}%` }}
          />
        ))}
      </span>
      {label} <span className="font-semibold text-foreground">{level}</span>
    </span>
  );
}

const REVIEW: Record<ReviewStatus, { icon: IconName; label: string; className: string }> = {
  pending: { icon: "hourglass", label: "รอเจ้าหน้าที่ยืนยัน", className: "bg-warning-tint text-u2" },
  confirmed: { icon: "circleCheck", label: "เจ้าหน้าที่ยืนยันแล้ว", className: "bg-success-solid text-white" },
  rejected: { icon: "circleX", label: "เจ้าหน้าที่ปฏิเสธ", className: "bg-danger-tint text-u1" },
};

export function ReviewBadge({ status }: { status: ReviewStatus }) {
  const r = REVIEW[status];
  return (
    <span
      key={status}
      className={cn("pop inline-flex h-9 items-center gap-1.5 rounded-md px-2.5 text-base font-semibold whitespace-nowrap", r.className)}
    >
      <Icon name={r.icon} />
      {r.label}
    </span>
  );
}

/** ป้ายภาษาของเรื่อง ปกติไม่แสดงภาษาไทย showThai = แสดงทุกภาษา (ใช้คู่กับป้าย "ให้เจ้าหน้าที่ตรวจ") */
export function LanguageBadge({ code, showThai = false }: { code?: string; showThai?: boolean }) {
  const name = languageName(code);
  if (!name || (code === "th" && !showThai)) return null;
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-md bg-info-tint px-2 text-base font-semibold whitespace-nowrap text-info">
      <Icon name="languages" className="size-4" />
      {name}
    </span>
  );
}

const TONES = {
  neutral: "bg-muted text-foreground",
  brand: "bg-brand-tint text-brand",
  info: "bg-info-tint text-info",
  success: "bg-success-tint text-success",
  warning: "bg-warning-tint text-u2",
  danger: "bg-danger-tint text-u1",
} as const;

/** ป้ายเล็ก: ไอคอน + คำ เลือกโทนตามความหมาย */
export function Tag({
  icon,
  tone = "neutral",
  children,
  className,
}: {
  icon?: IconName;
  tone?: keyof typeof TONES;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-base font-medium whitespace-nowrap", TONES[tone], className)}>
      {icon && <Icon name={icon} className="size-4" />}
      {children}
    </span>
  );
}
