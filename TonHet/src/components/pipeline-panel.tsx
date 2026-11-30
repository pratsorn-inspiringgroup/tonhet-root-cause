import type { CauseLink, Cost, PipelineStep } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { baht, dateTime, num, seconds } from "@/lib/format";
import { STEPS } from "@/lib/reference";
import { Card, CardContent, CardHeader } from "./ui/card";
import { Icon, Spinner, type IconName } from "./ui/icon";
import { Toggletip } from "./ui/toggletip";

// แผงขั้นตอน AI: 6 ขั้นชื่อไทย พร้อมสถานะ เวลา โทเคน และผลสรุปของขั้น

const STATUS: Record<PipelineStep["status"], { icon: IconName; word: string }> = {
  done: { icon: "circleCheck", word: "เสร็จ" },
  running: { icon: "loader", word: "กำลังทำ" },
  waiting: { icon: "circleDashed", word: "รอ" },
  failed: { icon: "circleX", word: "ไม่สำเร็จ" },
  skipped: { icon: "circleSlash", word: "ข้าม" },
};

export function PipelinePanel({
  steps,
  cost,
  links,
  model,
  analyzedAt,
  action,
  complaints = 0,
}: {
  steps: PipelineStep[];
  cost: Cost;
  /** จำนวนเรื่องในใบงาน ใช้คิดค่า AI ต่อเรื่อง */
  complaints?: number;
  links: CauseLink[];
  model?: string;
  analyzedAt?: string;
  action?: React.ReactNode;
}) {
  const byId = new Map(steps.map((s) => [s.step, s]));
  const kept = links.reduce((n, l) => n + l.evidenceCheck.kept, 0);
  const dropped = links.reduce((n, l) => n + l.evidenceCheck.dropped, 0);

  return (
    <Card aria-labelledby="pipeline-title">
      <CardHeader title="ขั้นตอน AI" titleId="pipeline-title" />
      <CardContent className="flex flex-col gap-4">
        <ol className="relative flex flex-col">
          {STEPS.map((def, i) => {
            const s = byId.get(def.id) ?? { step: def.id, status: "waiting" as const };
            const st = STATUS[s.status];
            const last = i === STEPS.length - 1;
            return (
              <li key={def.id} className="relative flex gap-3 pb-4 last:pb-0">
                {!last && <span aria-hidden className="absolute top-8 bottom-0 left-[0.9rem] w-px bg-border" />}
                <span
                  className={cn(
                    "relative z-10 grid size-7 shrink-0 place-items-center rounded-full bg-background",
                    s.status === "failed"
                      ? "text-u1"
                      : s.status === "done"
                        ? "text-success"
                        : s.status === "running"
                          ? "text-info"
                          : "text-muted-foreground",
                  )}
                >
                  {s.status === "running" ? <Spinner className="size-6" /> : <Icon name={st.icon} className="size-6" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-lg">
                    <span className="font-semibold">
                      <span className="tabular-nums">{i + 1}.</span> {def.name}
                    </span>
                    <span
                      className={cn(
                        "text-base font-medium",
                        s.status === "failed"
                          ? "text-u1"
                          : s.status === "done"
                            ? "text-success"
                            : s.status === "running"
                              ? "text-info"
                              : "text-muted-foreground",
                      )}
                    >
                      {st.word}
                    </span>
                    {!def.byAi && <span className="text-base text-muted-foreground">· ใช้โค้ด ไม่ใช้ AI</span>}
                  </p>
                  {s.summary && <p className="text-base leading-relaxed">{s.summary}</p>}
                  {(s.ms !== undefined || s.inputTokens !== undefined) && (
                    <p className="text-base text-muted-foreground tabular-nums">
                      {s.ms !== undefined && seconds(s.ms)}
                      {s.inputTokens !== undefined && ` · ${num(s.inputTokens + (s.outputTokens ?? 0))} โทเคน`}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {links.length > 0 && (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border pt-3 text-base">
            <span className="inline-flex items-center gap-1 text-success">
              <Icon name="circleCheck" className="size-4" />
              หลักฐานผ่าน <span className="font-semibold tabular-nums">{kept}</span>
            </span>
            <span className={cn("inline-flex items-center gap-1", dropped ? "text-u1" : "text-muted-foreground")}>
              <Icon name="circleX" className="size-4" />
              ถูกตัด <span className="font-semibold tabular-nums">{dropped}</span>
            </span>
            <Toggletip label="การตรวจหลักฐาน">
              โค้ดตรวจว่ารหัสเรื่องที่ AI อ้างมีอยู่จริงและอยู่ในใบงานที่อ้าง ตัวที่ไม่มีจริงถูกตัดทิ้ง ถ้าตัดแล้วไม่เหลือหลักฐาน ความเชื่อมโยงนั้นจะไม่แสดง
            </Toggletip>
          </p>
        )}

        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 border-t border-border pt-3 text-base">
          <dt className="text-muted-foreground">ค่า AI ใบนี้</dt>
          <dd className="font-medium tabular-nums">
            {cost.thb !== null ? `${baht(cost.thb)} · ` : ""}
            {num(cost.inputTokens + cost.outputTokens)} โทเคน
          </dd>
          {complaints > 0 && (
            <>
              <dt className="text-muted-foreground">ค่า AI ต่อเรื่อง</dt>
              <dd className="font-medium tabular-nums">
                {cost.thb !== null
                  ? baht(cost.thb / complaints)
                  : `${num(Math.round((cost.inputTokens + cost.outputTokens) / complaints))} โทเคน (ยังไม่ได้ตั้งราคา)`}
              </dd>
            </>
          )}
          {model && (
            <>
              <dt className="text-muted-foreground">โมเดล</dt>
              <dd className="font-medium">{model}</dd>
            </>
          )}
          {analyzedAt && (
            <>
              <dt className="text-muted-foreground">วิเคราะห์เมื่อ</dt>
              <dd className="font-medium">
                <time dateTime={analyzedAt}>{dateTime(analyzedAt)}</time>
              </dd>
            </>
          )}
        </dl>
        {action}
      </CardContent>
    </Card>
  );
}
