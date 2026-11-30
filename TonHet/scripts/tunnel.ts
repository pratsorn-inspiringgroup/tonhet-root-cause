// bun run tunnel: build แอป เปิด next start แล้วเปิด Cloudflare Quick Tunnel ให้ได้ลิงก์สาธารณะ
// เลือกพอร์ต: bun run tunnel -- --port 3030 (ไม่ใส่ใช้ env PORT หรือ 3000)
// ระหว่างรัน กด r = build ใหม่ (ลิงก์เดิม) / q = ออก (รองรับแป้นภาษาไทย: พ = r, ๆ = q)
// ต้องติดตั้ง cloudflared ก่อน: winget install --id Cloudflare.cloudflared (Windows) หรือ brew install cloudflared (macOS)

import { spawn, spawnSync, type ChildProcess, type StdioOptions } from "node:child_process";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// พอร์ตเลือกตามลำดับ: --port 3030 / --port=3030 / -p 3030 > env PORT > 3000
function readPortArg(): string | undefined {
  // "bun run tunnel -- --port 3030" อาจส่ง "--" ตามมาด้วย จึงตัดทิ้งก่อน
  const args = process.argv.slice(2).filter((a) => a !== "--");
  try {
    const { values } = parseArgs({ args, options: { port: { type: "string", short: "p" } }, strict: true });
    return values.port;
  } catch (err) {
    console.error(`[tunnel] ${(err as Error).message}`);
    console.error("[tunnel] ใช้แบบนี้: bun run tunnel -- --port 3030");
    process.exit(1);
  }
}

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const NEXT_BIN = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const PORT_INPUT = readPortArg() ?? process.env.PORT ?? "3000";
const PORT = /^\d+$/.test(PORT_INPUT) ? Number(PORT_INPUT) : NaN;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const IS_WIN = process.platform === "win32";
const TUNNEL_URL = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/;
const READY_TIMEOUT_MS = 60_000;

const KEYS_QUIT = new Set(["q", "Q", "ๆ", "\u0003"]); // \u0003 = Ctrl+C
const KEYS_REBUILD = new Set(["r", "R", "พ"]);

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code: number) => (s: string) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const green = paint(32);
const yellow = paint(33);
const red = paint(31);
const bold = paint(1);
const dim = paint(2);

const info = (msg: string) => console.log(`${dim("[tunnel]")} ${msg}`);
const warn = (msg: string) => console.log(`${yellow("[tunnel]")} ${msg}`);
const fail = (msg: string) => console.error(`${red("[tunnel]")} ${msg}`);

let building: ChildProcess | null = null;
let server: ChildProcess | null = null;
let tunnel: ChildProcess | null = null;
let publicUrl: string | null = null;
let serverReady = false;
let busy = false;
let quitting = false;

// Windows ไม่มี process group จึงใช้ taskkill /T ปิดทั้งต้นไม้ ส่วน macOS/Linux ปิดทั้ง group
function run(cmd: string, args: string[], stdio: StdioOptions): ChildProcess {
  return spawn(cmd, args, { cwd: ROOT, stdio, detached: !IS_WIN, env: process.env });
}

function signalTree(child: ChildProcess, force: boolean) {
  if (child.pid === undefined) return;
  try {
    if (IS_WIN) spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(-child.pid, force ? "SIGKILL" : "SIGTERM");
  } catch {
    // process ปิดไปแล้ว
  }
}

const alive = (child: ChildProcess | null): child is ChildProcess =>
  child !== null && child.exitCode === null && child.signalCode === null;

function killTree(child: ChildProcess | null): Promise<void> {
  if (!alive(child)) return Promise.resolve();
  const exited = new Promise<void>((resolve) => child.once("exit", () => resolve()));
  signalTree(child, false);
  const timeout = new Promise<void>((resolve) =>
    setTimeout(() => {
      signalTree(child, true);
      resolve();
    }, 5_000),
  );
  return Promise.race([exited, timeout]);
}

function portIsFree(): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer();
    probe.once("error", () => resolve(false));
    probe.listen(PORT, () => probe.close(() => resolve(true)));
  });
}

function announce() {
  if (!serverReady || !publicUrl) return;
  console.log("");
  console.log(`  ${green("✓")} ${bold("พร้อมใช้งาน")}`);
  console.log(`  ลิงก์สาธารณะ  ${bold(green(publicUrl))}`);
  console.log(`  ในเครื่อง     http://localhost:${PORT}`);
  console.log(`  ${dim("กด r = build ใหม่ (ลิงก์เดิม)   q = ออก")}`);
  console.log("");
}

function build(): Promise<boolean> {
  info("กำลัง build ...");
  return new Promise((resolve) => {
    const p = run("node", [NEXT_BIN, "build"], ["ignore", "inherit", "inherit"]);
    building = p;
    p.once("error", (err) => {
      fail(`เรียก node ไม่ได้: ${err.message}`);
      building = null;
      resolve(false);
    });
    p.once("exit", (code) => {
      building = null;
      resolve(code === 0);
    });
  });
}

