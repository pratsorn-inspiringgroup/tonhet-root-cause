import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { ChannelCountList, UrgencyBadge } from "@/components/badges";
import { BrandHeader, BrandTab, ErrorCard, Stat, StatBand } from "@/components/page-parts";
import { PipelinePanel } from "@/components/pipeline-panel";
import { ReanalyzeButton } from "@/components/ticket-actions";
import { CauseSection, ComplaintsSection, FixSection, ImpactSection } from "@/components/ticket-sections";
import { buttonClass } from "@/components/ui/button";
import { TicketMap, type MapPoint } from "@/components/ticket-map";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import Link from "next/link";
import { getApi } from "@/lib/api";
import { humanMessage } from "@/lib/api/errors";
import type { ChannelCounts, TicketDetail } from "@/lib/api/types";
import { baht, num } from "@/lib/format";
import { CATEGORIES } from "@/lib/reference";
import { shouldSuggestEscalate } from "@/lib/rules";

// ชื่อแท็บไม่ซ้ำกันทุกใบงาน ใช้รหัสจาก URL จึงไม่ต้องโหลดข้อมูลเพิ่ม (หน้านี้รอคำขอผ่าน connection() อยู่แล้ว)
export async function generateMetadata({ params }: PageProps<"/tickets/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `ใบงาน ${id}` };
}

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

  // หมุดบนแผนที่: เรื่องในใบงานนี้ (เลขตามลำดับ) และใบงานที่โยงกันด้วยต้นเหตุ
  const points: MapPoint[] = [
    ...t.complaints
      .filter((c) => typeof c.lat === "number" && typeof c.lng === "number")
      .map((c) => ({ id: c.id, label: c.address ?? CATEGORIES[t.category].name, lat: c.lat!, lng: c.lng!, kind: "complaint" as const })),
    ...Object.values(d.related)
      .filter((r) => r.location)
      .map((r) => ({
        id: r.id,
        label: `${CATEGORIES[r.category].name} ${r.address}`,
        lat: r.location!.lat,
        lng: r.location!.lng,
        kind: "related" as const,
        href: `/tickets/${r.id}`,
        urgency: r.urgency,
      })),
  ];

  return (
    <div className="flex flex-col">
      <BrandHeader
        eyebrow={
          <Link href="/" className={buttonClass({ variant: "onBrandSolid", className: "group pr-5" })}>
            <Icon name="arrowLeft" className="transition-transform group-hover:-translate-x-0.5" />
            กลับไปใบงานทั้งหมด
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
            <span className="inline-flex h-11 items-center gap-2 rounded-lg bg-u1-solid px-3 text-lg font-semibold text-u1-on shadow-float">
              <Icon name="circleArrowUp" />
              ควรพิจารณาเลื่อนระดับ
            </span>
          )
        }
        tabs={
          <>
            <BrandTab href="#cause" variant="jump">
              ต้นเหตุ
            </BrandTab>
            <BrandTab href="#impact" variant="jump">
              ถ้ายังไม่แก้
            </BrandTab>
            <BrandTab href="#fix" variant="jump">
              งานแก้
            </BrandTab>
            <BrandTab href="#complaints" variant="jump">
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
        <Card role={running ? "status" : "alert"} className="mt-6 flex flex-wrap items-center gap-4 p-5">
          <span
            className={
              running
                ? "grid size-12 place-items-center rounded-full bg-info-tint text-info"
                : "grid size-12 place-items-center rounded-full bg-danger-tint text-u1"
            }
          >
            {running ? <Icon name="loader" className="size-7 animate-spin motion-reduce:animate-none" /> : <Icon name="octagonAlert" className="size-7" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-semibold">{running ? "กำลังวิเคราะห์" : "รอวิเคราะห์"}</h2>
            <p className="text-lg text-muted-foreground">
              {running ? "AI กำลังวิเคราะห์ใบงานนี้ โหลดหน้าใหม่เพื่อดูผล" : (d.error ?? "ใบงานนี้ยังวิเคราะห์ไม่ครบทุกขั้น")}
            </p>
          </div>
          {!running && <ReanalyzeButton ticketId={t.id} label="ลองใหม่" />}
        </Card>
      )}

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <CauseSection d={d} />
          <ImpactSection d={d} />
          <FixSection d={d} />
          <ComplaintsSection d={d} />
        </div>
        <div className="flex flex-col gap-6">
          <Card aria-labelledby="map-title">
            <CardHeader title="ตำแหน่ง" titleId="map-title" />
            <CardContent>
              <TicketMap points={points} />
            </CardContent>
          </Card>
          <PipelinePanel
            complaints={t.complaints.length}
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
