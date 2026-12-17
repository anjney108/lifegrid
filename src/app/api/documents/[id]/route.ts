import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { jsonError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid document ID", 400);
  }

  try {
    const doc = await prisma.booking_documents.findUnique({
      where: { id },
      select: {
        id: true,
        file_name: true,
        file_url: true,
        bookings: {
          select: {
            patientId: true,
            hospitalId: true,
          },
        },
      },
    });

    if (!doc) {
      return jsonError("Document not found", 404);
    }

    const isOwner = doc.bookings.patientId === auth.user.id;
    const isHospitalOwner = auth.user.hospital?.id === doc.bookings.hospitalId;
    const isAdmin = auth.user.role === "admin";

    if (!isOwner && !isHospitalOwner && !isAdmin) {
      return jsonError("Forbidden", 403);
    }

    const safeFileName = (doc.file_name || "document.pdf").replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );

    if (
      doc.file_url.startsWith("https://") ||
      doc.file_url.startsWith("http://")
    ) {
      const upstream = await fetch(doc.file_url, { cache: "no-store" });
      if (!upstream.ok) {
        return jsonError("Document unavailable in storage", 404);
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
      "documents",
      path.basename(doc.file_url)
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
  } catch (err) {
    console.error(
      "GET /api/documents/[id] error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Document file not found", 404);
  }
}
