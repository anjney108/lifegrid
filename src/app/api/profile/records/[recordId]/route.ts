import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { jsonError } from "@/lib/api";
import { getUserMedicalRecords } from "@/lib/medical-records";
import { requireSessionUser } from "@/lib/session";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ recordId: string }> }
) {
  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { recordId } = await context.params;
  try {
    const records = await getUserMedicalRecords(auth.user.id);
    const match = records.find((r) => r.id === recordId);
    if (!match || !match.fileUrl) {
      return jsonError("Record PDF not found", 404);
    }

    const safeFileName = (match.fileName || "record.pdf").replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );

    if (
      match.fileUrl.startsWith("https://") ||
      match.fileUrl.startsWith("http://")
    ) {
      const upstream = await fetch(match.fileUrl, { cache: "no-store" });
      if (!upstream.ok) {
        return jsonError("Record file unavailable", 404);
      }
      const bytes = new Uint8Array(await upstream.arrayBuffer());
      return new NextResponse(bytes, {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `inline; filename="${safeFileName}"`,
          "Cache-Control": "private, max-age=300",
        },
      });
    }

    const filePath = path.join(
      process.cwd(),
      "public",
      "uploads",
      "records",
      path.basename(match.fileUrl)
    );
    const buf = await fs.readFile(filePath);
    return new NextResponse(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch {
    return jsonError("Record file not found", 404);
  }
}
