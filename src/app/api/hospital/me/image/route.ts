import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: NextRequest) {
  try {
    const scope = await requireHospitalSession();
    if (scope.errorResponse) return scope.errorResponse;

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

    const fileName = `${scope.hospital.id}-${Date.now()}.${ext}`;
    const uploadDir = path.join(
      process.cwd(),
      "public",
      "uploads",
      "hospitals"
    );
    await fs.mkdir(uploadDir, { recursive: true });
    await fs.writeFile(
      path.join(uploadDir, fileName),
      Buffer.from(await file.arrayBuffer())
    );

    const imageUrl = `/uploads/hospitals/${fileName}`;
    await prisma.hospital.update({
      where: { id: scope.hospital.id },
      data: { imageUrl },
    });

    return jsonOk({ imageUrl }, 200);
  } catch (err) {
    console.error(
      "POST /api/hospital/me/image error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to upload hospital image", 500);
  }
}
