import type { Metadata } from "next";
import { connection } from "next/server";
import { ErrorCard } from "@/components/page-parts";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { getApi } from "@/lib/api";
import { humanMessage } from "@/lib/api/errors";
import type { EvalResult } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { dateTime, num } from "@/lib/format";

export const metadata: Metadata = { title: "วัดผล" };

// หน้า /eval: 3 ตัวเลขจากการรันจริงเทียบเฉลย (การเทียบทำฝั่งเซิร์ฟเวอร์ หน้านี้แค่แสดงผล)
// Signature: stat row แบบ Stripe + N-blocks แสดง "ได้กี่จากกี่"

function Blocks({ filled, total, extra = 0, label }: { filled: number; total: number; extra?: number; label: string }) {
  return (
    <span role="img" aria-label={label} className="flex flex-wrap gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("size-5 rounded-sm", i < filled ? "bg-brand" : "border-2 border-border-strong")} />
      ))}
      {Array.from({ length: extra }, (_, i) => (
        <span key={`x${i}`} className="size-5 rounded-sm border-2 border-dashed border-u2" />
      ))}
    </span>
  );
}

function Metric({ n, title, value, children }: { n: number; title: string; value: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 px-5 py-2 md:border-l md:border-border md:first:border-l-0">
      <h2 className="flex items-center gap-2 text-lg font-medium text-muted-foreground">
        <span className="grid size-7 place-items-center rounded-full bg-brand text-base font-semibold text-brand-foreground tabular-nums">
          {n}
        </span>
        {title}
      </h2>
      <p className="text-4xl leading-tight font-semibold tabular-nums">{value}</p>
      {children}
    </div>
  );
}

export default async function EvalPage() {
  await connection();
  let r: EvalResult;
  try {
    r = await (await getApi()).getEval();
  } catch (e) {
    return <ErrorCard message={humanMessage(e)} />;
  }

  const diff = r.tickets.system - r.tickets.reference;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-1 pt-2">
        <h1 className="text-3xl font-bold">วัดผลเทียบเฉลย</h1>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-lg text-muted-foreground">
          <span>
            นับเฉพาะ{r.counted !== null && <> <span className="font-semibold text-foreground tabular-nums">{num(r.counted)}</span></>} เรื่องตั้งต้น ไม่นับเรื่องที่นำเข้าสด
          </span>
          {r.runAt && <time dateTime={r.runAt}>รันเมื่อ {dateTime(r.runAt)}</time>}
          {r.model && <span>โมเดล {r.model}</span>}
        </p>
      </header>

      <Card aria-label="ผลวัด" className="grid gap-y-6 py-4 md:grid-cols-3">
        <Metric
          n={1}
          title="รวมเรื่องซ้ำถูกกลุ่ม"
          value={
            <>
              {num(r.duplicateGroups.matched)} <span className="text-2xl font-medium text-muted-foreground">จาก {num(r.duplicateGroups.total)} กลุ่ม</span>
            </>
          }
        >
          <Blocks
            filled={r.duplicateGroups.matched}
            total={r.duplicateGroups.total}
            label={`ตรง ${r.duplicateGroups.matched} จาก ${r.duplicateGroups.total} กลุ่ม`}
          />
        </Metric>
        <Metric
          n={2}
          title="จำนวนใบงาน"
          value={
            <>
              {num(r.tickets.system)} <span className="text-2xl font-medium text-muted-foreground">เทียบเฉลย {num(r.tickets.reference)}</span>
            </>
          }
        >
          <p className="flex items-center gap-2 text-lg">
            <Icon name={diff === 0 ? "circleCheck" : "info"} />
            {diff === 0 ? "เท่าเฉลย" : diff > 0 ? `มากกว่าเฉลย ${num(diff)} ใบ` : `น้อยกว่าเฉลย ${num(-diff)} ใบ`}
          </p>
        </Metric>
        <Metric
          n={3}
          title="ต้นเหตุถูกต้อง"
          value={
            <>
              {num(r.links.matched)} <span className="text-2xl font-medium text-muted-foreground">จาก {num(r.links.total)} รายการ</span>
            </>
          }
        >
          <Blocks
            filled={r.links.matched}
            total={r.links.total}
            extra={r.links.extra}
            label={`ตรง ${r.links.matched} จาก ${r.links.total} รายการ และพบเพิ่มที่เฉลยไม่มี ${r.links.extra} รายการ`}
          />
          <p className="text-lg text-muted-foreground">
            พบเพิ่มที่เฉลยไม่มี <span className="font-semibold text-foreground tabular-nums">{num(r.links.extra)}</span> รายการ (กรอบเส้นประ)
          </p>
        </Metric>
      </Card>

      <Card aria-labelledby="how-title">
        <CardHeader title="วิธีนับ" titleId="how-title" />
        <CardContent>
          <ul className="flex max-w-[70ch] flex-col gap-2 text-lg leading-relaxed">
            <li>เฉลยใช้เทียบผลบนหน้านี้เท่านั้น ไม่ส่งกลับไปให้ AI หรือขั้นตอนวิเคราะห์</li>
            <li>กลุ่มเรื่องซ้ำนับว่าตรงเมื่อระบบรวมเรื่องชุดเดียวกับเฉลยไว้ในใบงานเดียว</li>
            <li>ต้นเหตุนับว่าตรงเมื่อใบงานต้นเหตุและใบงานที่เป็นผลตรงกับเฉลย</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
