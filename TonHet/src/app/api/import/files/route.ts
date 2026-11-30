import type { ImportFilesResponse } from "@/shared/types";
import { handle } from "@/server/http";
import { listImportFiles } from "@/server/import";

// GET /api/import/files: รายชื่อไฟล์ .json ใน data/import/ (FR1.1)
export async function GET() {
  return handle("import/files", async () => {
    const body: ImportFilesResponse = { ok: true, files: await listImportFiles() };
    return Response.json(body);
  });
}
