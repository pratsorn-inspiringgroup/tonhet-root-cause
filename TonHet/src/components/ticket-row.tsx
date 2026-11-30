import Link from "next/link";
import type { TicketSummary } from "@/lib/api/types";
import { dateTime, relativeTime } from "@/lib/format";
import { CATEGORIES } from "@/lib/reference";
import { ChannelCountList, Tag, UrgencyBadge } from "./badges";
import { Icon } from "./ui/icon";

// แถวใบงานแบบอ่านแวบเดียว: ระดับ · หมวดและที่อยู่ (1 บรรทัด) · ช่องทาง จำนวนคน เวลา ต้นเหตุ (1 บรรทัด) · ลูกศร
// ทั้งแถวเป็นลิงก์เดียว รายละเอียดอยู่ในหน้าใบงาน

export function TicketRow({ t }: { t: TicketSummary }) {
  return (
    <li data-read="row">
      <Link
        href={`/tickets/${t.id}`}
        className="group grid min-h-20 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-5 py-3 transition-colors hover:bg-brand-tint/60 active:bg-brand-tint md:grid-cols-[9.5rem_minmax(0,1fr)_auto]"
      >
        <span className="max-md:col-span-2">
          <UrgencyBadge level={t.urgency} />
        </span>
        <span className="min-w-0">
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate text-lg font-semibold">
              {CATEGORIES[t.category].name}
              <span className="font-normal text-muted-foreground"> · {t.address}</span>
            </span>
            {t.causeRole && (
              <Tag tone="brand" icon="link" className="shrink-0">
                {t.causeRole === "cause" ? "เป็นต้นเหตุ" : "เป็นผลของต้นเหตุ"}
              </Tag>
            )}
            {t.suggestEscalate && (
              <Tag tone="danger" icon="circleArrowUp" className="shrink-0">
                ควรเลื่อนระดับ
              </Tag>
            )}
            {t.status !== "analyzed" && (
              <Tag tone={t.status === "running" ? "info" : "warning"} icon="hourglass" className="shrink-0">
                {t.status === "running" ? "กำลังวิเคราะห์" : "รอวิเคราะห์"}
              </Tag>
            )}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted-foreground">
            <ChannelCountList counts={t.channels} />
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Icon name="users" className="size-4 text-brand" />
              <span className="font-semibold text-foreground tabular-nums">{t.reporters}</span> คน
            </span>
            <time dateTime={t.lastReportedAt} title={dateTime(t.lastReportedAt)} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <Icon name="clock" className="size-4" />
              {relativeTime(t.lastReportedAt)}
            </time>
          </span>
        </span>
        <Icon
          name="chevronRight"
          className="text-muted-foreground transition-transform group-hover:translate-x-0.5 max-md:row-start-1 max-md:col-start-2"
        />
      </Link>
    </li>
  );
}