function startServer(): ChildProcess {
  const p = run("node", [NEXT_BIN, "start", "-p", String(PORT)], ["ignore", "inherit", "inherit"]);
  server = p;
  p.once("exit", (code) => {
    if (server !== p) return; // เราปิดเอง
    server = null;
    serverReady = false;
    if (!quitting) warn(`server หยุดทำงาน (code ${code}) กด r เพื่อ build และเปิดใหม่`);
  });
  return p;
}

async function stopServer() {
  const p = server;
  server = null;
  serverReady = false;
  await killTree(p);
}

async function waitReady(p: ChildProcess): Promise<boolean> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (server !== p || quitting) return false;
    try {
      await fetch(ORIGIN, { redirect: "manual" });
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  warn(`server ไม่ตอบภายใน ${READY_TIMEOUT_MS / 1000} วินาที`);
  return false;
}

function startTunnel() {
  publicUrl = null;
  const p = run("cloudflared", ["tunnel", "--no-autoupdate", "--url", ORIGIN], ["ignore", "pipe", "pipe"]);
  tunnel = p;
  const recent: string[] = [];
  const onLine = (line: string) => {
    recent.push(line);
    if (recent.length > 15) recent.shift();
    const match = publicUrl ? null : TUNNEL_URL.exec(line);
    if (match && tunnel === p) {
      publicUrl = match[0];
      if (serverReady) announce();
      else info(`ได้ลิงก์แล้ว ${publicUrl} รอ server พร้อม ...`);
    }
  };
  if (p.stdout) createInterface({ input: p.stdout }).on("line", onLine);
  if (p.stderr) createInterface({ input: p.stderr }).on("line", onLine);

  p.once("error", (err: NodeJS.ErrnoException) => {
    if (tunnel !== p) return;
    tunnel = null;
    if (err.code === "ENOENT") {
      fail("ไม่พบคำสั่ง cloudflared ติดตั้งก่อนแล้วเปิด terminal ใหม่:");
      fail("  Windows: winget install --id Cloudflare.cloudflared");
      fail("  macOS:   brew install cloudflared");
    } else {
      fail(`เปิด cloudflared ไม่ได้: ${err.message}`);
    }
    void quit(1);
  });
  p.once("exit", (code) => {
    if (tunnel !== p) return;
    tunnel = null;
    publicUrl = null;
    if (quitting) return;
    warn(`cloudflared หยุดทำงาน (code ${code}) ข้อความล่าสุด:`);
    for (const line of recent) console.log(dim(`  ${line}`));
    warn("กด r เพื่อเปิด tunnel ใหม่ (จะได้ลิงก์ใหม่)");
  });
}

async function rebuild() {
  if (busy) {
    info("กำลังทำงานอยู่ รอสักครู่");
    return;
  }
  busy = true;
  try {
    await stopServer();
    if (quitting) return;
    if (!tunnel) startTunnel();
    const ok = await build();
    if (quitting) return;
    if (!ok) {
      warn("build ไม่ผ่าน แก้โค้ดแล้วกด r อีกครั้ง หรือกด q เพื่อออก");
      return;
    }
    info("กำลังเปิด server ...");
    const p = startServer();
    if (await waitReady(p)) {
      serverReady = true;
      if (publicUrl) announce();
      else info("server พร้อมแล้ว รอลิงก์จาก cloudflared ...");
    }
  } finally {
    busy = false;
  }
}

async function quit(code = 0) {
  if (quitting) return;
  quitting = true;
  info("กำลังปิด ...");
  if (process.stdin.isTTY) process.stdin.setRawMode(false);
  await Promise.all([killTree(building), killTree(server), killTree(tunnel)]);
  process.exit(code);
}

function listenKeys() {
  process.on("SIGINT", () => void quit());
  process.on("SIGTERM", () => void quit());
  if (!process.stdin.isTTY) {
    warn("ไม่ได้รันใน terminal ปุ่ม r/q ใช้ไม่ได้ (กด Ctrl+C เพื่อออก)");
    return;
  }
  process.stdin.setRawMode(true);
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (key: string) => {
    if (KEYS_QUIT.has(key)) void quit();
    else if (KEYS_REBUILD.has(key)) void rebuild();
  });
}

// สำรอง: ถ้าสคริปต์หลุดออกโดยไม่ผ่าน quit() ให้ปิด process ลูกที่ยังค้าง
process.on("exit", () => {
  for (const child of [building, server, tunnel]) if (alive(child)) signalTree(child, true);
});

async function main() {
  if (!Number.isInteger(PORT) || PORT <= 0 || PORT > 65535) {
    fail(`พอร์ตไม่ถูกต้อง: ${PORT_INPUT} (ต้องเป็นตัวเลข 1-65535)`);
    process.exit(1);
  }
  if (!(await portIsFree())) {
    fail(`พอร์ต ${PORT} ถูกใช้อยู่ ปิดโปรแกรมที่ใช้พอร์ตนี้ (เช่น npm run dev) หรือเลือกพอร์ตอื่น`);
    fail(`  bun run tunnel -- --port ${PORT === 3030 ? 3031 : 3030}`);
    process.exit(1);
  }
  info(`เริ่ม tunnel ไปที่ ${ORIGIN}  ${dim("(r = build ใหม่, q = ออก)")}`);
  listenKeys();
  startTunnel();
  await rebuild();
}

void main();
