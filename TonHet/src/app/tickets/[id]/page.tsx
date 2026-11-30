import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChannelCountList, UrgencyBadge } from "@/components/badges";
import { BrandHeader, BrandTab, ErrorCard, Stat, StatBand } from "@/components/page-parts";
import { PipelinePanel } from "@/components/pipeline-panel";
import { ReanalyzeButton } from "@/components/ticket-actions";
import { CauseSection, ComplaintsSection, FixSection, ImpactSection } from "@/components/ticket-sections";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { getApi } from "@/lib/api";
import { humanMessage } from "@/lib/api/errors";
import type { ChannelCounts, TicketDetail } from "@/lib/api/types";
import { baht, num } from "@/lib/format";
import { CATEGORIES } from "@/lib/reference";
import { shouldSuggestEscalate } from "@/lib/rules";

export const metadata: Metadata = { title: "ใบงาน" };

// หน้า /tickets/[id]: เรื่องที่รวมเข้ามา, ต้นเหตุ, ถ้ายังไม่แก้, งานแก้ทั้งจุด, ปุ่มยืนยัน/ไม่ใช่, แผงขั้นตอน AI

export default async function TicketPage({ params }: PageProps<"/tickets/[id]">) {
  await connection();
  const { id } = await params;

  let d: TicketDetail | null;
  try {
    d = await (await getApi()).getTicket(id);
  } catch (e) {
    return <ErrorCard message={humanMessage(e)} />;
  }
  if (!d) notFound();
  const t = d.ticket;
  const channels: ChannelCounts = {};
  for (const c of t.complaints) channels[c.channel] = (channels[c.channel] ?? 0) + 1;
  const escalate = shouldSuggestEscalate(t.urgency, d.impact);
  const items = d.impact?.kind === "items" ? d.impact.items : [];
  const spread = items.filter((i) => i.status === "ลามไปแล้ว").length;
  const running = t.status === "running";
  const failed = t.status !== "analyzed";

  return (
    <div className="flex flex-col">
      <BrandHeader
        eyebrow={
          <Link href="/" className={buttonClass({ variant: "ghost", size: "sm", className: "text-brand-foreground hover:bg-white/12" })}>
            <Icon name="arrowLeft" />
            ใบงานทั้งหมด
          </Link>
        }
        title={
          <>
            {CATEGORIES[t.category].name}
            <span className="font-normal text-brand-soft-foreground"> · {t.address}</span>
          </>
        }
        meta={
          <>
            <UrgencyBadge level={t.urgency} onBrand />
            {t.area && <span>แขวง{t.area}</span>}
            <span className="inline-flex items-center gap-1.5">
              <Icon name="users" />
              {CATEGORIES[t.category].team}
            </span>
            <span className="tabular-nums">{t.id}</span>
          </>
        }
        actions={
          escalate && (
            <span className="inline-flex h-11 items-center gap-2 rounded-lg bg-background px-3 text-lg font-semibold text-u1">
              <Icon name="circleArrowUp" />
              ควรพิจารณาเลื่อนระดับ
            </span>
          )
        }
        tabs={
          <>
            <BrandTab href="#cause">ต้นเหตุ</BrandTab>
            <BrandTab href="#impact">ถ้ายังไม่แก้</BrandTab>
            <BrandTab href="#fix">งานแก้</BrandTab>
            <BrandTab href="#complaints">
              เรื่องที่รวม <span className="tabular-nums">{t.complaints.length}</span>
            </BrandTab>
          </>
        }
      />

      <StatBand label="สรุปใบงาน">
        <Stat
          label="ผู้แจ้ง"
          emphasis
          value={
            <>
              {num(t.complaints.length)} <span className="text-2xl font-medium">คน</span>
            </>
          }
          sub={<ChannelCountList counts={channels} />}
          help="ทุกช่องทางนับเท่ากัน รวมคนที่โทรหรือเดินมาแจ้งที่เขต และเรื่องที่แจ้งเป็นภาษาอื่น"
        />
        <Stat
          label="ถ้ายังไม่แก้"
          value={d.impact?.kind === "items" ? `${num(items.length)} ข้อ` : d.impact ? "ข้อมูลไม่พอ" : "–"}
          sub={items.length ? `ลามไปแล้ว ${num(spread)}` : undefined}
        />
        <Stat
          label="ค่า AI ใบนี้"
          value={d.cost.thb !== null ? baht(d.cost.thb) : num(d.cost.inputTokens + d.cost.outputTokens)}
          sub={d.cost.thb !== null ? `${num(d.cost.inputTokens + d.cost.outputTokens)} โทเคน` : "โทเคน"}
        />
      </StatBand>

      {failed && (
        <Card role="alert" className="mt-6 flex flex-wrap items-center gap-4 p-5">
          <Icon name="hourglass" className="size-8" />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">{running ? "กำลังวิเคราะห์" : "รอวิเคราะห์"}</h2>
            <p className="text-lg text-muted-foreground">
              {running ? "AI กำลังวิเคราะห์ใบงานนี้ โหลดหน้าใหม่เพื่อดูผล" : (d.error ?? "ใบงานนี้ยังวิเคราะห์ไม่ครบทุกขั้น")}
            </p>
          </div>
          {!running && <ReanalyzeButton ticketId={t.id} label="ลองใหม่" />}
        </Card>
      )}

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <CauseSection d={d} />
          <ImpactSection d={d} />
          <FixSection d={d} />
          <ComplaintsSection d={d} />
        </div>
        <div className="xl:sticky xl:top-3">
          <PipelinePanel
            steps={d.pipeline}
            cost={d.cost}
            links={d.links}
            model={t.model}
            analyzedAt={t.analyzedAt}
            action={failed && !running ? <ReanalyzeButton ticketId={t.id} /> : undefined}
          />
        </div>
      </div>
    </div>
  );
}
