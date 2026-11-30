"use client";

import { useEffect } from "react";

// บอก CSS ว่าตอนนี้ใช้คีย์บอร์ดหรือเมาส์ เพื่อแสดงกรอบ focus เฉพาะตอนใช้คีย์บอร์ด
const KEYS = ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter", " ", "Escape", "Home", "End"];

export function InputModality() {
  useEffect(() => {
    const root = document.documentElement;
    const kb = (e: KeyboardEvent) => {
      if (KEYS.includes(e.key)) root.dataset.input = "keyboard";
    };
    const ptr = () => {
      root.dataset.input = "pointer";
    };
    window.addEventListener("keydown", kb, true);
    window.addEventListener("pointerdown", ptr, true);
    return () => {
      window.removeEventListener("keydown", kb, true);
      window.removeEventListener("pointerdown", ptr, true);
    };
  }, []);
  return null;
}
