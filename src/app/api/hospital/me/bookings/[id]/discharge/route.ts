import zlib from "node:zlib";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { storeUploadedFile } from "@/lib/blobStorage";
import { toNumber } from "@/lib/geo";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";
import { publishBookingUpdate } from "@/lib/realtime";

const uuidSchema = z.string().uuid();
const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

function decodePdfLiteralStrings(chunk: string): string {
  const parts: string[] = [];
  // Match parenthesized PDF text literals inside Tj/TJ operators
  const parenRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
  let match: RegExpExecArray | null;
  while ((match = parenRegex.exec(chunk)) !== null) {
    const inner = match[1] ?? "";
    const cleaned = inner
      .replace(/\\n/g, " ")
      .replace(/\\r/g, " ")
      .replace(/\\t/g, " ")
      .replace(/\\\(/g, "(")
      .replace(/\\\)/g, ")")
      .replace(/\\\\/g, "\\");
    parts.push(cleaned);
  }

  // Also decode hex strings <...> commonly used in PDFs
  const hexRegex = /<([0-9A-Fa-f]{4,})>/g;
  while ((match = hexRegex.exec(chunk)) !== null) {
    const hex = match[1] ?? "";
    if (!hex) continue;
    if (hex.toUpperCase().startsWith("FEFF")) {
      let decoded = "";
      for (let i = 4; i + 3 < hex.length; i += 4) {
        const code = parseInt(hex.slice(i, i + 4), 16);
        if (code >= 32 && code < 65535) decoded += String.fromCharCode(code);
      }
      if (decoded.trim()) parts.push(decoded);
    } else if (hex.length % 2 === 0) {
      let decoded = "";
      for (let i = 0; i < hex.length; i += 2) {
        const code = parseInt(hex.slice(i, i + 2), 16);
        if (code >= 32 && code <= 126) decoded += String.fromCharCode(code);
      }
      if (decoded.trim()) parts.push(decoded);
    }
  }

  return parts.join(" ");
}

function extractPdfText(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const segments: string[] = [];

  // 1. Direct text operators outside compressed streams
  segments.push(decodePdfLiteralStrings(raw));

  // 2. Decompress FlateDecode streams
  let searchIdx = 0;
  while (searchIdx < buffer.length) {
    const streamStart = buffer.indexOf("stream", searchIdx);
    if (streamStart === -1) break;
    let dataStart = streamStart + 6;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) {
      dataStart += 2;
    } else if (buffer[dataStart] === 0x0a || buffer[dataStart] === 0x0d) {
      dataStart += 1;
    }
    const streamEnd = buffer.indexOf("endstream", dataStart);
    if (streamEnd === -1) break;

    const compressed = buffer.subarray(dataStart, streamEnd);
    try {
      const inflated = zlib.inflateSync(compressed).toString("latin1");
      segments.push(decodePdfLiteralStrings(inflated));
      // Also capture plain ASCII runs if text isn't parenthesized
      const asciiWords = inflated.match(/[A-Za-z0-9-]{3,}/g);
      if (asciiWords) segments.push(asciiWords.join(" "));
    } catch {
      try {
        const inflatedRaw = zlib.inflateRawSync(compressed).toString("latin1");
        segments.push(decodePdfLiteralStrings(inflatedRaw));
      } catch {
        // Non-zlib stream (e.g. image XObject) — ignore
      }
    }

    searchIdx = streamEnd + 9;
  }

  return segments.join(" ").replace(/\s+/g, " ").trim();
}

