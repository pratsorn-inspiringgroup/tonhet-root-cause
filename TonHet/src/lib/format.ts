const TZ = "Asia/Bangkok";

const rtf = new Intl.RelativeTimeFormat("th", { numeric: "auto" });
const dtf = new Intl.DateTimeFormat("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: TZ });
const nf = new Intl.NumberFormat("th-TH");

/** "2 ชั่วโมงที่ผ่านมา" ใช้คำเต็ม ไม่ย่อ เพื่อให้โปรแกรมอ่านหน้าจออ่านถูก */
export function relativeTime(iso: string, now = Date.now()): string {
  const diff = (new Date(iso).getTime() - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 60) return "เมื่อสักครู่";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

/** "30 พ.ย. 2569 10:30" */
export function dateTime(iso: string): string {
  return dtf.format(new Date(iso));
}

export function num(n: number): string {
  return nf.format(n);
}

export function seconds(ms: number): string {
  if (ms < 100) return "ไม่ถึง 0.1 วินาที";
  return `${(ms / 1000).toLocaleString("th-TH", { maximumFractionDigits: 1 })} วินาที`;
}

export function baht(n: number): string {
  return new Intl.NumberFormat("th-TH", {
    style: "currency",
    currency: "THB",
    maximumFractionDigits: n < 1 ? 4 : 2,
  }).format(n);
}
