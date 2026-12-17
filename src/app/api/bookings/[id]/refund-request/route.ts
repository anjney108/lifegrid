import type { NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { getRefundKey, type RefundRequestRecord } from "@/lib/refunds";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();
const bodySchema = z.object({
  reason: z.string().trim().min(3).max(500).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid booking ID", 400);
  }

  let reason = "Hospital did not confirm in time or booking could not be fulfilled.";
  const raw = await parseJsonBody(req);
  if (raw !== null) {
    const parsed = bodySchema.safeParse(raw);
    if (parsed.success && parsed.data.reason) {
      reason = parsed.data.reason;
    }
  }

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      hospital: { select: { id: true, name: true, city: true } },
      bedType: { select: { name: true } },
      payment: true,
    },
  });

  if (!booking) {
    return jsonError("Booking not found", 404);
  }

  if (booking.patientId !== auth.user.id && auth.user.role !== "admin") {
    return jsonError("Forbidden", 403);
  }

  if (!["expired", "rejected", "cancelled"].includes(booking.status)) {
    return jsonError(
      "Refund can only be requested for expired, rejected, or cancelled bookings.",
      409
    );
  }

  const payment = booking.payment;
  if (!payment) {
    return jsonError("No advance payment found for this booking.", 400);
  }

  if (payment.status === "refunded") {
    return jsonError("This payment has already been refunded.", 409);
  }

  if (payment.status !== "paid") {
    return jsonError(
      payment.status === "forfeited"
        ? "Advance payment was forfeited due to no-show past arrival window."
        : "Only verified paid advance payments are eligible for a refund.",
      409
    );
  }

  const key = getRefundKey(payment.id);
  const existing = await prisma.platform_settings.findUnique({ where: { key } });
  if (existing) {
    const prev = existing.value as unknown as RefundRequestRecord | null;
    if (prev?.status === "pending") {
      return jsonError("A refund request is already pending admin review.", 409);
    }
    if (prev?.status === "approved") {
      return jsonError("This refund has already been approved.", 409);
    }
  }

  const record: RefundRequestRecord = {
    paymentId: payment.id,
    bookingId: booking.id,
    patientId: booking.patientId ?? auth.user.id,
    hospitalId: booking.hospital.id,
    hospitalName: booking.hospital.name,
    hospitalCity: booking.hospital.city,
    patientName: booking.patientName,
    patientPhone: booking.patientPhone,
    bedTypeName: booking.bedType.name,
    bookingStatus: booking.status,
    amountPaise: payment.amountPaise,
    utrNumber: payment.utr_number,
    reason,
    status: "pending",
    requestedAt: new Date().toISOString(),
    resolvedAt: null,
  };

  await prisma.platform_settings.upsert({
    where: { key },
    update: {
      value: record as unknown as Prisma.InputJsonValue,
      updated_at: new Date(),
    },
    create: {
      key,
      value: record as unknown as Prisma.InputJsonValue,
    },
  });

  if (booking.patientId) {
    await prisma.notification.create({
      data: {
        userId: booking.patientId,
        bookingId: booking.id,
        title: "Refund Request Submitted",
        message: `Your refund request of ₹${Math.round(payment.amountPaise / 100)} for ${booking.hospital.name} is pending admin review.`,
      },
    });
  }

  return jsonOk({ refund: record }, 201);
}
