import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { publishBedUpdate, publishBookingUpdate } from "@/lib/realtime";
import { requireSessionUser } from "@/lib/session";

const uuidSchema = z.string().uuid();

class CancelError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function PATCH(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireSessionUser(["patient", "hospital", "admin"]);
    if (auth.errorResponse) return auth.errorResponse;

    const { id } = await context.params;
    if (!uuidSchema.safeParse(id).success) {
      return jsonError("Invalid booking ID", 400);
    }

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id, patientId: auth.user.id },
        select: {
          id: true,
          hospitalId: true,
          bedTypeId: true,
          status: true,
          isEmergency: true,
          bedDeducted: true,
          patientName: true,
          bedType: { select: { name: true } },
          hospital: { select: { userId: true, name: true } },
        },
      });

      if (!booking) {
        throw new CancelError("Booking not found", 404);
      }

      if (
        booking.status !== "pending" &&
        booking.status !== "accepted" &&
        booking.status !== "arrived"
      ) {
        throw new CancelError(
          `Cannot cancel a booking that is ${booking.status}`,
          409
        );
      }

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
            data: {
              availableBeds: { increment: 1 },
              updatedBy: auth.user.id,
            },
          });
          bedRestored = true;
        }
      }

      const updated = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "cancelled",
          bedDeducted: false,
        },
        select: { id: true, status: true, updatedAt: true },
      });

      if (booking.hospital.userId) {
        await tx.notification.create({
          data: {
            userId: booking.hospital.userId,
            bookingId: booking.id,
            title: "Booking Cancelled by Patient",
            message: `${booking.patientName} cancelled their ${booking.bedType.name} bed booking.`,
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

      return { booking, updated, beds };
    });

    const updatedAtIso = result.updated.updatedAt.toISOString();

    await publishBookingUpdate({
      bookingId: result.booking.id,
      hospitalId: result.booking.hospitalId,
      patientId: auth.user.id,
      status: "cancelled",
      isEmergency: result.booking.isEmergency,
      updatedAt: updatedAtIso,
    });

    if (result.beds) {
      await publishBedUpdate({
        hospitalId: result.booking.hospitalId,
        updatedAt: updatedAtIso,
        beds: result.beds.map((b) => ({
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
          id: result.updated.id,
          status: result.updated.status,
          updatedAt: updatedAtIso,
        },
      },
      200
    );
  } catch (err) {
    if (err instanceof CancelError) {
      return jsonError(err.message, err.status);
    }
    console.error(
      "PATCH /api/bookings/[id]/cancel error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to cancel booking", 500);
  }
}
