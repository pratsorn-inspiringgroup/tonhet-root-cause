// ค่าการแสดงผลที่ผู้ใช้เลือก (ตัวอักษรใหญ่ / ทดสอบขาวดำ) ใช้ร่วมกันระหว่าง layout และปุ่มตั้งค่า

export type DisplayKey = "textSize" | "grayscale";

export const DISPLAY_ON: Record<DisplayKey, string> = { textSize: "large", grayscale: "on" };

export const DISPLAY_KEYS: Record<DisplayKey, string> = {
  textSize: "tonhet:text-size",
  grayscale: "tonhet:grayscale",
};

/** รันใน <head> ก่อนวาดหน้า เพื่อไม่ให้ขนาดตัวอักษรกระพริบ */
export const DISPLAY_INIT_SCRIPT = `try{var d=document.documentElement;var t=localStorage.getItem(${JSON.stringify(
  DISPLAY_KEYS.textSize,
)});if(t)d.dataset.textSize=t;var g=localStorage.getItem(${JSON.stringify(
  DISPLAY_KEYS.grayscale,
)});if(g)d.dataset.grayscale=g}catch(e){}`;
