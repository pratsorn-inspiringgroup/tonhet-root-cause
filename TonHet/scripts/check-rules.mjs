// npm run check:rules (FR10.1, FR6.3, NFR4)
// fail เมื่อ:
//   1. พบคำต้องห้ามของส่วนวัดผลในโค้ดใต้ src/ นอก src/app/eval/ และ src/app/api/eval/
//   2. มีไฟล์ .env (ยกเว้น .env.example) อยู่ใน git
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const srcDir = path.join(appDir, "src");
// ประกอบคำจากชิ้นส่วน เพื่อไม่ให้ไฟล์นี้เองมีคำต้องห้าม
const WORDS = [["ex", "pected"].join(""), ["root", "Cause", "Links"].join("")];
const PATTERN = new RegExp(WORDS.join("|"));
const ALLOWED = [path.join(srcDir, "app", "eval") + path.sep, path.join(srcDir, "app", "api", "eval") + path.sep];

const problems = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ts|tsx|js|jsx|mjs|cjs|json)$/.test(name) && !ALLOWED.some((a) => full.startsWith(a))) {
      readFileSync(full, "utf8").split(/\r?\n/).forEach((line, i) => {
        if (PATTERN.test(line)) problems.push(`${path.relative(appDir, full)}:${i + 1}: พบคำของส่วนวัดผลนอกหน้า /eval`);
      });
    }
  }
}
walk(srcDir);

let tracked = [];
try {
  tracked = execFileSync("git", ["ls-files"], { cwd: appDir, encoding: "utf8" }).split(/\r?\n/);
} catch {
  problems.push("เรียก git ls-files ไม่ได้ จึงตรวจไฟล์ .env ไม่ได้");
}
for (const f of tracked) {
  const base = f.split("/").pop() ?? "";
  if (/^\.env/.test(base) && base !== ".env.example") problems.push(`${f}: ไฟล์ env อยู่ใน git`);
}

if (problems.length) {
  console.error(`check:rules ไม่ผ่าน ${problems.length} จุด`);
  for (const p of problems) console.error("  " + p);
  process.exit(1);
}
console.log("check:rules ผ่าน");
