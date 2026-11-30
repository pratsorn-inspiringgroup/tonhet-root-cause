import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai } from "next/font/google";
import { InlineScript } from "@/components/inline-script";
import { AppSidebar } from "@/components/app-sidebar";
import { InputModality } from "@/components/input-modality";
import { MapsProvider } from "@/components/maps-provider";
import { SWRegister } from "@/components/sw-register";
import { DISPLAY_INIT_SCRIPT } from "@/lib/display";
import "./globals.css";

const plex = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: { default: "ต้นเหตุ", template: "%s · ต้นเหตุ" },
  description: "ระบบเสริมหลังบ้านของสำนักงานเขต หาต้นเหตุของปัญหาที่ถูกแจ้งซ้ำ (ข้อมูลจำลอง)",
  appleWebApp: { capable: true, title: "ต้นเหตุ", statusBarStyle: "default" },
  icons: { apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#1d5e3b",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={plex.variable} suppressHydrationWarning>
      <body className="min-h-dvh bg-background text-lg text-foreground antialiased">
        <InlineScript html={DISPLAY_INIT_SCRIPT} />
        <a
          href="#main"
          className="sr-only z-50 rounded-lg bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          ข้ามไปเนื้อหาหลัก
        </a>
        <MapsProvider>
          <AppSidebar />
          <main id="main" tabIndex={-1} className="min-w-0 px-4 py-4 outline-none lg:py-3 lg:pr-4 lg:pl-[19.75rem]">
            {children}
          </main>
        </MapsProvider>
        <InputModality />
        <SWRegister />
      </body>
    </html>
  );
}
