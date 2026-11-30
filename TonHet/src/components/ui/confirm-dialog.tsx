"use client";

import { useId, useRef, type ReactNode } from "react";
import { Button, type ButtonVariant } from "./button";

// ยืนยันก่อนทำสิ่งที่ย้อนกลับไม่ได้ ใช้ <dialog> ของเบราว์เซอร์ (กัก focus และปิดด้วย Esc ให้เอง)

export function ConfirmDialog({
  trigger,
  title,
  body,
  confirmLabel,
  onConfirm,
  disabled,
  triggerVariant = "outline",
  triggerClassName,
}: {
  trigger: ReactNode;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  triggerVariant?: ButtonVariant;
  triggerClassName?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const bodyId = useId();

  return (
    <>
      <Button
        variant={triggerVariant}
        className={triggerClassName}
        disabled={disabled}
        onClick={() => ref.current?.showModal()}
      >
        {trigger}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="dialog m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-border bg-background p-6 text-foreground shadow-float"
      >
        <h2 id={titleId} className="text-2xl font-semibold">
          {title}
        </h2>
        <div id={bodyId} className="mt-2 text-lg leading-relaxed text-muted-foreground">
          {body}
        </div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="outline" onClick={() => ref.current?.close()} autoFocus>
            ยกเลิก
          </Button>
          <Button
            variant="ink"
            onClick={() => {
              ref.current?.close();
              onConfirm();
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </dialog>
    </>
  );
}
