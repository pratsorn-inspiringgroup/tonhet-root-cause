import Link from "next/link";
import type { CauseLink, Complaint, Impact, TicketDetail, TicketRef } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { dateTime, relativeTime } from "@/lib/format";
import { CATEGORIES, categoryName } from "@/lib/reference";
import { ChannelLabel, LanguageBadge, LevelMeter, ReviewBadge, Tag, UrgencyBadge, UrgencyInline } from "./badges";
import { EmptyState } from "./page-parts";
import { ReviewButtons } from "./ticket-actions";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Icon, type IconName } from "./ui/icon";
import { Toggletip } from "./ui/toggletip";

// ส่วนต่างๆ ของหน้าใบงาน: ต้นเหตุ → ถ้ายังไม่แก้ → งานแก้ทั้งจุด → เรื่องที่รวมเข้ามา
// Signature ของหน้า: ลำดับต้นเหตุแบบ timeline มีเลขขั้นบนเส้นบาง (จาก Upwork milestones)

function TicketChip({ t, current }: { t: TicketRef | undefined; current: boolean }) {
  if (!t) return null;
  const body = (
    <>
      <UrgencyInline level={t.urgency} />
      <span className="text-muted-foreground">·</span>
      <span className="truncate">
        {CATEGORIES[t.category].name} <span className="text-muted-foreground">{t.address}</span>
      </span>
    </>
  );
  if (current) {
    return (
      <span className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg bg-brand-tint px-3 text-lg">
        <span className="font-semibold">ใบงานนี้</span>
        <span className="text-muted-foreground">·</span>
        <span className="truncate">{CATEGORIES[t.category].name}</span>
      </span>
    );
  }
  return (
    <Link
      href={`/tickets/${t.id}`}
      className="group inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg border border-border px-3 text-lg transition-colors hover:bg-muted"
    >
      {body}
      <Icon name="chevronRight" className="text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}

function ChainStep({ n, title, icon, last, children }: { n: number; title: string; icon: IconName; last?: boolean; children: React.ReactNode }) {
  return (
    <li className="relative flex gap-4 pb-5 last:pb-0">
      {!last && <span aria-hidden className="absolute top-11 bottom-0 left-[1.125rem] w-px bg-brand/30" />}
      <span className="relative z-10 grid size-9 shrink-0 place-items-center rounded-full bg-brand text-lg font-semibold text-brand-foreground tabular-nums shadow-[0_0_0_4px_var(--background)]">
        {n}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-2 pt-1">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <Icon name={icon} className="text-brand" />
          {title}
        </h3>
        {children}
      </div>
    </li>
  );
}

function EvidenceList({ link }: { link: CauseLink }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="flex flex-wrap items-center gap-x-2 text-base text-muted-foreground">
        หลักฐานที่ AI อ้าง
        <span>
          · ผ่านการตรวจ <span className="font-semibold text-foreground tabular-nums">{link.evidenceCheck.kept}</span>
        </span>
        <span>
          · ถูกตัด <span className="font-semibold text-foreground tabular-nums">{link.evidenceCheck.dropped}</span>
        </span>
      </p>
      <ul className="flex flex-wrap gap-2">
        {link.evidence.map((e) => (
          <li key={e.complaintId}>
            <a
              href={`#${e.complaintId}`}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-muted px-3 text-base hover:bg-border"
            >
              <span className="font-semibold tabular-nums">{e.complaintId}</span>
              <ChannelLabel channel={e.channel} />
              <time dateTime={e.reportedAt} title={dateTime(e.reportedAt)} className="text-muted-foreground">
                {relativeTime(e.reportedAt)}
              </time>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CauseSection({ d }: { d: TicketDetail }) {
  const id = d.ticket.id;
  const self: TicketRef = { id, category: d.ticket.category, urgency: d.ticket.urgency, address: d.ticket.address };
  const refOf = (tid: string) => (tid === id ? self : d.related[tid]);
  const predicted = d.impact?.kind === "items" ? d.impact.items.filter((i) => i.status === "อาจลามต่อ") : [];

  return (
    <Card id="cause" aria-labelledby="cause-title" className="scroll-mt-6">
      <CardHeader
        title="ต้นเหตุ"
        titleId="cause-title"
        action={
          <Toggletip label="ต้นเหตุ">
            AI ดูใบงานที่อยู่ใกล้กันแล้วเสนอว่าใบงานไหนเป็นต้นเหตุของใบงานไหน AI เสนอ แต่เจ้าหน้าที่เป็นคนตัดสินด้วยปุ่มยืนยันหรือไม่ใช่
          </Toggletip>
        }
      />
      <CardContent className="flex flex-col gap-8">
        {d.links.length === 0 && (
          <EmptyState icon="link" title={d.causeInsufficient ? "หลักฐานไม่พอ" : "ไม่พบความเชื่อมโยงต้นเหตุ"}>
            {d.causeInsufficient
              ? "AI ตอบว่าหลักฐานยังไม่พอจะสรุปว่าใบงานนี้เกี่ยวกับใบงานอื่น"
              : "ไม่มีใบงานหมวดที่เกี่ยวข้องในระยะ 300 ม. ภายใน 7 วัน"}
          </EmptyState>
        )}

        {d.links.map((link) => {
          const isCause = link.causeTicketId === id;
          return (
            <article key={link.id} data-read="" aria-label={`ความเชื่อมโยงต้นเหตุ ${link.id}`} className="flex flex-col gap-5">
              <ol className="flex flex-col">
                <ChainStep n={1} title="ต้นเหตุ" icon="link">
                  <TicketChip t={refOf(link.causeTicketId)} current={isCause} />
                  <p className="text-xl leading-relaxed text-pretty">{link.cause}</p>
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base text-muted-foreground">
                    <LevelMeter label="ความมั่นใจ" level={link.confidence} />
                    <span>AI เสนอ</span>
                  </p>
                </ChainStep>
                <ChainStep n={2} title={`ลามไปแล้ว ${link.effectTicketIds.length} ใบงาน`} icon="arrowDown" last={!isCause || predicted.length === 0}>
                  <ul className="flex flex-col gap-2">
                    {link.effectTicketIds.map((tid) => (
                      <li key={tid}>
                        <TicketChip t={refOf(tid)} current={tid === id} />
                      </li>
                    ))}
                  </ul>
                </ChainStep>
                {isCause && predicted.length > 0 && (
                  <ChainStep n={3} title="อาจลามต่อ" icon="circleDashed" last>
                    <ul className="flex flex-col gap-1 text-lg">
                      {predicted.map((p) => (
                        <li key={p.effect} className="flex flex-wrap items-center gap-2">
                          {p.effect}
                          {(p.aiPredicted ?? true) && <Tag tone="info" icon="circleDashed">AI คาดการณ์</Tag>}
                        </li>
                      ))}
                    </ul>
                  </ChainStep>
                )}
              </ol>

              <EvidenceList link={link} />

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                <span className="flex flex-wrap items-center gap-2 text-base text-muted-foreground">
                  <ReviewBadge status={link.review.status} />
                  {link.review.at && <time dateTime={link.review.at}>{dateTime(link.review.at)}</time>}
                </span>
                <ReviewButtons linkId={link.id} status={link.review.status} />
              </div>
            </article>
          );
        })}
      </CardContent>
    </Card>
  );
}

function ImpactItem({ item, d }: { item: Impact; d: TicketDetail }) {
  const escalate = item.category === "people" && item.likelihood === "สูง" && item.within === "24 ชม.";
  const existing = item.existingTicketId ? d.related[item.existingTicketId] : undefined;
  return (
    <li data-read="" className="flex flex-col gap-1.5 py-4 first:pt-0 last:pb-0">
      <p className="text-xl font-semibold text-pretty">{item.effect}</p>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-muted-foreground">
        <Tag tone={item.category === "people" ? "danger" : "brand"} icon={item.category === "people" ? "users" : undefined}>
          {categoryName(item.category)}
        </Tag>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <Icon name="clock" className="size-4" />
          ภายใน <span className="font-semibold text-foreground">{item.within}</span>
        </span>
        <LevelMeter label="โอกาส" level={item.likelihood} />
        {(item.aiPredicted ?? item.status === "อาจลามต่อ") && <Tag tone="info" icon="circleDashed">AI คาดการณ์</Tag>}
        {escalate && (
          <Tag tone="danger" icon="circleArrowUp" className="font-semibold">
            ควรพิจารณาเลื่อนระดับ
          </Tag>
        )}
      </p>
      <p className="text-lg leading-relaxed text-muted-foreground">{item.reason}</p>
      {(existing || item.evidence.length > 0) && (
        <p className="flex flex-wrap items-center gap-2 text-base">
          {existing && <TicketChip t={existing} current={false} />}
          {item.evidence.map((e) => (
            <a key={e} href={`#${e}`} className="inline-flex min-h-11 items-center rounded-lg bg-muted px-3 font-semibold tabular-nums hover:bg-border">
              {e}
            </a>
          ))}
        </p>
      )}
    </li>
  );
}

export function ImpactSection({ d }: { d: TicketDetail }) {
  const items = d.impact?.kind === "items" ? d.impact.items : [];
  const spread = items.filter((i) => i.status === "ลามไปแล้ว");
  const maybe = items.filter((i) => i.status === "อาจลามต่อ");

  return (
    <Card id="impact" aria-labelledby="impact-title" className="scroll-mt-6">
      <CardHeader
        title="ถ้ายังไม่แก้"
        titleId="impact-title"
        action={
          <Toggletip label="ถ้ายังไม่แก้">
            AI ประเมินว่าถ้ายังไม่แก้ ปัญหาจะลามไปเป็นอะไร ภายในเมื่อไหร่ และโอกาสแค่ไหน ข้อที่ยังไม่มีใครแจ้งติดป้าย AI คาดการณ์ ระบบไม่เลื่อนระดับให้เอง
          </Toggletip>
        }
      />
      <CardContent className="flex flex-col gap-6">
        {!d.impact && (
          <EmptyState icon="hourglass" title="ยังประเมินไม่เสร็จ">
            {d.error ?? "ใบงานนี้รอวิเคราะห์"}
          </EmptyState>
        )}
        {d.impact?.kind === "insufficient" && (
          <EmptyState icon="info" title="ข้อมูลไม่พอ">
            AI ตอบว่าข้อมูลในใบงานยังไม่พอจะประเมินว่าปัญหาจะลามไปเป็นอะไร
          </EmptyState>
        )}
        {[
          { title: "ลามไปแล้ว", icon: "arrowDown" as const, list: spread },
          { title: "อาจลามต่อ", icon: "circleDashed" as const, list: maybe },
        ]
          .filter((g) => g.list.length > 0)
          .map((g) => (
            <section key={g.title} aria-label={g.title} className="flex flex-col gap-2">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <Icon name={g.icon} className="text-muted-foreground" />
                {g.title} <span className="tabular-nums text-muted-foreground">{g.list.length}</span>
              </h3>
              <ul className="divide-y divide-border">
                {g.list.map((item) => (
                  <ImpactItem key={item.effect} item={item} d={d} />
                ))}
              </ul>
            </section>
          ))}
      </CardContent>
    </Card>
  );
}

export function FixSection({ d }: { d: TicketDetail }) {
  const fix = d.fix;
  const link = fix?.linkId ? d.links.find((l) => l.id === fix.linkId) : undefined;
  const isCause = link?.causeTicketId === d.ticket.id;
  const covered = link ? 1 + link.effectTicketIds.length : 1;
  // "พร้อมส่งทีม" เฉพาะเมื่อยืนยันต้นเหตุครบทุกรายการ (readyToDispatch) ยืนยันแล้วบางรายการยังถือว่ารอ
  const ready = fix?.readyToDispatch ?? link?.review.status === "confirmed";
  const dispatch = ready ? "confirmed" : link?.review.status === "rejected" ? "rejected" : "pending";

  return (
    <Card id="fix" aria-labelledby="fix-title" className="scroll-mt-6">
      <CardHeader title="งานแก้ทั้งจุด" titleId="fix-title" />
      <CardContent className="flex flex-col gap-4">
        {!fix && (
          <EmptyState icon="wrench" title="ยังไม่มีงานที่เสนอ">
            {d.ticket.status === "analyzed" ? "AI ยังไม่เสนองานสำหรับใบงานนี้" : "จะเสนอหลังวิเคราะห์เสร็จ"}
          </EmptyState>
        )}
        {fix && (
          <>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <p className="max-w-[60ch] text-xl leading-relaxed font-semibold text-pretty">{fix.work}</p>
              {link && (
                <span className="flex flex-col items-end gap-1" aria-label={`แก้ครั้งเดียว ครอบคลุม ${covered} ใบงาน`}>
                  <span aria-hidden className="flex gap-1">
                    {Array.from({ length: covered }, (_, i) => (
                      <span key={i} className="size-4 rounded-sm bg-brand" />
                    ))}
                  </span>
                  <span className="text-base text-muted-foreground">
                    ครอบคลุม <span className="font-semibold text-foreground tabular-nums">{covered}</span> ใบงาน
                  </span>
                </span>
              )}
            </div>
            <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="users" className="size-4" />
                <span className="font-medium text-foreground">{fix.team}</span>
              </span>
              <Tag tone={fix.priority === "ด่วนที่สุด" ? "danger" : fix.priority === "ด่วน" ? "warning" : "neutral"}>ลำดับ {fix.priority}</Tag>
            </p>
            <p className="text-lg leading-relaxed text-muted-foreground">{fix.reason}</p>

            {link && !isCause && (
              <p className="flex flex-wrap items-center gap-2 text-lg">
                แก้ที่ใบงานต้นเหตุ
                <TicketChip t={d.related[link.causeTicketId]} current={false} />
              </p>
            )}

            {link && (
              <p
                className={cn(
                  "pop flex items-center gap-2 self-start rounded-md px-3 py-2 text-lg font-medium",
                  dispatch === "confirmed"
                    ? "bg-success-solid text-white"
                    : dispatch === "rejected"
                      ? "bg-danger-tint text-u1"
                      : "bg-warning-tint text-u2",
                )}
                key={dispatch}
              >
                {dispatch === "confirmed" && (
                  <>
                    <Icon name="circleCheck" />
                    พร้อมส่งทีม
                  </>
                )}
                {dispatch === "pending" && (
                  <>
                    <Icon name="hourglass" />
                    <a href="#cause" className="underline underline-offset-4">
                      รอเจ้าหน้าที่ยืนยันต้นเหตุ
                    </a>
                    ก่อนส่งทีม
                  </>
                )}
                {dispatch === "rejected" && (
                  <>
                    <Icon name="circleX" />
                    ต้นเหตุถูกปฏิเสธ ทบทวนงานแก้ก่อนส่งทีม
                  </>
                )}
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ComplaintItem({ c }: { c: Complaint }) {
  const foreign = c.lang && c.lang !== "th";
  return (
    <li id={c.id} data-read="" className="flex scroll-mt-6 flex-col gap-2 py-4 first:pt-0 last:pb-0 target:bg-brand-tint">
      <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-muted-foreground">
        <ChannelLabel channel={c.channel} className="font-semibold text-foreground" />
        <time dateTime={c.reportedAt} title={dateTime(c.reportedAt)}>
          {relativeTime(c.reportedAt)}
        </time>
        <span className="tabular-nums">{c.id}</span>
        {c.needsHumanCheck ? (
          // AI ขอให้คนตรวจ: แสดงคู่กับภาษาของเรื่องเสมอ (รวมภาษาไทย) ให้รู้ว่าต้องหาคนอ่านภาษาไหน
          <span className="inline-flex flex-wrap items-center gap-2">
            <Tag tone="warning" icon="eye" className="font-semibold">
              ให้เจ้าหน้าที่ตรวจ
            </Tag>
            <LanguageBadge code={c.lang} showThai />
          </span>
        ) : (
          <LanguageBadge code={c.lang} />
        )}
        {c.classification && <UrgencyBadge level={c.classification.urgency} className="h-8 text-base" />}
      </p>

      {c.classification?.summaryTh && (
        <p className="text-xl leading-relaxed text-pretty">
          {foreign && <span className="font-semibold">สรุปภาษาไทย: </span>}
          {c.classification.summaryTh}
        </p>
      )}
      <blockquote lang={c.lang} className="rounded-lg bg-muted px-4 py-3 text-lg leading-relaxed">
        <span className="block text-base font-medium text-muted-foreground" lang="th">
          ข้อความเดิมของผู้แจ้ง
        </span>
        {c.text}
      </blockquote>
      {c.imageCaption && (
        <p className="flex items-start gap-2 text-lg text-muted-foreground">
          <Icon name="image" className="mt-1.5" />
          {c.imageCaption}
        </p>
      )}

      {(c.classification || c.mergeReason) && (
        <section
          aria-label={`เหตุผลของ AI สำหรับเรื่อง ${c.id}`}
          className="rounded-lg bg-brand-tint px-4 py-3 ring-1 ring-brand/25 ring-inset"
        >
          <h4 className="flex items-center gap-2 text-lg font-semibold text-brand">
            <span aria-hidden className="grid size-8 place-items-center rounded-full bg-brand text-brand-foreground">
              <Icon name="lightbulb" className="size-5" />
            </span>
            เหตุผลของ AI
          </h4>
          <dl className="mt-3 flex flex-col gap-3">
            {c.classification && (
              <div className="flex flex-col gap-1">
                <dt className="flex flex-wrap items-center gap-2 text-base text-muted-foreground">
                  จัดเป็น
                  <span className="inline-flex h-8 items-center rounded-md bg-background px-2 font-semibold text-brand">
                    {CATEGORIES[c.classification.category].name}
                  </span>
                  <UrgencyInline level={c.classification.urgency} />
                  {!c.classification.isComplaint && <Tag tone="warning">ไม่ใช่เรื่องร้องเรียน</Tag>}
                </dt>
                <dd className="text-lg leading-relaxed font-medium text-pretty text-foreground">{c.classification.reason}</dd>
              </div>
            )}
            {c.mergeReason && (
              <div className="flex flex-col gap-1 border-t border-brand/15 pt-3">
                <dt className="flex items-center gap-2 text-base text-muted-foreground">
                  <Icon name="link" className="size-4 text-brand" />
                  รวมเข้าใบงานนี้เพราะ
                </dt>
                <dd className="text-lg leading-relaxed font-medium text-pretty text-foreground">{c.mergeReason}</dd>
              </div>
            )}
          </dl>
        </section>
      )}
    </li>
  );
}

export function ComplaintsSection({ d }: { d: TicketDetail }) {
  return (
    <Card id="complaints" aria-labelledby="complaints-title" className="scroll-mt-6">
      <CardHeader
        title={
          <>
            เรื่องที่รวมเข้ามา <span className="tabular-nums text-muted-foreground">{d.ticket.complaints.length}</span>
          </>
        }
        titleId="complaints-title"
      />
      <CardContent>
        <ul className="divide-y divide-border">
          {d.ticket.complaints.map((c) => (
            <ComplaintItem key={c.id} c={c} />
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
