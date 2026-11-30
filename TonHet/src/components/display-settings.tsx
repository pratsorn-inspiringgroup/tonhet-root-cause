"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./ui/icon";

// ตั้งค่าการแสดงผลสำหรับเจ้าหน้าที่สายตาไม่ดี และไว้ทดสอบว่าไม่พึ่งสีอย่างเดียว
// ค่าเก็บใน localStorage และสคริปต์ใน layout ตั้งค่าก่อนวาดหน้าแรก (ไม่กระพริบ)

import { DISPLAY_KEYS as STORE, DISPLAY_ON as ON, type DisplayKey as Key } from "@/lib/display";

// อ่านค่าจาก data-* บน <html> ซึ่งสคริปต์ใน layout ตั้งไว้แล้วก่อน hydrate
function subscribe(onChange: () => void) {
  const obs = new MutationObserver(onChange);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-text-size", "data-grayscale"] });
  return () => obs.disconnect();
}

function useSetting(key: Key) {
  const on = useSyncExternalStore(
    subscribe,
    () => document.documentElement.dataset[key] === ON[key],
    () => false,
  );
  const toggle = () => {
    const next = !on;
    const root = document.documentElement;
    if (next) root.dataset[key] = ON[key];
    else delete root.dataset[key];
    try {
      if (next) localStorage.setItem(STORE[key], ON[key]);
      else localStorage.removeItem(STORE[key]);
    } catch {
      // โหมดส่วนตัวบางเบราว์เซอร์เขียน localStorage ไม่ได้: ใช้ได้เฉพาะหน้านี้
    }
  };
  return [on, toggle] as const;
}

function SettingToggle({ icon, label, settingKey }: { icon: IconName; label: string; settingKey: Key }) {
  const [on, toggle] = useSetting(settingKey);
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={toggle}
      className={cn(
        "flex h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-lg transition-colors active:scale-[0.98]",
        on ? "bg-ink text-white" : "hover:bg-muted",
      )}
    >
      <Icon name={icon} className={on ? "text-brand-glyph" : "text-muted-foreground"} />
      <span className="flex-1">{label}</span>
      <span className={cn("text-base font-medium", on ? "text-brand-glyph" : "text-muted-foreground")}>
        {on ? "เปิด" : "ปิด"}
      </span>
    </button>
  );
}

export function DisplaySettings() {
  return (
    <div className="flex flex-col gap-1">
      <SettingToggle icon="type" label="ตัวอักษรใหญ่" settingKey="textSize" />
      <SettingToggle icon="contrast" label="ทดสอบขาวดำ" settingKey="grayscale" />
    </div>
  );
}
