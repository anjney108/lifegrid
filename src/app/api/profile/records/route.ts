import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { storeUploadedFile } from "@/lib/blobStorage";
import {
  getMedicalRecordsKey,
  getUserMedicalRecords,
  type MedicalRecordItem,
} from "@/lib/medical-records";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

const MAX_RECORD_BYTES = 5 * 1024 * 1024; // 5 MB

export async function GET() {
  try {
    const auth = await requireSessionUser(["patient", "hospital", "admin"]);
    if (auth.errorResponse) return auth.errorResponse;

    const records = await getUserMedicalRecords(auth.user.id);
    return jsonOk({ records }, 200);
  } catch (err) {
    console.error(
      "GET /api/profile/records error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load medical records", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireSessionUser(["patient", "hospital", "admin"]);
    if (auth.errorResponse) return auth.errorResponse;

    const formData = await req.formData();
    const title = String(formData.get("title") ?? "").trim();
    const notes = String(formData.get("notes") ?? "").trim();
    const file = formData.get("file");

    if (title.length < 2 || title.length > 120) {
      return jsonError("Record title must be 2 to 120 characters", 400);
    }
    if (notes.length > 1000) {
      return jsonError("Notes must be 1000 characters or fewer", 400);
    }

    const hasFile = file instanceof File && file.size > 0;
    if (!notes && !hasFile) {
      return jsonError("Provide medical notes or attach a PDF file", 400);
    }

    const recordId = crypto.randomUUID();
    let fileName: string | null = null;
    let storedUrl: string | null = null;

    if (hasFile) {
      if (
        file.type !== "application/pdf" &&
        !file.name.toLowerCase().endsWith(".pdf")
      ) {
        return jsonError("Only PDF files are allowed for medical records", 400);
      }
      if (file.size > MAX_RECORD_BYTES) {
        return jsonError("Medical record PDF must be 5 MB or smaller", 400);
      }
      const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
      const storageName = `${auth.user.id}-${recordId}-${safeBase || "record.pdf"}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      storedUrl = await storeUploadedFile({
        folder: "records",
        fileName: storageName,
        buffer,
        contentType: "application/pdf",
      });
      fileName = file.name;
    }

    const existing = await getUserMedicalRecords(auth.user.id);
    const nextItem: MedicalRecordItem = {
      id: recordId,
      title,
      notes,
      fileName,
      fileUrl: storedUrl,
      createdAt: new Date().toISOString(),
    };

    const nextList = [nextItem, ...existing].slice(0, 30);
    const now = new Date();

    await prisma.platform_settings.upsert({
      where: { key: getMedicalRecordsKey(auth.user.id) },
      update: {
        value: nextList as unknown as object,
        updated_at: now,
      },
      create: {
        key: getMedicalRecordsKey(auth.user.id),
        value: nextList as unknown as object,
        updated_at: now,
      },
    });

    return jsonOk(
      {
        record: {
          ...nextItem,
          fileUrl: nextItem.fileUrl ? `/api/profile/records/${nextItem.id}` : null,
        },
      },
      201
    );
  } catch (err) {
    console.error(
      "POST /api/profile/records error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to save medical record", 500);
  }
}
