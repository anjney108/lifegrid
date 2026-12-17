import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { storeUploadedFile } from "@/lib/blobStorage";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export async function POST(req: NextRequest) {
  try {
    const auth = await requireSessionUser(["patient", "hospital", "admin"]);
    if (auth.errorResponse) return auth.errorResponse;

    const formData = await req.formData();
    const file = formData.get("file") ?? formData.get("avatar");

    if (!(file instanceof File) || file.size === 0) {
      return jsonError("Avatar image file is required", 400);
    }

    const ext = ALLOWED_MIME_TO_EXT[file.type];
    if (!ext) {
      return jsonError("Only JPG, PNG, and WebP images are allowed", 400);
    }

    if (file.size > MAX_AVATAR_BYTES) {
      return jsonError("Image must be 2 MB or smaller", 400);
    }

    const fileName = `${auth.user.id}-${Date.now()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const avatarUrl = await storeUploadedFile({
      folder: "avatars",
      fileName,
      buffer,
      contentType: file.type,
      localRoutePrefix: "/api/uploads/avatars",
    });

    await prisma.user.update({
      where: { id: auth.user.id },
      data: { avatar_url: avatarUrl, updatedAt: new Date() },
    });

    return jsonOk({ avatarUrl }, 200);
  } catch (err) {
    console.error(
      "POST /api/profile/avatar error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to upload avatar", 500);
  }
}
