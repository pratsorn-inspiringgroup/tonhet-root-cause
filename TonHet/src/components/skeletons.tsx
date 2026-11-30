import { cn } from "@/lib/cn";
import { Card } from "./ui/card";

// โครงรอโหลดที่รูปร่างตรงกับหน้าจริง เนื้อหาจริงมาแทนที่โดยไม่ขยับ

function Bone({ className }: { className?: string }) {
  return <span aria-hidden className={cn("block animate-pulse rounded-md bg-muted motion-reduce:animate-none", className)} />;
}

function HeaderSkeleton() {
  return (
    <>
      <div className="rounded-2xl bg-brand px-6 pt-5 pb-16 max-md:-mx-4 max-md:-mt-4 max-md:rounded-none">
        <span className="block h-10 w-48 rounded-md bg-white/15" />
        <span className="mt-3 block h-6 w-80 max-w-full rounded-md bg-white/10" />
        <span className="mt-5 flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="h-11 w-28 rounded-lg bg-white/10" />
          ))}
        </span>
      </div>
      <div className="relative mx-4 -mt-10 grid grid-cols-2 gap-4 rounded-xl border border-border bg-background px-5 py-4 shadow-float md:grid-cols-4 lg:mx-6">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex flex-col gap-2">
            <Bone className="h-5 w-24" />
            <Bone className="h-9 w-20" />
          </span>
        ))}
      </div>
    </>
  );
}

export function OverviewSkeleton() {
  return (
    <div role="status" aria-label="กำลังโหลดใบงาน" className="flex flex-col">
      <HeaderSkeleton />
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <Card className="pb-2">
          <div className="px-5 pt-5 pb-3">
            <Bone className="h-7 w-40" />
          </div>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex min-h-20 items-center gap-4 border-t border-border px-5 py-3">
              <Bone className="h-9 w-32" />
              <span className="flex flex-1 flex-col gap-2">
                <Bone className="h-6 w-3/5" />
                <Bone className="h-5 w-2/5" />
              </span>
            </div>
          ))}
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <Bone className="h-7 w-32" />
          <Bone className="h-16 w-full" />
          <Bone className="h-16 w-full" />
          <Bone className="h-11 w-full" />
        </Card>
      </div>
      <span className="sr-only">กำลังโหลด</span>
    </div>
  );
}

export function TicketSkeleton() {
  return (
    <div role="status" aria-label="กำลังโหลดใบงาน" className="flex flex-col">
      <HeaderSkeleton />
      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex flex-col gap-6">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="flex flex-col gap-3 p-5">
              <Bone className="h-7 w-36" />
              <Bone className="h-6 w-4/5" />
              <Bone className="h-6 w-3/5" />
              <Bone className="h-11 w-48" />
            </Card>
          ))}
        </div>
        <Card className="flex flex-col gap-4 p-5">
          <Bone className="h-7 w-32" />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <span key={i} className="flex items-center gap-3">
              <Bone className="size-7 rounded-full" />
              <Bone className="h-6 flex-1" />
            </span>
          ))}
        </Card>
      </div>
      <span className="sr-only">กำลังโหลด</span>
    </div>
  );
}

export function EvalSkeleton() {
  return (
    <div role="status" aria-label="กำลังโหลดผลวัด" className="flex flex-col gap-6">
      <Bone className="h-10 w-64" />
      <Card className="grid gap-6 p-5 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex flex-col gap-3">
            <Bone className="h-6 w-40" />
            <Bone className="h-12 w-28" />
            <Bone className="h-6 w-full" />
          </span>
        ))}
      </Card>
      <span className="sr-only">กำลังโหลด</span>
    </div>
  );
}
