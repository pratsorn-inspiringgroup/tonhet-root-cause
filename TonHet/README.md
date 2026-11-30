# TonHet

Next.js 16 + Tailwind 4 + PWA + Google Maps

```bash
npm install
cp .env.example .env.local      # ใส่ NEXT_PUBLIC_GOOGLE_MAPS_API_KEY
npm run dev                     # http://localhost:3000
```

## มีอะไรตั้งไว้แล้ว

- `src/components/maps-provider.tsx` — `APIProvider` ครอบทั้งแอปใน `layout.tsx` แล้ว หน้าไหนก็ใช้ `<Map>`, `<AdvancedMarker>`, `<InfoWindow>`, `useMap()` จาก `@vis.gl/react-google-maps` ได้เลย (ต้องเป็น client component)
- `src/app/page.tsx` — แผนที่เต็มจอ (ลบ/แก้ได้เลย)
- PWA: `src/app/manifest.ts`, `public/sw.js`, `public/icon-*.png` (SW ทำงานเฉพาะ `npm run build && npm start`)

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | dev server |
| `npm run dev:https` | dev แบบ HTTPS (ทดสอบ geolocation/PWA บนมือถือ) |
| `npm run build && npm start` | production |
| `npm run typecheck` | ตรวจ type |

Deploy: Vercel → ตั้ง env `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` (ค่า `NEXT_PUBLIC_*` ถูกฝังตอน build ถ้าแก้ต้อง redeploy)
