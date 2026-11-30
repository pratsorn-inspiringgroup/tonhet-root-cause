import type { Metadata, Viewport } from "next";
import { MapsProvider } from "@/components/maps-provider";
import { SWRegister } from "@/components/sw-register";
import "./globals.css";

export const metadata: Metadata = {
  title: "TonHet",
  description: "",
  appleWebApp: { capable: true, title: "TonHet", statusBarStyle: "default" },
  icons: { apple: "/icon-192.png" },
};

export const viewport: Viewport = {
  themeColor: "#2563eb",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className="h-full antialiased">
      <body className="h-full">
        <MapsProvider>{children}</MapsProvider>
        <SWRegister />
      </body>
    </html>
  );
}
