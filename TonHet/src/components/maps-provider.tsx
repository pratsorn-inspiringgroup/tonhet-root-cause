"use client";

import { APIProvider } from "@vis.gl/react-google-maps";

export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
export const GOOGLE_MAPS_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

/**
 * ครอบเฉพาะส่วนที่มีแผนที่ (ตอนนี้คือหน้า /tickets/[id]) หน้าอื่นไม่โหลดสคริปต์ Google Maps
 * ไม่มี key = ไม่โหลด ให้ผู้เรียกแสดงข้อความแทน (ดู ticket-map.tsx)
 */
export function MapsProvider({ children }: { children: React.ReactNode }) {
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="th" region="TH">
      {children}
    </APIProvider>
  );
}
