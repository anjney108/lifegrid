import type { NextRequest } from "next/server";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { estimateEtaMinutes, getPlatformThresholds } from "@/lib/eta";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";
import { publishPatientLocation } from "@/lib/realtime";
import { requireSessionUser } from "@/lib/session";
import { locationUpdateSchema } from "@/lib/validators";

const uuidSchema = z.string().uuid();

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rate = checkRateLimit(req, {
    keyPrefix: "bookings:location",
    limit: 30,
    windowSeconds: 60,
  });
  if (!rate.allowed) {
    return jsonError("Location updates are too frequent.", 429, {
      "Retry-After": String(rate.retryAfterSeconds),
    });
  }

  const auth = await requireSessionUser(["patient", "hospital", "admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid booking ID", 400);
  }

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = locationUpdateSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  const { lat, lng } = parsed.data;

  try {
    const booking = await prisma.booking.findFirst({
      where: { id, patientId: auth.user.id },
      select: {
        id: true,
        hospitalId: true,
        status: true,
        hospital: { select: { latitude: true, longitude: true } },
      },
    });

    if (!booking) {
      return jsonError("Booking not found", 404);
    }

    if (booking.status !== "accepted") {
      return jsonError(
        "Live location sharing is only active while booking is accepted",
        409
      );
    }

    const thresholds = await getPlatformThresholds();
    const remainingEtaMinutes = await estimateEtaMinutes({
      fromLat: lat,
      fromLng: lng,
      toLat: toNumber(booking.hospital.latitude),
      toLng: toNumber(booking.hospital.longitude),
      defaultSpeedKmph: thresholds.defaultSpeedKmph,
    });

    const now = new Date();
    await prisma.booking.update({
      where: { id: booking.id },
      data: {
        last_lat: lat,
        last_lng: lng,
        last_location_at: now,
        remaining_eta_minutes: remainingEtaMinutes,
      },
    });

    const lastLocationAt = now.toISOString();
    await publishPatientLocation({
      bookingId: booking.id,
      hospitalId: booking.hospitalId,
      lastLat: lat,
      lastLng: lng,
      lastLocationAt,
      remainingEtaMinutes,
    });

    return jsonOk(
      {
        ok: true,
        remainingEtaMinutes,
        lastLocationAt,
      },
      200
    );
  } catch (err) {
    console.error(
      "POST /api/bookings/[id]/location error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to update live location", 500);
  }
}
