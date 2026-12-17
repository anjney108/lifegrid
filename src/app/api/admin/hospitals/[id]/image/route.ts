import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { storeUploadedFile } from "@/lib/blobStorage";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid hospital ID", 400);
  }

  try {
    const existing = await prisma.hospital.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return jsonError("Hospital not found", 404);
    }

    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return jsonError("Hospital image file is required", 400);
    }

    const ext = ALLOWED_MIME_TO_EXT[file.type];
    if (!ext) {
      return jsonError("Only JPG, PNG, and WebP images are allowed", 400);
    }

    if (file.size > MAX_IMAGE_BYTES) {
      return jsonError("Image must be 5 MB or smaller", 400);
    }

    const fileName = `${id}-${Date.now()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const imageUrl = await storeUploadedFile({
      folder: "hospitals",
      fileName,
      buffer,
      contentType: file.type,
      localRoutePrefix: "/api/uploads/hospitals",
    });

    await prisma.hospital.update({
      where: { id },
      data: { imageUrl },
    });

    return jsonOk({ imageUrl }, 200);
  } catch (err) {
    console.error(
      "POST /api/admin/hospitals/[id]/image error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to upload hospital image", 500);
  }
}
