"use client";

import { Map } from "@vis.gl/react-google-maps";
import { GOOGLE_MAPS_MAP_ID } from "@/components/maps-provider";

export default function Home() {
  return (
    <main className="h-dvh">
      <Map
        mapId={GOOGLE_MAPS_MAP_ID}
        defaultCenter={{ lat: 13.7563, lng: 100.5018 }}
        defaultZoom={12}
        gestureHandling="greedy"
      />
    </main>
  );
}
