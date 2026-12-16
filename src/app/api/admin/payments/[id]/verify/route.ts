import type { NextRequest } from "next/server";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { publishBookingUpdate } from "@/lib/realtime";
import { requireSessionUser } from "@/lib/session";
import { adminVerifyPaymentSchema } from "@/lib/validators";

const uuidSchema = z.string().uuid();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid payment or booking ID", 400);
  }

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = adminVerifyPaymentSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  const { action } = parsed.data;
  const now = new Date();

  try {
    const payment = await prisma.payment.findUnique({
      where: { id },
      select: {
        id: true,
        bookingId: true,
        patientId: true,
        hospitalId: true,
        status: true,
        utr_number: true,
        booking: {
          select: {
            id: true,
            patientId: true,
            hospitalId: true,
            patientName: true,
            patientPhone: true,
            status: true,
            isEmergency: true,
            patient_due: true,
            final_payment_status: true,
            bedType: { select: { name: true } },
            hospital: { select: { userId: true, name: true } },
          },
        },
      },
    });

    if (payment && payment.status === "pending_verification") {
      const isFinal =
        payment.booking.final_payment_status === "pending_verification";

      await prisma.$transaction(async (tx) => {
        if (action === "approve") {
          await tx.payment.update({
            where: { id: payment.id },
            data: { status: "paid", paidAt: now },
          });

          if (isFinal) {
            await tx.booking.update({
              where: { id: payment.bookingId },
              data: { final_payment_status: "paid" },
            });
          }

          if (payment.booking.hospital.userId) {
            await tx.notification.create({
              data: {
                userId: payment.booking.hospital.userId,
                bookingId: payment.bookingId,
                title: isFinal
                  ? "Final Bill UPI Verified"
                  : `New Paid ${payment.booking.bedType.name} Bed Request`,
                message: isFinal
                  ? `${payment.booking.patientName} paid final due ₹${toNumber(
                      payment.booking.patient_due,
                      0
                    ).toFixed(2)} (UTR: ${payment.utr_number ?? "verified"}).`
                  : `${payment.booking.patientName} (${payment.booking.patientPhone}) paid the advance fee (UTR: ${payment.utr_number ?? "verified"}).`,
              },
            });
          }

          if (payment.booking.patientId) {
            await tx.notification.create({
              data: {
                userId: payment.booking.patientId,
                bookingId: payment.bookingId,
                title: isFinal
                  ? "Final Bill Payment Approved"
                  : "Advance Payment Approved",
                message: isFinal
                  ? `Your final bill payment for ${payment.booking.hospital.name} has been verified.`
                  : `Your advance payment for ${payment.booking.hospital.name} is verified and sent to the hospital.`,
              },
            });
          }
        } else {
          await tx.payment.update({
            where: { id: payment.id },
            data: { status: "failed" },
          });

          if (isFinal) {
            await tx.booking.update({
              where: { id: payment.bookingId },
              data: { final_payment_status: "unpaid" },
            });
          }

          if (payment.booking.patientId) {
            await tx.notification.create({
              data: {
                userId: payment.booking.patientId,
                bookingId: payment.bookingId,
                title: "UPI Payment Rejected",
                message: `Your UPI UTR (${payment.utr_number ?? "N/A"}) for ${payment.booking.hospital.name} could not be verified. Please retry with a valid UTR.`,
              },
            });
          }
        }
      });

      await publishBookingUpdate({
        bookingId: payment.bookingId,
        hospitalId: payment.hospitalId,
        patientId: payment.booking.patientId,
        status: payment.booking.status,
        isEmergency: payment.booking.isEmergency,
        updatedAt: now.toISOString(),
      });

      return jsonOk(
        {
          ok: true,
          status: action === "approve" ? "paid" : "failed",
        },
        200
      );
    }

    // Fallback: Final bill verification keyed by booking.id (when advance already had a paid Payment row)
    const booking = await prisma.booking.findFirst({
      where: {
        id,
        final_payment_status: "pending_verification",
      },
      select: {
        id: true,
        patientId: true,
        hospitalId: true,
        patientName: true,
        status: true,
        isEmergency: true,
        patient_due: true,
        hospital: { select: { userId: true, name: true } },
        payment: { select: { utr_number: true } },
      },
    });

    if (!booking) {
      return jsonError("Pending payment verification record not found", 404);
    }

    await prisma.$transaction(async (tx) => {
      if (action === "approve") {
        await tx.booking.update({
          where: { id: booking.id },
          data: { final_payment_status: "paid" },
        });

        if (booking.hospital.userId) {
          await tx.notification.create({
            data: {
              userId: booking.hospital.userId,
              bookingId: booking.id,
              title: "Final Bill UPI Verified",
              message: `${booking.patientName} paid the final due amount of ₹${toNumber(
                booking.patient_due,
                0
              ).toFixed(2)}${
                booking.payment?.utr_number
                  ? ` (UTR: ${booking.payment.utr_number})`
                  : ""
              }.`,
            },
          });
        }

        if (booking.patientId) {
          await tx.notification.create({
            data: {
              userId: booking.patientId,
              bookingId: booking.id,
              title: "Final Bill Payment Approved",
              message: `Your final bill payment for ${booking.hospital.name} has been verified.`,
            },
          });
        }
      } else {
        await tx.booking.update({
          where: { id: booking.id },
          data: { final_payment_status: "unpaid" },
        });

        if (booking.patientId) {
          await tx.notification.create({
            data: {
              userId: booking.patientId,
              bookingId: booking.id,
              title: "Final Bill UPI Rejected",
              message: `Your final bill UPI UTR for ${booking.hospital.name} could not be verified. Please retry.`,
            },
          });
        }
      }
    });

    await publishBookingUpdate({
      bookingId: booking.id,
      hospitalId: booking.hospitalId,
      patientId: booking.patientId,
      status: booking.status,
      isEmergency: booking.isEmergency,
      updatedAt: now.toISOString(),
    });

    return jsonOk(
      {
        ok: true,
        status: action === "approve" ? "paid" : "failed",
      },
      200
    );
  } catch (err) {
    console.error(
      "PATCH /api/admin/payments/[id]/verify error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to process payment verification", 500);
  }
}
