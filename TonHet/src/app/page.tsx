import type { Metadata } from "next";
import { connection } from "next/server";
import { Icon } from "@/components/ui/icon";
import { IntakePanel } from "@/components/intake-panel";
import { BrandHeader, BrandTab, EmptyState, ErrorCard, Stat, StatBand } from "@/components/page-parts";
import { TicketRow } from "@/components/ticket-row";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Toggletip } from "@/components/ui/toggletip";
import { getApi } from "@/lib/api";
import { humanMessage } from "@/lib/api/errors";
import type { ImportSource, Overview, TicketSummary } from "@/lib/api/types";
import { baht, dateTime, num, relativeTime } from "@/lib/format";

export const metadata: Metadata = { title: "ใบงาน" };

// หน้า / : นำเข้าไฟล์ + แถบความคืบหน้า + รายการใบงาน (หมวด ระดับ ช่องทาง จำนวนผู้แจ้ง) + ปุ่มรีเซ็ตเดโม
// Signature: brand header block พร้อมแท็บ (Upwork) + stat band ลอยคร่อมขอบ (Stripe/Upwork)

const VIEWS = {
  all: { label: "ทั้งหมด", filter: () => true },
  critical: { label: "วิกฤต", filter: (t: TicketSummary) => t.urgency === 1 },
  cause: { label: "มีต้นเหตุ", filter: (t: TicketSummary) => t.causeRole !== null },
  pending: { label: "รอวิเคราะห์", filter: (t: TicketSummary) => t.status !== "analyzed" },
} as const;
type View = keyof typeof VIEWS;

export default async function OverviewPage({ searchParams }: PageProps<"/">) {
  await connection();
  const sp = await searchParams;
  const raw = typeof sp.view === "string" ? sp.view : "all";
  const view: View = raw in VIEWS ? (raw as View) : "all";

  let overview: Overview;
  let sources: ImportSource[];
  try {
    const api = await getApi();
    [overview, sources] = await Promise.all([api.getOverview(), api.listImportSources()]);
  } catch (e) {
    return <ErrorCard message={humanMessage(e)} />;
  }
  const { stats } = overview;
  const rows = overview.tickets.filter(VIEWS[view].filter);
  const cost = stats.costPerComplaint;

  return (
    <div className="flex flex-col">
      <BrandHeader
        title="ใบงาน"
        meta={
          <>
            <span>เขตบางนา</span>
            {overview.analyzedAt && (
              <time dateTime={overview.analyzedAt} title={dateTime(overview.analyzedAt)}>
                วิเคราะห์ล่าสุด {relativeTime(overview.analyzedAt)}
              </time>
            )}
            {overview.model && <span>โมเดล {overview.model}</span>}
          </>
        }
        tabs={(Object.keys(VIEWS) as View[]).map((v) => (
          <BrandTab key={v} href={v === "all" ? "/" : `/?view=${v}`} active={v === view}>
            {VIEWS[v].label}
            <span className="tabular-nums">{overview.tickets.filter(VIEWS[v].filter).length}</span>
          </BrandTab>
        ))}
      />

      <StatBand label="สรุปวันนี้">
        <Stat
          label="เรื่อง → ใบงาน"
          emphasis
          value={
            <>
              {num(stats.complaints)} <span className="text-muted-foreground">→</span> {num(stats.tickets)}
            </>
          }
          sub={stats.nonComplaints ? `ไม่ใช่เรื่องร้องเรียน ${num(stats.nonComplaints)}` : undefined}
          help="เรื่องจากทุกช่องทาง (Traffy, LINE, โทรศัพท์, เดินมาแจ้ง) นับเท่ากัน เรื่องเดียวกันที่แจ้งหลายครั้งถูกรวมเป็นใบงานเดียว"
        />
        <Stat
          label="วิกฤต"
          value={
            <span className="inline-flex items-center gap-2">
              <Icon name="octagonAlert" className="size-7 text-u1" />
              {num(stats.critical)}
            </span>
          }
          sub="ใบงานระดับ 1"
          help="ระดับ 1 วิกฤต คืออันตรายต่อชีวิตหรือทรัพย์สินทันที ต้องไปก่อน"
        />
        <Stat
          label="ต้นเหตุ"
          value={
            <span className="inline-flex items-center gap-2">
              <Icon name="link" className="size-7" />
              {num(stats.links)}
            </span>
          }
          sub="ความเชื่อมโยงที่พบ"
          help="ใบงานหนึ่งทำให้เกิดปัญหาอีกหมวดในบริเวณใกล้กัน เช่น ขยะตกค้างทำให้สัตว์จรมาคุ้ยและมีกลิ่น ทุกความเชื่อมโยงรอเจ้าหน้าที่ยืนยัน"
        />
        <Stat
          label="ค่า AI ต่อเรื่อง"
          value={cost ? (cost.thb !== null ? baht(cost.thb) : num(cost.tokens)) : "–"}
          sub={cost ? (cost.thb !== null ? `${num(cost.tokens)} โทเคน` : "โทเคน (ยังไม่ได้ตั้งราคา)") : undefined}
          help="คำนวณจากจำนวนโทเคนจริงที่ AI ใช้ คูณราคาที่ตั้งไว้ ถ้ายังไม่ได้ตั้งราคาจะแสดงเฉพาะจำนวนโทเคน"
        />
      </StatBand>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <Card aria-labelledby="tickets-title">
          <CardHeader
            title={
              <>
                {view === "all" ? "รายการใบงาน" : VIEWS[view].label} <span className="tabular-nums text-muted-foreground">{rows.length}</span>
              </>
            }
            titleId="tickets-title"
            action={<Toggletip label="ลำดับรายการ">เรียงจากระดับที่เร่งด่วนที่สุด แล้วตามจำนวนผู้แจ้ง และเวลาที่แจ้งล่าสุด</Toggletip>}
          />
          {rows.length > 0 ? (
            <ul className="fade-in divide-y divide-border border-t border-border pb-2">
              {rows.map((t) => (
                <TicketRow key={t.id} t={t} />
              ))}
            </ul>
          ) : (
            <CardContent>
              {overview.tickets.length === 0 ? (
                <EmptyState icon="file" title="ยังไม่มีใบงาน">
                  เลือกไฟล์ในการ์ดนำเข้าเรื่อง แล้วกดนำเข้าและวิเคราะห์ ใบงานจะขึ้นที่นี่ทีละเรื่อง
                </EmptyState>
              ) : (
                <EmptyState
                  icon="circleCheck"
                  title={`ไม่มีใบงาน${VIEWS[view].label}`}
                  action={
                    <ButtonLink href="/" variant="outline">
                      ดูใบงานทั้งหมด
                    </ButtonLink>
                  }
                />
              )}
            </CardContent>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <IntakePanel sources={sources} />
        </div>
      </div>
    </div>
  );
}
