"use client";

import { useId, useSyncExternalStore } from "react";
import { DISPLAY_ATTR, DISPLAY_KEYS, DISPLAY_ON, type DisplayKey } from "@/lib/display";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./ui/icon";

// โหมดการแสดงผลที่ผู้ใช้เปิดเอง ค่าเริ่มต้นปิดหมด (หน้าเว็บสีเต็มตามปกติ)
// ตัวอักษรใหญ่ / กรอบนำสายตา สำหรับเจ้าหน้าที่สายตาไม่ดีหรืออ่านแล้วหลงบรรทัด และ ทดสอบขาวดำ ไว้ตรวจว่าไม่พึ่งสีอย่างเดียว

const ATTRS = Object.values(DISPLAY_ATTR);

function subscribe(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ATTRS });
  return () => obs.disconnect();
}

function useSetting(key: DisplayKey) {
  const on = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset[key] === DISPLAY_ON[key],
    () => false,
  );
  const toggle = () => {
    const next = !on;
    const root = document.documentElement;
    if (next) root.dataset[key] = DISPLAY_ON[key];
    else delete root.dataset[key];
    try {
      if (next) localStorage.setItem(DISPLAY_KEYS[key], DISPLAY_ON[key]);
      else localStorage.removeItem(DISPLAY_KEYS[key]);
    } catch {
      // บางเบราว์เซอร์ในโหมดส่วนตัวเขียน localStorage ไม่ได้: ใช้ได้เฉพาะหน้านี้
    }
  };
  return [on, toggle] as const;
}

function SettingSwitch({ icon, label, hint, settingKey }: { icon: IconName; label: string; hint?: string; settingKey: DisplayKey }) {
  const [on, toggle] = useSetting(settingKey);
  const hintId = useId();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-describedby={hint ? hintId : undefined}
      onClick={toggle}
      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-1.5 text-left text-lg transition-colors hover:bg-muted active:scale-[0.98]"
    >
      <Icon name={icon} className={on ? "text-brand" : "text-muted-foreground"} />
      <span className="flex min-w-0 flex-1 flex-col">
        {label}
        {hint && (
          <span id={hintId} className="text-base leading-snug text-muted-foreground">
            {hint}
          </span>
        )}
      </span>
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition-colors",
          on ? "bg-brand" : "bg-border-strong",
        )}
      >
        <span
          className={cn(
            "grid size-5 place-items-center rounded-full bg-white shadow-sm transition-transform",
            on ? "translate-x-[1.125rem]" : "translate-x-0.5",
          )}
        >
          {on && <Icon name="check" className="size-3 text-brand" />}
        </span>
      </span>
    </button>
  );
}

export function DisplaySettings() {
  return (
    <div className="flex flex-col gap-1">
      <SettingSwitch icon="type" label="ตัวอักษรใหญ่" settingKey="textSize" />
      <SettingSwitch icon="eye" label="กรอบนำสายตา" hint="ขึ้นกรอบรอบส่วนที่กำลังอ่าน" settingKey="frame" />
      <SettingSwitch icon="contrast" label="ทดสอบขาวดำ" settingKey="grayscale" />
    </div>
  );
}
