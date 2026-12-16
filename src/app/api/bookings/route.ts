import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { estimateEtaMinutes, getPlatformThresholds } from "@/lib/eta";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";
import { publishBookingUpdate } from "@/lib/realtime";
import { requireSessionUser } from "@/lib/session";
import { createBookingSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    keyPrefix: "bookings:create",
    limit: 15,
    windowSeconds: 15 * 60,
  });
  if (!rate.allowed) {
    return jsonError(
      "Too many booking requests. Please wait before trying again.",
      429,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await parseJsonBody(req);
  if (body === null) {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), 400);
  }

  const {
    hospitalId,
    bedTypeId,
    patientName,
    patientPhone,
    patientArea,
    patientLat,
    patientLng,
    notes,
  } = parsed.data;

  if (auth.user.hospital?.id === hospitalId) {
    return jsonError(
      "Hospital operators cannot book a bed at their own hospital",
      403
    );
  }

  try {
    const hospital = await prisma.hospital.findFirst({
      where: {
        id: hospitalId,
        isVerified: true,
        isActive: true,
      },
      select: {
        id: true,
        userId: true,
        name: true,
        type: true,
        bookingFee: true,
        latitude: true,
        longitude: true,
        hospitalBeds: {
          where: { bedTypeId },
          select: {
            availableBeds: true,
            booking_fee: true,
            bedType: { select: { name: true } },
          },
        },
      },
    });

    if (!hospital) {
      return jsonError("Hospital not found or inactive", 404);
    }

    const bedRow = hospital.hospitalBeds[0];
    if (!bedRow || bedRow.availableBeds <= 0) {
      return jsonError(
        "No beds currently available for the selected bed type",
        409
      );
    }

    const thresholds = await getPlatformThresholds();
    const etaMinutes = await estimateEtaMinutes({
      fromLat: patientLat ?? null,
      fromLng: patientLng ?? null,
      toLat: toNumber(hospital.latitude),
      toLng: toNumber(hospital.longitude),
      defaultSpeedKmph: thresholds.defaultSpeedKmph,
    });

    const isPrivate = hospital.type === "private";
    const bedFee = toNumber(bedRow.booking_fee);
    const effectiveFee = isPrivate
      ? bedFee > 0
        ? bedFee
        : hospital.bookingFee
      : 0;
    const requiresPayment = isPrivate && effectiveFee > 0;

    const booking = await prisma.booking.create({
      data: {
        patientId: auth.user.id,
        hospitalId: hospital.id,
        bedTypeId,
        patientName,
        patientPhone,
        patient_area: patientArea || null,
        patientLat: patientLat ?? null,
        patientLng: patientLng ?? null,
        eta_minutes: etaMinutes,
        notes: notes || null,
        isEmergency: false,
        status: "pending",
      },
      select: {
        id: true,
        status: true,
        eta_minutes: true,
        createdAt: true,
      },
    });

    // Govt (or free) bookings are immediately visible to the hospital.
    if (!requiresPayment) {
      if (hospital.userId) {
        await prisma.notification.create({
          data: {
            userId: hospital.userId,
            bookingId: booking.id,
            title: `New ${bedRow.bedType.name} Bed Request`,
            message: `${patientName} (${patientPhone}) requested a ${bedRow.bedType.name} bed.`,
          },
        });
      }

      await prisma.notification.create({
        data: {
          userId: auth.user.id,
          bookingId: booking.id,
          title: "Bed Request Submitted",
          message: `Your ${bedRow.bedType.name} bed request at ${hospital.name} has been sent.`,
        },
      });

      await publishBookingUpdate({
        bookingId: booking.id,
        hospitalId: hospital.id,
        patientId: auth.user.id,
        status: booking.status,
        isEmergency: false,
        updatedAt: booking.createdAt.toISOString(),
      });
    }

    return jsonOk(
      {
        booking: {
          id: booking.id,
          status: booking.status,
          etaMinutes: booking.eta_minutes,
          createdAt: booking.createdAt.toISOString(),
        },
        requiresPayment,
        bookingFee: effectiveFee,
      },
      201
    );
  } catch (err) {
    console.error(
      "POST /api/bookings error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to create bed booking", 500);
  }
}
