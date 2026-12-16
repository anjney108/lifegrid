import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import {
  createRazorpayOrder,
  getRazorpayKeyId,
  isDemoPaymentMode,
} from "@/lib/razorpay";
import { requireSessionUser } from "@/lib/session";
import { createOrderSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = createOrderSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  const { bookingId, purpose } = parsed.data;

  try {
    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        patientId: auth.user.id,
      },
      select: {
        id: true,
        hospitalId: true,
        bedTypeId: true,
        status: true,
        isEmergency: true,
        patient_due: true,
        final_payment_status: true,
        hospital: {
          select: {
            id: true,
            name: true,
            type: true,
            bookingFee: true,
          },
        },
        payment: {
          select: {
            id: true,
            status: true,
          },
        },
      },
    });

    if (!booking) {
      return jsonError("Booking not found", 404);
    }

    let amountPaise = 0;

    if (purpose === "booking_advance") {
      if (booking.hospital.type !== "private" || booking.isEmergency) {
        return jsonError(
          "Advance payment is only required for non-emergency private hospital bookings",
          400
        );
      }
      if (booking.payment?.status === "paid") {
        return jsonError("Booking advance fee is already paid", 409);
      }
      if (
        booking.status === "cancelled" ||
        booking.status === "rejected" ||
        booking.status === "expired"
      ) {
        return jsonError(`Cannot pay for a ${booking.status} booking`, 409);
      }

      const hospitalBed = await prisma.hospitalBed.findUnique({
        where: {
          hospitalId_bedTypeId: {
            hospitalId: booking.hospitalId,
            bedTypeId: booking.bedTypeId,
          },
        },
        select: { booking_fee: true },
      });

      const bedFeeInr = hospitalBed ? toNumber(hospitalBed.booking_fee, 0) : 0;
      const feeInr = bedFeeInr > 0 ? bedFeeInr : booking.hospital.bookingFee;

      if (feeInr <= 0) {
        return jsonError("No advance booking fee is configured for this bed", 400);
      }

      amountPaise = Math.round(feeInr * 100);
    } else {
      if (booking.final_payment_status === "paid") {
        return jsonError("Final bill is already marked paid", 409);
      }
      const patientDueInr = toNumber(booking.patient_due, 0);
      if (patientDueInr <= 0) {
        return jsonError("No final bill amount due for this booking", 400);
      }
      amountPaise = Math.round(patientDueInr * 100);
    }

    const demoMode = isDemoPaymentMode();
    const receipt = `${purpose === "final_bill" ? "bill" : "adv"}_${booking.id.slice(
      0,
      12
    )}`;

    const order = await createRazorpayOrder({
      amountPaise,
      receipt,
      notes: {
        bookingId: booking.id,
        purpose,
        expectedAmountPaise: String(amountPaise),
      },
    });

    if (purpose === "booking_advance") {
      await prisma.payment.upsert({
        where: { bookingId: booking.id },
        update: {
          razorpayOrderId: order.id,
          amountPaise,
          currency: "INR",
          status: "created",
        },
        create: {
          bookingId: booking.id,
          patientId: auth.user.id,
          hospitalId: booking.hospitalId,
          razorpayOrderId: order.id,
          amountPaise,
          currency: "INR",
          status: "created",
        },
      });
    }

    return jsonOk(
      {
        mode: demoMode ? "demo" : "razorpay",
        demo_mode: demoMode,
        orderId: order.id,
        amount: Number((amountPaise / 100).toFixed(2)),
        amountPaise,
        currency: order.currency,
        purpose,
        hospitalName: booking.hospital.name,
        keyId: getRazorpayKeyId(),
      },
      200
    );
  } catch (err) {
    console.error(
      "POST /api/payments/create-order error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to create payment order", 500);
  }
}
