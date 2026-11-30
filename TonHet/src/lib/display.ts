// โหมดการแสดงผลที่ผู้ใช้เลือกเอง (ค่าเริ่มต้นปิดทั้งหมด = หน้าเว็บสีเต็มตามปกติ)
// ใช้ร่วมกันระหว่างสคริปต์ก่อนวาดหน้าใน layout และปุ่มตั้งค่าในแถบข้าง

export type DisplayKey = "textSize" | "contrast" | "grayscale";

/** ชื่อ data-* บน <html> ตามที่ CSS ใช้ */
export const DISPLAY_ATTR: Record<DisplayKey, string> = {
  textSize: "data-text-size",
  contrast: "data-contrast",
  grayscale: "data-grayscale",
};

export const DISPLAY_ON: Record<DisplayKey, string> = { textSize: "large", contrast: "high", grayscale: "on" };

export const DISPLAY_KEYS: Record<DisplayKey, string> = {
  textSize: "tonhet:text-size",
  contrast: "tonhet:contrast",
  grayscale: "tonhet:grayscale",
};

const ALL = Object.keys(DISPLAY_KEYS) as DisplayKey[];

/** รันก่อนวาดหน้า เพื่อไม่ให้หน้ากระพริบตอนเปิดโหมด */
export const DISPLAY_INIT_SCRIPT = `try{var d=document.documentElement;${ALL.map(
  (k) => `var v_${k}=localStorage.getItem(${JSON.stringify(DISPLAY_KEYS[k])});if(v_${k})d.dataset.${k}=v_${k};`,
).join("")}}catch(e){}`;
