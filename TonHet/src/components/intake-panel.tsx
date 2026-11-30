"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { importJobAction, reanalyzeAllAction, resetDemoAction, startImportAction, type ActionResult } from "@/app/actions";
import type { ImportJob, ImportSource } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { stepName } from "@/lib/reference";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader } from "./ui/card";
import { ConfirmDialog } from "./ui/confirm-dialog";
import { Icon, Spinner } from "./ui/icon";

// การ์ด "นำเข้าเรื่อง" (เลือกไฟล์ตัวอย่างหรืออัปโหลด → แถบความคืบหน้าทีละเรื่อง) และการ์ด "เดโม"
// ทั้งสองใช้แถบความคืบหน้าเดียวกัน จึงอยู่ใน component เดียว

const FIELD_TH: Record<string, string> = {
  id: "รหัสเรื่อง",
  channel: "ช่องทาง",
  text: "ข้อความ",
  reportedAt: "เวลาที่แจ้ง",
};
const MAX_BYTES = 900_000; // Server Action รับได้ราว 1 MB
const POLL_MS = 1_000; // สัญญา API ให้ถามความคืบหน้าทุก 1 วินาที

/** ข้อความทั้งไฟล์ ไม่ parse ที่หน้าเว็บ ฝั่งที่รับเป็นคนบอกว่าผิดตรงไหน */
type Upload = { name: string; content: string };

