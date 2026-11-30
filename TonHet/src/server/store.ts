import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import type { AnalysisStore } from "@/shared/types";
import { BASELINE_FILE, STORE_DIR, STORE_FILE } from "./config";

// ที่เก็บผลวิเคราะห์เป็นไฟล์ JSON ฝั่ง server (FR8.1, TASKS B1.4)
// - อ่านและเขียนทั้งไฟล์ เขียนไฟล์ชั่วคราวแล้ว rename เพื่อไม่ให้ไฟล์ขาดครึ่ง
// - ทุกการแก้ผ่าน updateStore ที่เข้าคิวทีละงาน กันการเขียนทับกันเมื่อวิเคราะห์พร้อมกัน
// - ผลในไฟล์นี้เป็นผลของการรันจริงในวันแข่งเท่านั้น โฟลเดอร์นี้อยู่ใน .gitignore

export function emptyStore(): AnalysisStore {
  return { analyzedAt: null, model: null, complaints: [], tickets: [], links: [], steps: [] };
}

async function readJson(file: string): Promise<AnalysisStore | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as AnalysisStore;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw e;
  }
}

async function writeJson(file: string, data: AnalysisStore): Promise<void> {
  await mkdir(STORE_DIR, { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await rename(tmp, file);
}

// คิวเดียวของทั้ง process เก็บบน globalThis เพราะ dev server อาจโหลดโมดูลซ้ำ
const g = globalThis as unknown as { __tonhetStoreQueue?: Promise<unknown> };

function enqueue<T>(fn: () => Promise<T>): Promise<T> {
  const prev = g.__tonhetStoreQueue ?? Promise.resolve();
  const next = prev.then(fn, fn);
  g.__tonhetStoreQueue = next.catch(() => undefined);
  return next;
}

export async function readStore(): Promise<AnalysisStore> {
  return (await readJson(STORE_FILE)) ?? emptyStore();
}

/** แก้ที่เก็บผลแบบอ่าน แก้ เขียน ในคิวเดียว คืนค่าที่ fn คืน */
export function updateStore<T>(fn: (s: AnalysisStore) => T | Promise<T>): Promise<T> {
  return enqueue(async () => {
    const s = (await readJson(STORE_FILE)) ?? emptyStore();
    const out = await fn(s);
    await writeJson(STORE_FILE, s);
    return out;
  });
}

export function replaceStore(s: AnalysisStore): Promise<void> {
  return enqueue(() => writeJson(STORE_FILE, s));
}

export async function readBaseline(): Promise<AnalysisStore | null> {
  return readJson(BASELINE_FILE);
}

export function saveBaseline(s: AnalysisStore): Promise<void> {
  return enqueue(() => writeJson(BASELINE_FILE, s));
}
