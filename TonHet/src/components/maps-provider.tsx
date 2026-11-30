"use client";

import { APIProvider } from "@vis.gl/react-google-maps";

export const GOOGLE_MAPS_API_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
export const GOOGLE_MAPS_MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "DEMO_MAP_ID";

/** ครอบทั้งแอปไว้ใน layout แล้ว — หน้าไหนก็ใช้ <Map>, <AdvancedMarker>, useMap() ได้เลย */
export function MapsProvider({ children }: { children: React.ReactNode }) {
  if (!GOOGLE_MAPS_API_KEY) {
    console.warn("ยังไม่ได้ใส่ NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ใน .env.local");
  }
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="th" region="TH">
      {children}
    </APIProvider>
  );
}
