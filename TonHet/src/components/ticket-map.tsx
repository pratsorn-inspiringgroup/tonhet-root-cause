"use client";

import { AdvancedMarker, APILoadingStatus, Map, Pin, useApiLoadingStatus } from "@vis.gl/react-google-maps";
import Link from "next/link";
import type { Urgency } from "@/lib/api/types";
import { cn } from "@/lib/cn";
import { GOOGLE_MAPS_API_KEY, GOOGLE_MAPS_MAP_ID, MapsProvider } from "./maps-provider";
import { Icon } from "./ui/icon";

// แผนที่หน้าใบงาน (FR5.8): หมุดของเรื่องที่รวมเข้ามา และของใบงานที่โยงกันด้วยต้นเหตุ
// ไม่มี key หรือโหลดไม่ได้ → ซ่อนแผนที่และบอกเป็นภาษาไทย ส่วนอื่นของหน้ายังใช้ได้
// แผนที่ไม่ใช่ทางเดียว: รายการใต้แผนที่บอกตำแหน่งเดียวกันเป็นข้อความและลิงก์

export interface MapPoint {
  id: string;
  label: string;
  lat: number;
  lng: number;
  kind: "complaint" | "related";
  href?: string;
  urgency?: Urgency;
}

const URGENCY_PIN: Record<Urgency, string> = {
  1: "var(--u1-solid)",
  2: "var(--u2-solid)",
  3: "var(--u3-solid)",
  4: "var(--u4-solid)",
};

function Unavailable({ message }: { message: string }) {
  return (
    <p role="status" className="flex items-start gap-2 rounded-lg bg-muted px-4 py-3 text-lg text-muted-foreground">
      <Icon name="mapPin" className="mt-1" />
      {message}
    </p>
  );
}

function MapCanvas({ points }: { points: MapPoint[] }) {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return <Unavailable message="โหลดแผนที่ไม่ได้ ส่วนอื่นของหน้ายังใช้ได้ตามปกติ" />;
  }

  const lats = points.map((p) => p.lat);
  const lngs = points.map((p) => p.lng);
  const pad = 0.0015;
  const bounds = {
    north: Math.max(...lats) + pad,
    south: Math.min(...lats) - pad,
    east: Math.max(...lngs) + pad,
    west: Math.min(...lngs) - pad,
  };

  return (
    // ไม่ใช้ aria-hidden เพราะในแผนที่มีปุ่มซูมที่กด Tab ไปถึงได้ (ชื่อปุ่มเป็นไทยจาก language="th" ใน MapsProvider)
    <div role="region" aria-label="แผนที่ตำแหน่ง (ตำแหน่งเดียวกันอยู่ในรายการใต้แผนที่)" className="relative h-72 overflow-hidden rounded-lg bg-muted">
      <Map
        mapId={GOOGLE_MAPS_MAP_ID}
        defaultBounds={bounds}
        gestureHandling="cooperative"
        disableDefaultUI
        zoomControl
        clickableIcons={false}
      >
        {points.map((p, i) => (
          <AdvancedMarker key={p.id} position={{ lat: p.lat, lng: p.lng }} title={p.label} zIndex={p.kind === "complaint" ? 2 : 1}>
            {p.kind === "complaint" ? (
              <Pin background="var(--brand)" borderColor="var(--brand-hover)" glyphColor="white" glyph={String(i + 1)} />
            ) : (
              <Pin
                background={p.urgency ? URGENCY_PIN[p.urgency] : "var(--u4-solid)"}
                borderColor="var(--ink)"
                glyphColor="var(--ink)"
                scale={0.9}
              />
            )}
          </AdvancedMarker>
        ))}
      </Map>
      {status !== APILoadingStatus.LOADED && (
        <span className="absolute inset-0 grid place-items-center text-lg text-muted-foreground">กำลังโหลดแผนที่</span>
      )}
    </div>
  );
}

export function TicketMap({ points }: { points: MapPoint[] }) {
  const mine = points.filter((p) => p.kind === "complaint");
  const related = points.filter((p) => p.kind === "related");

  return (
    <div className="flex flex-col gap-3">
      {points.length === 0 ? (
        <Unavailable message="เรื่องในใบงานนี้ไม่มีพิกัด จึงไม่ขึ้นแผนที่" />
      ) : !GOOGLE_MAPS_API_KEY ? (
        <Unavailable message="ยังไม่ได้ตั้งค่าแผนที่ ดูตำแหน่งจากรายการด้านล่างแทน" />
      ) : (
        <MapsProvider>
          <MapCanvas points={points} />
        </MapsProvider>
      )}

      {points.length > 0 && (
        <ul className="flex flex-col gap-1 text-base">
          {mine.map((p, i) => (
            <li key={p.id} className="flex items-center gap-2">
              <span
                aria-hidden
                className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-sm font-semibold text-brand-foreground tabular-nums"
              >
                {i + 1}
              </span>
              <a href={`#${p.id}`} className="truncate underline-offset-4 hover:underline">
                <span className="font-semibold tabular-nums">{p.id}</span> {p.label}
              </a>
            </li>
          ))}
          {related.map((p) => (
            <li key={p.id} className="flex items-center gap-2">
              <span
                aria-hidden
                className={cn("size-6 shrink-0 rounded-full border-2 border-ink")}
                style={{ background: p.urgency ? URGENCY_PIN[p.urgency] : "var(--u4-solid)" }}
              />
              {p.href ? (
                <Link href={p.href} className="truncate underline-offset-4 hover:underline">
                  ใบงานที่เกี่ยวข้อง · {p.label}
                </Link>
              ) : (
                <span className="truncate">ใบงานที่เกี่ยวข้อง · {p.label}</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
