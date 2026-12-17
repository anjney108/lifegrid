import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import {
  fetchRazorpayOrder,
  isDemoPaymentMode,
  verifyDemoFinalBillOrderId,
  verifyRazorpaySignature,
} from "@/lib/razorpay";
import { publishBookingUpdate } from "@/lib/realtime";
import { requireSessionUser } from "@/lib/session";
import { verifyPaymentSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = verifyPaymentSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  const {
    bookingId,
    purpose,
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
    utrNumber,
  } = parsed.data;

  const demoMode = isDemoPaymentMode();
  const cleanUtr = utrNumber?.trim() || "";

  try {
    if (!demoMode) {
      if (!razorpayPaymentId || !razorpaySignature) {
        return jsonError("Missing Razorpay payment ID or signature", 400);
      }

      const signatureValid = verifyRazorpaySignature({
        orderId: razorpayOrderId,
        paymentId: razorpayPaymentId,
        signature: razorpaySignature,
      });

      if (!signatureValid) {
        return jsonError("Invalid Razorpay payment signature", 400);
      }
    } else {
      if (!razorpayOrderId.startsWith("order_demo_")) {
        return jsonError("Invalid demo order ID", 400);
      }
      if (!/^\d{12}$/.test(cleanUtr)) {
        return jsonError(
          "Valid 12-digit UPI UTR / Ref No is required for verification",
          400
        );
      }
    }

    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        patientId: auth.user.id,
      },
      select: {
        id: true,
        hospitalId: true,
        patientName: true,
        patientPhone: true,
        status: true,
        isEmergency: true,
        patient_due: true,
        final_payment_status: true,
        bedType: { select: { name: true } },
        hospital: {
          select: {
            id: true,
            userId: true,
            name: true,
          },
        },
        payment: {
          select: {
            id: true,
            razorpayOrderId: true,
            status: true,
            amountPaise: true,
          },
        },
      },
    });

    if (!booking) {
      return jsonError("Booking not found", 404);
    }

    const effectivePaymentId = demoMode
      ? `pay_demo_${crypto.randomBytes(6).toString("hex")}`
      : razorpayPaymentId!;
    const effectiveSignature = demoMode
      ? `demo_utr:${cleanUtr}`
      : razorpaySignature!;

    if (purpose === "booking_advance") {
      if (!booking.payment || booking.payment.razorpayOrderId !== razorpayOrderId) {
        return jsonError("Order ID does not match this booking", 400);
      }

      if (booking.payment.status === "paid") {
        return jsonOk(
          { ok: true, mode: demoMode ? "demo" : "razorpay", purpose, status: "paid" },
          200
        );
      }

      const now = new Date();

      if (demoMode) {
        await prisma.$transaction(async (tx) => {
          await tx.payment.update({
            where: { id: booking.payment!.id },
            data: {
              razorpayPaymentId: effectivePaymentId,
              razorpaySignature: effectiveSignature,
              utr_number: cleanUtr,
              status: "pending_verification",
            },
          });

          if (booking.hospital.userId) {
            await tx.notification.create({
              data: {
                userId: booking.hospital.userId,
                bookingId: booking.id,
                title: `UTR Submitted: ${booking.bedType.name} Request`,
                message: `${booking.patientName} (${booking.patientPhone}) submitted UPI UTR ${cleanUtr} (pending admin verification).`,
              },
            });
          }

          await tx.notification.create({
            data: {
              userId: auth.user.id,
              bookingId: booking.id,
              title: "Advance UTR Submitted",
              message: `Your UPI UTR (${cleanUtr}) for ${booking.hospital.name} is pending admin verification.`,
            },
          });
        });

        await publishBookingUpdate({
          bookingId: booking.id,
          hospitalId: booking.hospitalId,
          patientId: auth.user.id,
          status: booking.status,
          isEmergency: booking.isEmergency,
          updatedAt: now.toISOString(),
        });

        return jsonOk(
          {
            ok: true,
            mode: "demo",
            purpose,
            status: "pending_verification",
          },
          200
        );
      }

      await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: booking.payment!.id },
          data: {
            razorpayPaymentId: effectivePaymentId,
            razorpaySignature: effectiveSignature,
            status: "paid",
            paidAt: now,
          },
        });

        if (booking.hospital.userId) {
          await tx.notification.create({
            data: {
              userId: booking.hospital.userId,
              bookingId: booking.id,
              title: `New Paid ${booking.bedType.name} Bed Request`,
              message: `${booking.patientName} (${booking.patientPhone}) paid the advance fee for a ${booking.bedType.name} bed.`,
            },
          });
        }

        await tx.notification.create({
          data: {
            userId: auth.user.id,
            bookingId: booking.id,
            title: "Advance Payment Verified",
            message: `Your advance payment for ${booking.hospital.name} is verified and sent to the admission desk.`,
          },
        });
      });

      await publishBookingUpdate({
        bookingId: booking.id,
        hospitalId: booking.hospitalId,
        patientId: auth.user.id,
        status: booking.status,
        isEmergency: booking.isEmergency,
        updatedAt: now.toISOString(),
      });

      return jsonOk(
        { ok: true, mode: "razorpay", purpose, status: "paid" },
        200
      );
    }

    // purpose === "final_bill"
    if (booking.final_payment_status === "paid") {
      return jsonOk(
        { ok: true, mode: demoMode ? "demo" : "razorpay", purpose, status: "paid" },
        200
      );
    }

    const expectedPaise = Math.round(toNumber(booking.patient_due, 0) * 100);
    if (expectedPaise <= 0) {
      return jsonError("No final bill due for this booking", 400);
    }

    if (demoMode) {
      const validDemoOrder = verifyDemoFinalBillOrderId({
        orderId: razorpayOrderId,
        bookingId: booking.id,
        amountPaise: expectedPaise,
      });
      if (!validDemoOrder) {
        return jsonError("Demo order ID does not match final bill due", 400);
      }

      await prisma.$transaction(async (tx) => {
        await tx.booking.update({
          where: { id: booking.id },
          data: { final_payment_status: "pending_verification" },
        });

        if (!booking.payment) {
          await tx.payment.create({
            data: {
              bookingId: booking.id,
              patientId: auth.user.id,
              hospitalId: booking.hospitalId,
              razorpayOrderId,
              razorpayPaymentId: effectivePaymentId,
              razorpaySignature: effectiveSignature,
              utr_number: cleanUtr,
              amountPaise: expectedPaise,
              currency: "INR",
              status: "pending_verification",
            },
          });
        } else {
          await tx.payment.update({
            where: { id: booking.payment.id },
            data: { utr_number: cleanUtr },
          });
        }

        await tx.notification.create({
          data: {
            userId: auth.user.id,
            bookingId: booking.id,
            title: "Final Bill UTR Submitted",
            message: `Your final bill UPI UTR (${cleanUtr}) for ${booking.hospital.name} is pending admin verification.`,
          },
        });
      });

      await publishBookingUpdate({
        bookingId: booking.id,
        hospitalId: booking.hospitalId,
        patientId: auth.user.id,
        status: booking.status,
        isEmergency: booking.isEmergency,
        updatedAt: new Date().toISOString(),
      });

      return jsonOk(
        {
          ok: true,
          mode: "demo",
          purpose,
          status: "pending_verification",
        },
        200
      );
    }

    const remoteOrder = await fetchRazorpayOrder(razorpayOrderId);
    if (
      remoteOrder.notes?.bookingId !== booking.id ||
      remoteOrder.notes?.purpose !== "final_bill" ||
      remoteOrder.amount < expectedPaise
    ) {
      return jsonError("Razorpay order does not match final bill due", 400);
    }

    const now = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: booking.id },
        data: { final_payment_status: "paid" },
      });

      if (booking.hospital.userId) {
        await tx.notification.create({
          data: {
            userId: booking.hospital.userId,
            bookingId: booking.id,
            title: "Final Bill Paid Online",
            message: `${booking.patientName} paid the final due amount of ₹${toNumber(
              booking.patient_due,
              0
            ).toFixed(2)}.`,
          },
        });
      }

      await tx.notification.create({
        data: {
          userId: auth.user.id,
          bookingId: booking.id,
          title: "Final Bill Payment Verified",
          message: `Your final bill payment for ${booking.hospital.name} is complete.`,
        },
      });
    });

    await publishBookingUpdate({
      bookingId: booking.id,
      hospitalId: booking.hospitalId,
      patientId: auth.user.id,
      status: booking.status,
      isEmergency: booking.isEmergency,
      updatedAt: now.toISOString(),
    });

    return jsonOk(
      { ok: true, mode: "razorpay", purpose, status: "paid" },
      200
    );
  } catch (err) {
    console.error(
      "POST /api/payments/verify error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to verify payment", 500);
  }
}
