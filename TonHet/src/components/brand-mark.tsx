import { useId } from "react";
import { cn } from "@/lib/cn";

// โลโก้ TonHet V03 แบบ Primary (พื้นไล่สี + ริบบิ้นไล่สี + ขอบบาง + จุดทองมีแสง)
// เปลี่ยนสีกรมท่า/ฟ้าของชุดแบรนด์เป็นเขียวป่าของเว็บ (--ink, --brand-glyph) จุดทองคงไว้เป็นสีเน้น "ต้นเหตุ"
// ใช้ตัวแปรสีจาก globals.css ถ้าปรับธีม โลโก้เปลี่ยนตาม
const SURFACE_FROM = "oklch(0.33 0.06 var(--brand-h))";
const SURFACE_TO = "var(--ink)";
const RIBBON_FROM = "var(--brand-foreground)";
const RIBBON_MID = "var(--brand-glyph)";
const RIBBON_TO = "oklch(0.68 0.11 158)";
const LINE = "var(--brand-glyph)";
const GOLD = "#FFD586";

export function BrandMark({ className }: { className?: string }) {
  const id = useId();
  const surface = `${id}-surface`;
  const ribbon = `${id}-ribbon`;
  return (
    <svg viewBox="0 0 256 256" aria-hidden focusable="false" className={cn("shrink-0", className)}>
      <defs>
        <linearGradient id={ribbon} x1="0" y1="0" x2="0.86" y2="1">
          <stop style={{ stopColor: RIBBON_FROM }} />
          <stop offset=".55" style={{ stopColor: RIBBON_MID }} />
          <stop offset="1" style={{ stopColor: RIBBON_TO }} />
        </linearGradient>
        <linearGradient id={surface} x2="1" y2="1">
          <stop style={{ stopColor: SURFACE_FROM }} />
          <stop offset="1" style={{ stopColor: SURFACE_TO }} />
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill={`url(#${surface})`} />
      <rect
        x="1.5"
        y="1.5"
        width="253"
        height="253"
        rx="54.5"
        fill="none"
        strokeWidth="3"
        style={{ stroke: LINE, strokeOpacity: 0.22 }}
      />
      <path
        d="M57 151 L112 198 M200 143 L174 174 L112 198"
        fill="none"
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: LINE }}
      />
      <g style={{ fill: LINE }}>
        <circle cx="57" cy="151" r="7" />
        <circle cx="200" cy="143" r="7" />
      </g>
      <g fill={`url(#${ribbon})`}>
        <path d="M43 89 C43 67 62 51 85 51 H150 C132 58 120 69 109 79 C100 87 91 89 77 89 Z" />
        <path d="M112 101 C112 73 136 51 165 51 H213 C209 75 192 89 168 89 H157 V136 C157 161 138 181 112 190 Z" />
      </g>
      <circle cx="112" cy="198" r="19" fill={GOLD} opacity=".13" />
      <circle cx="112" cy="198" r="10.5" fill={GOLD} />
    </svg>
  );
}
