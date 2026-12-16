import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

async function storeAvatarImage(
  userId: string,
  mimeType: string,
  ext: string,
  buffer: Buffer
): Promise<string> {
  const fileName = `${userId}-${Date.now()}.${ext}`;

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (blobToken) {
    const res = await fetch(
      `https://blob.vercel-storage.com/avatars/${encodeURIComponent(fileName)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${blobToken}`,
          "content-type": mimeType,
          "x-add-random-suffix": "0",
        },
        body: new Uint8Array(buffer),
      }
    );
    if (!res.ok) {
      throw new Error("Blob upload failed");
    }
    const data = (await res.json()) as { url?: string };
    if (!data.url) throw new Error("Blob URL missing");
    return data.url;
  }

  const uploadDir = path.join(process.cwd(), "public", "uploads", "avatars");
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, fileName), buffer);
  return `/uploads/avatars/${fileName}`;
}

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

    const buffer = Buffer.from(await file.arrayBuffer());
    const avatarUrl = await storeAvatarImage(
      auth.user.id,
      file.type,
      ext,
      buffer
    );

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
