import fs from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";

export type UploadFolder = "documents" | "hospitals" | "avatars" | "records";

/**
 * Stores an uploaded buffer in Vercel Blob when `BLOB_READ_WRITE_TOKEN` is set,
 * falling back to `public/uploads/<folder>/` in local development.
 */
export async function storeUploadedFile(params: {
  folder: UploadFolder;
  fileName: string;
  buffer: Buffer;
  contentType: string;
  localRoutePrefix?: string;
}): Promise<string> {
  const { folder, fileName, buffer, contentType, localRoutePrefix } = params;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`${folder}/${fileName}`, buffer, {
      access: "public",
      contentType,
      addRandomSuffix: false,
    });
    return blob.url;
  }
if (process.env.VERCEL) {
    throw new Error(
      "BLOB_READ_WRITE_TOKEN is missing on Vercel. Connect a Vercel Blob store in Project -> Storage."
    );
  }
  const uploadDir = path.join(process.cwd(), "public", "uploads", folder);
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, fileName), buffer);

  if (localRoutePrefix) {
    return `${localRoutePrefix}/${fileName}`;
  }
  return `/uploads/${folder}/${fileName}`;
}
