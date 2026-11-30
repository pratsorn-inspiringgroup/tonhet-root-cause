import type { ImportStartResponse, SkippedComplaint } from "@/shared/types";
import { HttpError, handle, readJsonBody } from "@/server/http";
import { checkUploadSize, parseImportText, readImportFile, validateItems } from "@/server/import";
import { assertNotBusy, startImport } from "@/server/jobs";

// POST /api/import: ตรวจไฟล์ นำเรื่องเข้า แล้วเริ่มวิเคราะห์เบื้องหลัง (FR1.1-FR1.5)
export async function POST(req: Request) {
  return handle("import", async () => {
    const body = await readJsonBody(req);
    assertNotBusy();

    let text: string;
    if (body.source === "file") text = await readImportFile(body.file);
    else if (body.source === "upload") text = checkUploadSize(body.content);
    else throw new HttpError("BAD_REQUEST", 'ข้อมูลที่ส่งมาไม่ถูกต้อง: source ต้องเป็น "file" หรือ "upload"');

    const raw = parseImportText(text);
    const { items, skipped } = validateItems(raw);

    // หา index เดิมของแต่ละเรื่อง เพื่อบอกในผลนำเข้าว่ารายการไหนถูกข้าม
    const skippedIdx = new Set(skipped.map((s) => s.index));
    const indexed: { index: number; item: (typeof items)[number] }[] = [];
    let k = 0;
    raw.forEach((_, i) => {
      if (!skippedIdx.has(i)) indexed.push({ index: i, item: items[k++] });
    });

    const started = await startImport(indexed);
    const dupSkipped: SkippedComplaint[] = started.duplicates.map((d) => ({
      index: d.index,
      id: d.id,
      missingFields: [],
      reason: `เรื่อง ${d.id} มีอยู่ในระบบแล้ว จึงไม่นำเข้าซ้ำ`,
    }));

    const res: ImportStartResponse = {
      ok: true,
      jobId: started.jobId,
      total: raw.length,
      accepted: started.accepted,
      skipped: [...skipped, ...dupSkipped].sort((a, b) => a.index - b.index),
    };
    return Response.json(res, { status: 202 });
  });
}
