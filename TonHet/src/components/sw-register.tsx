"use client";
import { useEffect } from "react";

export function SWRegister() {
  useEffect(() => {
    // ลงทะเบียนเฉพาะ production เพื่อไม่ให้ cache กวนตอน dev
    if (process.env.NODE_ENV !== "production") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
    }
  }, []);
  return null;
}
