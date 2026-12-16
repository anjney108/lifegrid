import fs from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { toNumber } from "@/lib/geo";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";
import { publishBookingUpdate } from "@/lib/realtime";

const uuidSchema = z.string().uuid();
const MAX_PDF_BYTES = 5 * 1024 * 1024; // 5 MB

async function storeDischargePdf(
  bookingId: string,
  originalName: string,
  buffer: Buffer
): Promise<string> {
  const safeBase = originalName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-80);
  const fileName = `${bookingId}-${Date.now()}-${safeBase || "discharge.pdf"}`;

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN;
  if (blobToken) {
    const res = await fetch(
      `https://blob.vercel-storage.com/documents/${encodeURIComponent(fileName)}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${blobToken}`,
          "content-type": "application/pdf",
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

  const uploadDir = path.join(
    process.cwd(),
    "public",
    "uploads",
    "documents"
  );
  await fs.mkdir(uploadDir, { recursive: true });
  await fs.writeFile(path.join(uploadDir, fileName), buffer);
  return `/uploads/documents/${fileName}`;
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
    const fileUrl = await storeDischargePdf(booking.id, file.name, buffer);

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

    const result = await prisma.$transaction(async (tx) => {
      // Discharging keeps available_beds unchanged per business rules.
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
    });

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
          fileUrl: result.document.file_url,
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
