import { haversineKm, toNumber } from "./geo";
import { prisma } from "./prisma";
import { publishBedUpdate, publishBookingUpdate } from "./realtime";

export interface PlatformThresholds {
  arrivalGraceMinutes: number;
  acceptTimeoutMinutes: number;
  defaultSpeedKmph: number;
  stayAlertHours: number;
  maxBookingFee: number;
}

function parseJsonNumber(val: unknown, fallback: number): number {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const n = Number(val);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export async function getPlatformThresholds(): Promise<PlatformThresholds> {
  const rows = await prisma.platform_settings.findMany({
    where: {
      key: {
        in: [
          "arrival_grace_minutes",
          "accept_timeout_minutes",
          "default_speed_kmph",
          "stay_alert_hours",
          "max_booking_fee",
        ],
      },
    },
    select: { key: true, value: true },
  });

  const map = new Map(rows.map((r) => [r.key, r.value]));
  const rawAcceptTimeout = parseJsonNumber(map.get("accept_timeout_minutes"), 20);
  const acceptTimeoutMinutes = Math.min(30, Math.max(15, rawAcceptTimeout));
  return {
    arrivalGraceMinutes: parseJsonNumber(map.get("arrival_grace_minutes"), 30),
    acceptTimeoutMinutes,
    defaultSpeedKmph: parseJsonNumber(map.get("default_speed_kmph"), 30),
    stayAlertHours: parseJsonNumber(map.get("stay_alert_hours"), 48),
    maxBookingFee: parseJsonNumber(map.get("max_booking_fee"), 5000),
  };
}

export async function estimateEtaMinutes(params: {
  fromLat: number | null;
  fromLng: number | null;
  toLat: number;
  toLng: number;
  defaultSpeedKmph?: number;
}): Promise<number> {
  const speed = params.defaultSpeedKmph ?? 30;
  if (
    params.fromLat === null ||
    params.fromLng === null ||
    !Number.isFinite(params.fromLat) ||
    !Number.isFinite(params.fromLng)
  ) {
    return 25;
  }

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${params.fromLng},${params.fromLat};${params.toLng},${params.toLat}?overview=false`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as {
        routes?: Array<{ duration?: number }>;
      };
      const seconds = data.routes?.[0]?.duration;
      if (typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0) {
        return Math.max(5, Math.ceil(seconds / 60));
      }
    }
  } catch {
    // Fallback to Haversine + configured speed
  }

  const km = haversineKm(
    params.fromLat,
    params.fromLng,
    params.toLat,
    params.toLng
  );
  return Math.max(5, Math.ceil((km / Math.max(5, speed)) * 60));
}

export function computeArriveBy(
  acceptedAt: Date,
  etaMinutes: number,
  graceMinutes: number
): Date {
  return new Date(acceptedAt.getTime() + (etaMinutes + graceMinutes) * 60_000);
}

let lastExpiryRunMs = 0;

/**
 * Lazily expires accepted bookings past `arrive_by` without arrival,
 * forfeits any paid advance fee, and returns the reserved bed.
 */
export async function expireOverdueBookings(): Promise<number> {
  const nowMs = Date.now();
  if (nowMs - lastExpiryRunMs < 30_000) return 0;
  lastExpiryRunMs = nowMs;

  const now = new Date(nowMs);
  const thresholds = await getPlatformThresholds();
  const acceptCutoff = new Date(
    nowMs - thresholds.acceptTimeoutMinutes * 60_000
  );

  const [overdue, stalePending] = await Promise.all([
    prisma.booking.findMany({
      where: {
        status: "accepted",
        arrived_at: null,
        arrive_by: { lt: now },
      },
      select: {
        id: true,
        hospitalId: true,
        patientId: true,
        bedTypeId: true,
        isEmergency: true,
        bedDeducted: true,
        hospital: { select: { name: true } },
        bedType: { select: { name: true } },
        payment: { select: { id: true, status: true } },
      },
      take: 50,
    }),
    prisma.booking.findMany({
      where: {
        status: "pending",
        createdAt: { lt: acceptCutoff },
      },
      select: {
        id: true,
        hospitalId: true,
        patientId: true,
        isEmergency: true,
        hospital: { select: { name: true } },
        bedType: { select: { name: true } },
        payment: { select: { id: true, status: true } },
      },
      take: 50,
    }),
  ]);

  let expiredCount = 0;

  for (const pendingBooking of stalePending) {
    // Only auto-expire pending requests that either had no payment required or already submitted/paid
    if (
      pendingBooking.payment &&
      pendingBooking.payment.status === "created"
    ) {
      continue;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.booking.updateMany({
        where: {
          id: pendingBooking.id,
          status: "pending",
        },
        data: {
          status: "expired",
        },
      });
      if (res.count === 0) return false;

      if (pendingBooking.patientId) {
        await tx.notification.create({
          data: {
            userId: pendingBooking.patientId,
            bookingId: pendingBooking.id,
            title: "Bed Request Timed Out",
            message: `${pendingBooking.hospital.name} did not respond within ${thresholds.acceptTimeoutMinutes} minutes. You can retry a nearby hospital or request a refund if you paid.`,
          },
        });
      }
      return true;
    });

    if (updated) {
      expiredCount += 1;
      await publishBookingUpdate({
        bookingId: pendingBooking.id,
        hospitalId: pendingBooking.hospitalId,
        patientId: pendingBooking.patientId,
        status: "expired",
        isEmergency: pendingBooking.isEmergency,
        updatedAt: now.toISOString(),
      });
    }
  }

  if (overdue.length === 0) return expiredCount;

  for (const booking of overdue) {
    const updated = await prisma.$transaction(async (tx) => {
      const res = await tx.booking.updateMany({
        where: {
          id: booking.id,
          status: "accepted",
          arrived_at: null,
        },
        data: {
          status: "expired",
          bedDeducted: false,
        },
      });
      if (res.count === 0) return null;

      let bedRestored = false;
      if (booking.bedDeducted) {
        const bed = await tx.hospitalBed.findUnique({
          where: {
            hospitalId_bedTypeId: {
              hospitalId: booking.hospitalId,
              bedTypeId: booking.bedTypeId,
            },
          },
          select: { availableBeds: true, totalBeds: true },
        });
        if (bed && bed.availableBeds < bed.totalBeds) {
          await tx.hospitalBed.update({
            where: {
              hospitalId_bedTypeId: {
                hospitalId: booking.hospitalId,
                bedTypeId: booking.bedTypeId,
              },
            },
            data: { availableBeds: { increment: 1 } },
          });
          bedRestored = true;
        }
      }

      if (booking.payment?.status === "paid") {
        await tx.payment.update({
          where: { id: booking.payment.id },
          data: { status: "forfeited" },
        });
      }

      if (booking.patientId) {
        await tx.notification.create({
          data: {
            userId: booking.patientId,
            bookingId: booking.id,
            title: "Bed Reservation Expired",
            message: `Your ${booking.bedType.name} reservation at ${booking.hospital.name} expired because arrival was not recorded in time.`,
          },
        });
      }

      const beds = bedRestored
        ? await tx.hospitalBed.findMany({
            where: { hospitalId: booking.hospitalId },
            orderBy: { bedType: { displayOrder: "asc" } },
            select: {
              bedTypeId: true,
              totalBeds: true,
              availableBeds: true,
              bedType: { select: { slug: true, name: true } },
            },
          })
        : null;

      return { beds };
    });

    if (updated) {
      expiredCount += 1;
      const nowIso = new Date().toISOString();
      await publishBookingUpdate({
        bookingId: booking.id,
        hospitalId: booking.hospitalId,
        patientId: booking.patientId,
        status: "expired",
        isEmergency: booking.isEmergency,
        updatedAt: nowIso,
      });
      if (updated.beds) {
        await publishBedUpdate({
          hospitalId: booking.hospitalId,
          updatedAt: nowIso,
          beds: updated.beds.map((b) => ({
            bedTypeId: b.bedTypeId,
            slug: b.bedType.slug,
            name: b.bedType.name,
            totalBeds: b.totalBeds,
            availableBeds: b.availableBeds,
          })),
        });
      }
    }
  }

  void toNumber;
  return expiredCount;
}