function verifyDischargePdfContent(params: {
  pdfText: string;
  hospitalName: string;
  admissionCode: string | null;
}): { ok: true } | { ok: false; reason: string } {
  const normalized = params.pdfText.toLowerCase();
  const alnumCount = normalized.replace(/[^a-z0-9]/g, "").length;

  if (alnumCount < 12) {
    return {
      ok: false,
      reason:
        "Could not extract text from this PDF (scanned image PDFs are not supported). Please upload a text-based discharge PDF containing the hospital name or patient admission code.",
    };
  }

  if (
    params.admissionCode &&
    normalized.includes(params.admissionCode.toLowerCase())
  ) {
    return { ok: true };
  }

  const fullHospital = params.hospitalName.toLowerCase().trim();
  const baseHospital = fullHospital.replace(/\([^)]*\)/g, "").trim();
  const acronymMatches = [...fullHospital.matchAll(/\(([^)]{2,})\)/g)].map(
    (m) => (m[1] ?? "").trim()
  );

  if (
    normalized.includes(fullHospital) ||
    (baseHospital.length >= 4 && normalized.includes(baseHospital)) ||
    acronymMatches.some((acr) => acr.length >= 3 && normalized.includes(acr))
  ) {
    return { ok: true };
  }

  return {
    ok: false,
    reason: `Discharge PDF validation failed: document must contain "${params.hospitalName}"${
      params.admissionCode ? ` or admission code "${params.admissionCode}"` : ""
    }.`,
  };
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const scope = await requireHospitalSession();
    if (scope.errorResponse) return scope.errorResponse;

    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid booking ID", 400);
    }

    const formData = await req.formData();
    const rawBill = formData.get("finalBillAmount");
    const rawPaymentStatus = formData.get("finalPaymentStatus");
    const file = formData.get("file");

    const finalBillAmount = Number(rawBill);
    if (!Number.isFinite(finalBillAmount) || finalBillAmount < 0) {
      return jsonError("Valid finalBillAmount (>= 0) is required", 400);
    }

    const finalPaymentStatus =
      rawPaymentStatus === "paid" ? "paid" : "unpaid";

    if (!(file instanceof File) || file.size === 0) {
      return jsonError("Discharge summary PDF file is required", 400);
    }
    if (
      file.type !== "application/pdf" &&
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      return jsonError("Only PDF files are accepted", 400);
    }
    if (file.size > MAX_PDF_BYTES) {
      return jsonError("PDF file must be 5 MB or smaller", 400);
    }

    const booking = await prisma.booking.findFirst({
      where: {
        id,
        hospitalId: scope.hospital.id,
      },
      select: {
        id: true,
        patientId: true,
        bedTypeId: true,
        status: true,
        isEmergency: true,
        admission_code: true,
        commission_percent_applied: true,
        payment: { select: { status: true, amountPaise: true } },
        bedType: { select: { name: true } },
      },
    });

    if (!booking) {
      return jsonError("Booking not found", 404);
    }

    if (
      booking.status !== "admitted" &&
      booking.status !== "accepted" &&
      booking.status !== "arrived"
    ) {
      return jsonError(
        `Cannot discharge a booking that is ${booking.status}`,
        409
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const extractedText = extractPdfText(buffer);
    const pdfCheck = verifyDischargePdfContent({
      pdfText: extractedText,
      hospitalName: scope.hospital.name,
      admissionCode: booking.admission_code,
    });
    if (!pdfCheck.ok) {
      return jsonError(pdfCheck.reason, 400);
    }

    const safeBase = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
    const fileName = `${booking.id}-${Date.now()}-${safeBase || "discharge.pdf"}`;
    const fileUrl = await storeUploadedFile({
      folder: "documents",
      fileName,
      buffer,
      contentType: "application/pdf",
    });

    const bedConfig = await prisma.hospitalBed.findUnique({
      where: {
        hospitalId_bedTypeId: {
          hospitalId: scope.hospital.id,
          bedTypeId: booking.bedTypeId,
        },
      },
      select: { commission_percent: true },
    });

    const advanceAdjusted =
      booking.payment?.status === "paid"
        ? Number((booking.payment.amountPaise / 100).toFixed(2))
        : 0;
    const patientDue = Number(
      Math.max(0, finalBillAmount - advanceAdjusted).toFixed(2)
    );
    const commissionPercent =
      booking.commission_percent_applied !== null
        ? toNumber(booking.commission_percent_applied)
        : toNumber(bedConfig?.commission_percent, 0);
    const commissionAmount = Number(
      ((finalBillAmount * commissionPercent) / 100).toFixed(2)
    );

    const now = new Date();
    const monthKey = `${now.getUTCFullYear()}-${String(
      now.getUTCMonth() + 1
    ).padStart(2, "0")}`;

    const result = await prisma.$transaction(
      async (tx) => {
        const updatedBooking = await tx.booking.update({
          where: { id: booking.id },
          data: {
            status: "completed",
            discharged_at: now,
            final_bill_amount: finalBillAmount,
            advance_adjusted: advanceAdjusted,
            patient_due: patientDue,
            final_payment_status: finalPaymentStatus,
            commission_percent_applied: commissionPercent,
            commission_amount: commissionAmount,
          },
          select: {
            id: true,
            status: true,
            discharged_at: true,
            final_bill_amount: true,
            advance_adjusted: true,
            patient_due: true,
            commission_amount: true,
            updatedAt: true,
          },
        });

        const document = await tx.booking_documents.create({
          data: {
            booking_id: booking.id,
            hospital_id: scope.hospital.id,
            doc_type: "discharge_summary",
            file_name: file.name,
            file_url: fileUrl,
          },
        });

        await tx.hospital_settlements.upsert({
          where: {
            hospital_id_month: {
              hospital_id: scope.hospital.id,
              month: monthKey,
            },
          },
          update: {
            total_bookings: { increment: 1 },
            total_bill_amount: { increment: finalBillAmount },
            total_commission_due: { increment: commissionAmount },
            updated_at: now,
          },
          create: {
            hospital_id: scope.hospital.id,
            month: monthKey,
            total_bookings: 1,
            total_bill_amount: finalBillAmount,
            total_commission_due: commissionAmount,
            status: "pending",
          },
        });

        if (booking.patientId) {
          await tx.notification.create({
            data: {
              userId: booking.patientId,
              bookingId: booking.id,
              title: "Discharged & Summary Uploaded",
              message: `${scope.hospital.name} completed your discharge. Final bill: ₹${finalBillAmount.toFixed(
                2
              )}, Patient due: ₹${patientDue.toFixed(2)}.`,
            },
          });
        }

        return { updatedBooking, document };
      },
      { maxWait: 10000, timeout: 15000 }
    );

    await publishBookingUpdate({
      bookingId: booking.id,
      hospitalId: scope.hospital.id,
      patientId: booking.patientId,
      status: "completed",
      isEmergency: booking.isEmergency,
      updatedAt: result.updatedBooking.updatedAt.toISOString(),
    });

    return jsonOk(
      {
        booking: {
          id: result.updatedBooking.id,
          status: result.updatedBooking.status,
          finalBillAmount,
          advanceAdjusted,
          patientDue,
          commissionAmount,
          dischargedAt: now.toISOString(),
        },
        document: {
          id: result.document.id,
          fileName: result.document.file_name,
          fileUrl: `/api/documents/${result.document.id}`,
        },
      },
      200
    );
  } catch (err) {
    console.error(
      "POST /api/hospital/me/bookings/[id]/discharge error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to complete discharge", 500);
  }
}
