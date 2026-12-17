import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import {
  computeArriveBy,
  estimateEtaMinutes,
  getPlatformThresholds,
} from "@/lib/eta";
import { toNumber } from "@/lib/geo";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";
import { publishBedUpdate, publishBookingUpdate } from "@/lib/realtime";
import { hospitalBookingActionSchema } from "@/lib/validators";

const uuidSchema = z.string().uuid();

class BookingTransactionError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function generateAdmissionCode(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomBytes(3).toString("hex").toUpperCase();
  const digits = crypto.randomInt(10, 99);
  return `LG-${year}-${suffix}${digits}`;
}

export async function PATCH(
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

    const body = await parseJsonBody(req);
    if (body === null) {
      return jsonError("Invalid JSON request body", 400);
    }

    const parsed = hospitalBookingActionSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const { action, rejectionReason, admissionCode: submittedCode } = parsed.data;
    const { hospital, user } = scope;

    // Preload hospital coords + thresholds when accepting so OSRM fetch stays outside DB transaction.
    let precomputedEta: {
      etaMinutes: number;
      arriveBy: Date;
      admissionCode: string;
    } | null = null;

    if (action === "accept") {
      const [bookingLoc, hospitalLoc, thresholds] = await Promise.all([
        prisma.booking.findFirst({
          where: { id, hospitalId: hospital.id },
          select: { patientLat: true, patientLng: true, eta_minutes: true },
        }),
        prisma.hospital.findUnique({
          where: { id: hospital.id },
          select: { latitude: true, longitude: true },
        }),
        getPlatformThresholds(),
      ]);

      const etaMinutes =
        bookingLoc?.eta_minutes ??
        (hospitalLoc
          ? await estimateEtaMinutes({
              fromLat:
                bookingLoc?.patientLat !== null &&
                bookingLoc?.patientLat !== undefined
                  ? toNumber(bookingLoc.patientLat)
                  : null,
              fromLng:
                bookingLoc?.patientLng !== null &&
                bookingLoc?.patientLng !== undefined
                  ? toNumber(bookingLoc.patientLng)
                  : null,
              toLat: toNumber(hospitalLoc.latitude),
              toLng: toNumber(hospitalLoc.longitude),
              defaultSpeedKmph: thresholds.defaultSpeedKmph,
            })
          : 25);

      precomputedEta = {
        etaMinutes,
        arriveBy: computeArriveBy(
          new Date(),
          etaMinutes,
          thresholds.arrivalGraceMinutes
        ),
        admissionCode: generateAdmissionCode(),
      };
    }

    const runTx = () =>
      prisma.$transaction(
        async (tx) => {
      const booking = await tx.booking.findFirst({
        where: {
          id,
          hospitalId: hospital.id,
        },
        select: {
          id: true,
          patientId: true,
          bedTypeId: true,
          isEmergency: true,
          status: true,
          bedDeducted: true,
          admission_code: true,
          arrived_at: true,
          bedType: {
            select: { name: true },
          },
          payment: {
            select: { status: true },
          },
        },
      });

      if (!booking) {
        throw new BookingTransactionError("Booking not found", 404);
      }

      if (
        hospital.type === "private" &&
        !booking.isEmergency &&
        booking.payment?.status !== "paid" &&
        booking.payment?.status !== "pending_verification"
      ) {
        throw new BookingTransactionError(
          "Private booking payment is not completed yet",
          403
        );
      }

      let nextStatus:
        | "accepted"
        | "rejected"
        | "completed"
        | "arrived"
        | "admitted";
      let nextBedDeducted = booking.bedDeducted;
      let bedsChanged = false;
      let notifTitle = "";
      let notifMessage = "";
      let extraData: Record<string, unknown> = {};

      if (action === "accept") {
        if (booking.status !== "pending") {
          throw new BookingTransactionError(
            `Cannot accept a booking that is ${booking.status}`,
            409
          );
        }

        const decremented = await tx.hospitalBed.updateMany({
          where: {
            hospitalId: hospital.id,
            bedTypeId: booking.bedTypeId,
            availableBeds: { gte: 1 },
          },
          data: {
            availableBeds: { decrement: 1 },
            updatedBy: user.id,
          },
        });

        if (decremented.count === 0) {
          throw new BookingTransactionError(
            `No ${booking.bedType.name} beds left to accept this request.`,
            409
          );
        }

        const bedConfig = await tx.hospitalBed.findUnique({
          where: {
            hospitalId_bedTypeId: {
              hospitalId: hospital.id,
              bedTypeId: booking.bedTypeId,
            },
          },
          select: { commission_percent: true },
        });

        const code = booking.admission_code ?? precomputedEta!.admissionCode;
        nextStatus = "accepted";
        nextBedDeducted = true;
        bedsChanged = true;
        extraData = {
          admission_code: code,
          eta_minutes: precomputedEta!.etaMinutes,
          arrive_by: precomputedEta!.arriveBy,
          commission_percent_applied: bedConfig?.commission_percent ?? 0,
        };
        notifTitle = "Bed Request Accepted";
        notifMessage = `${hospital.name} accepted your ${booking.bedType.name} bed request. Admission Code: ${code}.`;
      } else if (action === "arrive") {
        if (booking.status !== "accepted") {
          throw new BookingTransactionError(
            "Only accepted bookings can be marked arrived",
            409
          );
        }
        nextStatus = "arrived";
        extraData = { arrived_at: new Date() };
        notifTitle = "Arrival Recorded";
        notifMessage = `Your arrival at ${hospital.name} has been confirmed.`;
      } else if (action === "admit") {
        if (booking.status !== "accepted" && booking.status !== "arrived") {
          throw new BookingTransactionError(
            "Only accepted or arrived bookings can start treatment",
            409
          );
        }
        if (
          !submittedCode ||
          !submittedCode.trim() ||
          !booking.admission_code ||
          submittedCode.trim().toUpperCase() !==
            booking.admission_code.toUpperCase()
        ) {
          throw new BookingTransactionError(
            "Valid admission code (LG-YYYY-XXXX) is required and must match this booking",
            400
          );
        }
        const now = new Date();
        nextStatus = "admitted";
        extraData = {
          arrived_at: booking.arrived_at ?? now,
          admitted_at: now,
        };
        notifTitle = "Admission Started";
        notifMessage = `${hospital.name} verified your ID and started treatment (${booking.bedType.name}).`;
      } else if (action === "reject") {
        if (
          booking.status !== "pending" &&
          booking.status !== "accepted" &&
          booking.status !== "arrived"
        ) {
          throw new BookingTransactionError(
            `Cannot reject a booking that is ${booking.status}`,
            409
          );
        }

        if (booking.bedDeducted) {
          const currentBed = await tx.hospitalBed.findUnique({
            where: {
              hospitalId_bedTypeId: {
                hospitalId: hospital.id,
                bedTypeId: booking.bedTypeId,
              },
            },
            select: { availableBeds: true, totalBeds: true },
          });

          if (currentBed && currentBed.availableBeds < currentBed.totalBeds) {
            await tx.hospitalBed.update({
              where: {
                hospitalId_bedTypeId: {
                  hospitalId: hospital.id,
                  bedTypeId: booking.bedTypeId,
                },
              },
              data: {
                availableBeds: { increment: 1 },
                updatedBy: user.id,
              },
            });
            bedsChanged = true;
          }
        }

        nextStatus = "rejected";
        nextBedDeducted = false;
        extraData = {
          rejectionReason: rejectionReason || null,
        };
        notifTitle = "Bed Request Rejected";
        notifMessage = rejectionReason
          ? `${hospital.name} could not fulfill your ${booking.bedType.name} bed request: ${rejectionReason}`
          : `${hospital.name} could not fulfill your ${booking.bedType.name} bed request.`;
      } else {
        if (
          booking.status !== "accepted" &&
          booking.status !== "arrived" &&
          booking.status !== "admitted"
        ) {
          throw new BookingTransactionError(
            "Only active admitted/accepted bookings can be marked completed",
            409
          );
        }

        nextStatus = "completed";
        extraData = { discharged_at: new Date() };
        notifTitle = "Admission Completed";
        notifMessage = `Your ${booking.bedType.name} bed booking at ${hospital.name} has been marked completed.`;
      }

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: nextStatus,
          bedDeducted: nextBedDeducted,
          ...extraData,
        },
        select: {
          id: true,
          patientId: true,
          status: true,
          isEmergency: true,
          bedDeducted: true,
          admission_code: true,
          eta_minutes: true,
          arrive_by: true,
          rejectionReason: true,
          updatedAt: true,
        },
      });

      if (booking.patientId) {
        await tx.notification.create({
          data: {
            userId: booking.patientId,
            bookingId: booking.id,
            title: notifTitle,
            message: notifMessage,
          },
        });
      }

      const refreshedBeds = bedsChanged
        ? await tx.hospitalBed.findMany({
            where: { hospitalId: hospital.id },
            select: {
              bedTypeId: true,
              totalBeds: true,
              availableBeds: true,
              bedType: {
                select: { slug: true, name: true, displayOrder: true },
              },
            },
            orderBy: { bedType: { displayOrder: "asc" } },
          })
        : null;

      return { updatedBooking, refreshedBeds };
        },
        { maxWait: 10000, timeout: 15000 }
      );

    let txResult;
    try {
      txResult = await runTx();
    } catch (txErr) {
      if (
        txErr instanceof Prisma.PrismaClientKnownRequestError &&
        txErr.code === "P2002" &&
        precomputedEta
      ) {
        precomputedEta = {
          ...precomputedEta,
          admissionCode: generateAdmissionCode(),
        };
        txResult = await runTx();
      } else {
        throw txErr;
      }
    }

    const updatedAtIso = txResult.updatedBooking.updatedAt.toISOString();

    await publishBookingUpdate({
      bookingId: txResult.updatedBooking.id,
      hospitalId: hospital.id,
      patientId: txResult.updatedBooking.patientId,
      status: txResult.updatedBooking.status,
      isEmergency: txResult.updatedBooking.isEmergency,
      updatedAt: updatedAtIso,
    });

    if (txResult.refreshedBeds) {
      await publishBedUpdate({
        hospitalId: hospital.id,
        updatedAt: updatedAtIso,
        beds: txResult.refreshedBeds.map((b) => ({
          bedTypeId: b.bedTypeId,
          slug: b.bedType.slug,
          name: b.bedType.name,
          totalBeds: b.totalBeds,
          availableBeds: b.availableBeds,
        })),
      });
    }

    return jsonOk(
      {
        booking: {
          id: txResult.updatedBooking.id,
          status: txResult.updatedBooking.status,
          bedDeducted: txResult.updatedBooking.bedDeducted,
          admissionCode:
            txResult.updatedBooking.status === "admitted" ||
            txResult.updatedBooking.status === "completed"
              ? txResult.updatedBooking.admission_code
              : null,
          etaMinutes: txResult.updatedBooking.eta_minutes,
          arriveBy: txResult.updatedBooking.arrive_by
            ? txResult.updatedBooking.arrive_by.toISOString()
            : null,
          rejectionReason: txResult.updatedBooking.rejectionReason,
          updatedAt: updatedAtIso,
        },
      },
      200
    );
  } catch (err) {
    if (err instanceof BookingTransactionError) {
      return jsonError(err.message, err.status);
    }
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
      console.error("PATCH /api/hospital/me/bookings/[id] prisma error:", err.code, err.message);
      return jsonError(`Booking update failed (${err.code}). Please try again.`, 500);
    }
    console.error(
      "PATCH /api/hospital/me/bookings/[id] error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to update booking status", 500);
  }
}