export function IntakePanel({ sources }: { sources: ImportSource[] }) {
  const router = useRouter();
  const [choice, setChoice] = useState<string>(sources[0]?.id ?? "upload");
  const [upload, setUpload] = useState<Upload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [job, setJob] = useState<ImportJob | null>(null);
  const [pending, startTransition] = useTransition();
  const fileId = useId();
  const groupId = useId();
  const doneCount = useRef(0);

  const running = !!job && !job.done;
  const busy = pending || running;

  // ถามความคืบหน้าทุก 1 วินาทีจนเสร็จ และรีเฟรชรายการใบงานทุกครั้งที่มีเรื่องวิเคราะห์เสร็จเพิ่ม
  useEffect(() => {
    const jobId = job?.id;
    if (!job || job.done || !jobId) return;
    const t = setInterval(async () => {
      const res = await importJobAction(jobId);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      const next = res.data;
      if (!next) {
        // งานหายจากเซิร์ฟเวอร์ (เช่น รีสตาร์ต): หยุดถาม แล้วโหลดรายการใบงานล่าสุด
        setJob((prev) => prev && { ...prev, done: true });
        router.refresh();
        return;
      }
      if (next.progress.done !== doneCount.current || next.done) {
        doneCount.current = next.progress.done;
        router.refresh();
      }
      // ชื่อไฟล์และเรื่องที่ข้ามรู้ตั้งแต่ตอนเริ่ม API จริงไม่ส่งซ้ำตอนถามความคืบหน้า
      setJob((prev) => prev && { ...next, fileName: prev.fileName, skipped: prev.skipped });
    }, POLL_MS);
    return () => clearInterval(t);
  }, [job, router]);

  const begin = (fn: () => Promise<ActionResult<ImportJob>>) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) {
        setError(res.message);
        return;
      }
      doneCount.current = 0;
      setJob(res.data);
      if (res.data.done) router.refresh();
    });
  };

  const onFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (file.size > MAX_BYTES) {
      setError("ไฟล์ใหญ่เกิน 900 KB แบ่งเป็นหลายไฟล์แล้วนำเข้าทีละไฟล์");
      return;
    }
    try {
      setUpload({ name: file.name, content: await file.text() });
      setChoice("upload");
    } catch {
      setUpload(null);
      setError(`อ่านไฟล์ ${file.name} จากเครื่องไม่ได้ ลองเลือกไฟล์ใหม่`);
    }
  };

  const submit = () => {
    if (choice === "upload") {
      if (!upload) {
        setError("ยังไม่ได้เลือกไฟล์จากเครื่อง");
        return;
      }
      begin(() => startImportAction({ fileName: upload.name, content: upload.content }));
    } else {
      begin(() => startImportAction({ sourceId: choice }));
    }
  };

  const options = [
    ...sources.map((s) => ({
      id: s.id,
      title: s.fileName,
      meta: [s.count !== undefined && `${s.count} เรื่อง`, s.note].filter(Boolean).join(" · "),
    })),
    ...(upload ? [{ id: "upload", title: upload.name, meta: "ไฟล์จากเครื่อง" }] : []),
  ];

  return (
    <>
      <Card aria-labelledby={`${groupId}-title`}>
        <CardHeader title="นำเข้าเรื่อง" titleId={`${groupId}-title`} />
        <CardContent className="flex flex-col gap-4">
          <fieldset className="flex flex-col" disabled={busy}>
            <legend className="mb-2 text-base font-medium text-muted-foreground">เลือกไฟล์</legend>
            <ul className="flex flex-col divide-y divide-border overflow-hidden rounded-lg">
              {options.map((o) => {
                const checked = choice === o.id;
                return (
                  <li key={o.id}>
                    <label
                      className={cn(
                        "flex min-h-16 cursor-pointer items-center gap-3 px-3 py-2 transition-colors",
                        checked ? "bg-brand-tint" : "hover:bg-muted",
                      )}
                    >
                      <input
                        type="radio"
                        name={`${groupId}-source`}
                        value={o.id}
                        checked={checked}
                        onChange={() => setChoice(o.id)}
                        className="peer sr-only"
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "grid size-6 shrink-0 place-items-center rounded-full border-2 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                          checked ? "border-ink bg-ink text-brand-glyph" : "border-input",
                        )}
                      >
                        {checked && <Icon name="check" className="size-4" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-lg font-medium">{o.title}</span>
                        <span className="block text-base text-muted-foreground">{o.meta}</span>
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>

          <div>
            <input
              id={fileId}
              type="file"
              accept="application/json,.json"
              disabled={busy}
              onChange={(e) => {
                void onFile(e.target.files?.[0]);
                e.target.value = "";
              }}
              className="peer sr-only"
            />
            <label
              htmlFor={fileId}
              className={cn(
                "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-input px-4 text-lg font-medium hover:bg-muted",
                "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring",
                "peer-disabled:pointer-events-none peer-disabled:opacity-55",
              )}
            >
              <Icon name="upload" />
              อัปโหลดไฟล์ JSON จากเครื่อง
            </label>
          </div>

          <Button variant="primary" className="w-full" onClick={submit} disabled={busy}>
            {pending ? <Spinner /> : <Icon name="file" />}
            นำเข้าและวิเคราะห์
          </Button>

          {error && (
            <p role="alert" className="flex items-start gap-2 text-lg text-u1">
              <Icon name="octagonAlert" className="mt-1" />
              {error}
            </p>
          )}

          {job && <JobProgress job={job} />}
        </CardContent>
      </Card>

      <Card aria-labelledby={`${groupId}-demo`}>
        <CardHeader title="เดโม" titleId={`${groupId}-demo`} />
        <CardContent className="flex flex-col gap-3">
          <ConfirmDialog
            trigger={
              <>
                <Icon name="rotateCcw" />
                รีเซ็ตเดโม
              </>
            }
            triggerClassName="w-full"
            disabled={busy}
            title="รีเซ็ตเดโม?"
            body="ลบเรื่องที่นำเข้าสดและคำตอบ ยืนยัน / ไม่ใช่ ทั้งหมด แล้วกลับไปที่ผลวิเคราะห์เรื่องตั้งต้น ไม่เรียก AI ใหม่"
            confirmLabel="รีเซ็ตเดโม"
            onConfirm={() =>
              startTransition(async () => {
                setError(null);
                const res = await resetDemoAction();
                if (res.ok) {
                  setJob(null);
                  setNotice("รีเซ็ตแล้ว กลับไปที่ผลวิเคราะห์เรื่องตั้งต้น");
                } else setError(res.message);
              })
            }
          />
          <ConfirmDialog
            trigger={
              <>
                <Icon name="refresh" />
                วิเคราะห์ใหม่ทั้งหมด
              </>
            }
            triggerClassName="w-full"
            disabled={busy}
            title="วิเคราะห์ใหม่ทั้งหมด?"
            body="ส่งเรื่องตั้งต้นทั้งหมดให้ AI วิเคราะห์ใหม่ ใช้เวลาหลายนาทีและมีค่า AI ผลวิเคราะห์เดิมจะถูกแทนที่"
            confirmLabel="วิเคราะห์ใหม่ทั้งหมด"
            onConfirm={() => begin(() => reanalyzeAllAction())}
          />
          {notice && (
            <p role="status" className="pop flex items-center gap-2 text-lg">
              <Icon name="circleCheck" />
              {notice}
            </p>
          )}
        </CardContent>
      </Card>
    </>
  );
}

function JobProgress({ job }: { job: ImportJob }) {
  const { total, done, failed, step } = job.progress;
  // API จริงนับเฉพาะขั้นจัดหมวด ครบทุกเรื่องแล้วยังมีขั้นอื่นต่อ แถบจึงไม่เต็มจนกว่างานจะจบ
  const pct = job.done ? 100 : total ? Math.min(95, Math.round(((done + failed) / total) * 100)) : 0;
  // ไม่มีสถานะรายเรื่อง (API จริง) บอกขั้นที่กำลังทำแทน
  const live = job.items.length === 0;
  const stepNote =
    job.done || !live ? "" : step ? ` · ขั้น${stepName(step)}` : total > 0 && done + failed >= total ? " · กำลังรวมเรื่องซ้ำและหาต้นเหตุ" : "";

  return (
    <section aria-label="ความคืบหน้าการนำเข้า" className="fade-in flex flex-col gap-3 border-t border-border pt-4">
      {/* ความคืบหน้าและ "นำเข้าเสร็จ" ประกาศผ่าน role="status" ส่วน error ใช้ role="alert" ด้านล่าง */}
      <p role="status" aria-atomic="true" className="flex items-center gap-2 text-lg font-medium">
        {job.done ? <Icon name={job.error ? "circleX" : "circleCheck"} className={job.error ? "text-u1" : undefined} /> : <Spinner />}
        {job.done
          ? `นำเข้าเสร็จ ${done} เรื่อง${job.skipped.length ? ` · ข้าม ${job.skipped.length} เรื่อง` : ""}${failed ? ` · รอวิเคราะห์ ${failed} เรื่อง` : ""}`
          : `วิเคราะห์แล้ว ${done} จาก ${total} เรื่อง${stepNote}`}
      </p>
      {job.error && (
        <p role="alert" className="flex items-start gap-2 text-lg text-u1">
          <Icon name="octagonAlert" className="mt-1" />
          {job.error}
        </p>
      )}
      <div
        role="progressbar"
        aria-label={`ความคืบหน้า ${job.fileName}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-3 overflow-hidden rounded-full bg-muted"
      >
        <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>

      {job.items.length > 0 && (
        <ol className="flex max-h-64 flex-col gap-1 overflow-y-auto text-base">
          {job.items.map((item) => (
            <li key={item.complaintId} className="flex min-h-9 items-center gap-2">
              {item.status === "done" && <Icon name="circleCheck" className="text-foreground" />}
              {item.status === "running" && <Spinner className="text-foreground" />}
              {item.status === "waiting" && <Icon name="circleDashed" className="text-muted-foreground" />}
              {item.status === "failed" && <Icon name="circleX" className="text-u1" />}
              <span className="font-medium tabular-nums">{item.complaintId}</span>
              <span className="text-muted-foreground">
                {item.status === "done" && "เสร็จ"}
                {item.status === "waiting" && "รอคิว"}
                {item.status === "running" && (item.step ? stepName(item.step) : "กำลังวิเคราะห์")}
                {item.status === "failed" && (item.error ?? "AI ไม่ตอบ กดลองใหม่ที่หน้าใบงาน")}
              </span>
            </li>
          ))}
        </ol>
      )}

      {job.skipped.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="text-lg font-semibold">เรื่องที่ข้าม</h3>
          <ul className="flex flex-col gap-1 text-base">
            {job.skipped.map((s, i) => (
              <li key={`${s.index}-${i}`} className="flex items-start gap-2">
                <Icon name="circleSlash" className="mt-1 text-muted-foreground" />
                {s.message ? (
                  <span>{s.message}</span>
                ) : (
                  <span>
                    <span className="font-medium tabular-nums">{s.id ?? `รายการที่ ${s.index + 1}`}</span>{" "}
                    {s.missing.map((m) => (FIELD_TH[m] ? `ขาด${FIELD_TH[m]} (${m})` : m)).join(", ")}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
