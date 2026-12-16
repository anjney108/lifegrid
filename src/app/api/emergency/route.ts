import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { estimateEtaMinutes, getPlatformThresholds } from "@/lib/eta";
import { haversineKm, toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";
import { publishBookingUpdate } from "@/lib/realtime";
import { getSessionUser } from "@/lib/session";
import { emergencyRequestSchema } from "@/lib/validators";

interface NearbyIdRow {
  id: string;
  distance_km: number;
}

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    keyPrefix: "public:emergency",
    limit: 10,
    windowSeconds: 10 * 60,
  });
  if (!rate.allowed) {
    return jsonError(
      "Too many emergency requests from this device. Please call the emergency helpline or 108 directly.",
      429,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  const body = await parseJsonBody(req);
  if (body === null) {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = emergencyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), 400);
  }

  const { name, phone, bedTypeId, lat, lng, hospitalId, notes } = parsed.data;

  try {
    const bedType = await prisma.bedType.findUnique({
      where: { id: bedTypeId },
      select: { id: true, name: true },
    });
    if (!bedType) {
      return jsonError("Selected bed type was not found", 400);
    }

    const sessionUser = await getSessionUser();

    let chosenHospital: {
      id: string;
      userId: string | null;
      name: string;
      type: string;
      phone: string;
      address: string;
      city: string;
      latitude: number;
      longitude: number;
      distanceKm: number;
    } | null = null;

    if (hospitalId) {
      const h = await prisma.hospital.findFirst({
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
          phone: true,
          address: true,
          city: true,
          latitude: true,
          longitude: true,
          hospitalBeds: {
            where: { bedTypeId, availableBeds: { gt: 0 } },
            select: { availableBeds: true },
          },
        },
      });

      if (!h) {
        return jsonError("Selected hospital is not available", 404);
      }
      if (h.hospitalBeds.length === 0) {
        return jsonError(
          `No ${bedType.name} beds currently available at ${h.name}`,
          409
        );
      }

      const hLat = toNumber(h.latitude);
      const hLng = toNumber(h.longitude);
      chosenHospital = {
        id: h.id,
        userId: h.userId,
        name: h.name,
        type: h.type,
        phone: h.phone,
        address: h.address,
        city: h.city,
        latitude: hLat,
        longitude: hLng,
        distanceKm: Number(haversineKm(lat, lng, hLat, hLng).toFixed(2)),
      };
    } else {
      const nearby = await prisma.$queryRaw<NearbyIdRow[]>`
        SELECT id, distance_km
        FROM nearby_hospitals(
          ${lat}::double precision,
          ${lng}::double precision,
          100::double precision
        )
      `;

      const distanceById = new Map(
        nearby.map((n) => [n.id, toNumber(n.distance_km)])
      );

      const candidates = await prisma.hospital.findMany({
        where: {
          ...(nearby.length > 0 ? { id: { in: nearby.map((n) => n.id) } } : {}),
          isVerified: true,
          isActive: true,
          hospitalBeds: {
            some: {
              bedTypeId,
              availableBeds: { gt: 0 },
            },
          },
        },
        select: {
          id: true,
          userId: true,
          name: true,
          type: true,
          phone: true,
          address: true,
          city: true,
          latitude: true,
          longitude: true,
        },
      });

      // If no nearby hospital within 100 km had beds, broaden across all verified active hospitals.
      const pool =
        candidates.length > 0
          ? candidates
          : await prisma.hospital.findMany({
              where: {
                isVerified: true,
                isActive: true,
                hospitalBeds: {
                  some: {
                    bedTypeId,
                    availableBeds: { gt: 0 },
                  },
                },
              },
              select: {
                id: true,
                userId: true,
                name: true,
                type: true,
                phone: true,
                address: true,
                city: true,
                latitude: true,
                longitude: true,
              },
            });

      if (pool.length > 0) {
        const sorted = pool
          .map((h) => {
            const hLat = toNumber(h.latitude);
            const hLng = toNumber(h.longitude);
            const dist =
              distanceById.get(h.id) ?? haversineKm(lat, lng, hLat, hLng);
            return {
              id: h.id,
              userId: h.userId,
              name: h.name,
              type: h.type,
              phone: h.phone,
              address: h.address,
              city: h.city,
              latitude: hLat,
              longitude: hLng,
              distanceKm: Number(dist.toFixed(2)),
            };
          })
          .sort((a, b) => a.distanceKm - b.distanceKm);

        chosenHospital = sorted[0] ?? null;
      }
    }

    if (!chosenHospital) {
      return jsonError(
        `No verified hospitals currently have ${bedType.name} beds available. Please call 108 or our emergency helpline immediately.`,
        409
      );
    }

    const thresholds = await getPlatformThresholds();
    const etaMinutes = await estimateEtaMinutes({
      fromLat: lat,
      fromLng: lng,
      toLat: chosenHospital.latitude,
      toLng: chosenHospital.longitude,
      defaultSpeedKmph: thresholds.defaultSpeedKmph,
    });

    const admissionCode = `LG-${new Date().getFullYear()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}${crypto.randomInt(10, 99)}`;

    const booking = await prisma.booking.create({
      data: {
        patientId: sessionUser?.id ?? null,
        hospitalId: chosenHospital.id,
        bedTypeId,
        patientName: name,
        patientPhone: phone,
        notes: notes || null,
        isEmergency: true,
        patientLat: lat,
        patientLng: lng,
        eta_minutes: etaMinutes,
        admission_code: admissionCode,
        status: "pending",
      },
      select: {
        id: true,
        status: true,
        isEmergency: true,
        eta_minutes: true,
        admission_code: true,
        createdAt: true,
      },
    });

    if (chosenHospital.userId) {
      await prisma.notification.create({
        data: {
          userId: chosenHospital.userId,
          bookingId: booking.id,
          title: `EMERGENCY ${bedType.name} Bed Request`,
          message: `Urgent request from ${name} (${phone}) for a ${bedType.name} bed.`,
        },
      });
    }

    if (sessionUser) {
      await prisma.notification.create({
        data: {
          userId: sessionUser.id,
          bookingId: booking.id,
          title: "Emergency Bed Request Sent",
          message: `Your emergency ${bedType.name} bed request has been routed to ${chosenHospital.name}.`,
        },
      });
    }

    await publishBookingUpdate({
      bookingId: booking.id,
      hospitalId: chosenHospital.id,
      patientId: sessionUser?.id ?? null,
      status: booking.status,
      isEmergency: true,
      updatedAt: booking.createdAt.toISOString(),
    });

    return jsonOk(
      {
        booking: {
          id: booking.id,
          status: booking.status,
          isEmergency: booking.isEmergency,
          bedTypeName: bedType.name,
          etaMinutes: booking.eta_minutes,
          admissionCode: booking.admission_code,
          createdAt: booking.createdAt.toISOString(),
        },
        hospital: {
          id: chosenHospital.id,
          name: chosenHospital.name,
          type: chosenHospital.type,
          phone: chosenHospital.phone,
          address: chosenHospital.address,
          city: chosenHospital.city,
          latitude: chosenHospital.latitude,
          longitude: chosenHospital.longitude,
          distanceKm: chosenHospital.distanceKm,
        },
      },
      201
    );
  } catch (err) {
    console.error("POST /api/emergency error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to submit emergency request", 500);
  }
}
