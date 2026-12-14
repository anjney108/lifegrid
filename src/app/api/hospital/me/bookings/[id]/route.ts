import type { NextRequest } from "next/server";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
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

    const { action, rejectionReason } = parsed.data;
    const { hospital, user } = scope;

    const txResult = await prisma.$transaction(async (tx) => {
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
        booking.payment?.status !== "paid"
      ) {
        throw new BookingTransactionError(
          "Private booking payment is not completed yet",
          403
        );
      }

      let nextStatus: "accepted" | "rejected" | "completed";
      let nextBedDeducted = booking.bedDeducted;
      let bedsChanged = false;
      let notifTitle = "";
      let notifMessage = "";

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

        nextStatus = "accepted";
        nextBedDeducted = true;
        bedsChanged = true;
        notifTitle = "Bed Request Accepted";
        notifMessage = `${hospital.name} accepted your ${booking.bedType.name} bed request.`;
      } else if (action === "reject") {
        if (booking.status !== "pending" && booking.status !== "accepted") {
          throw new BookingTransactionError(
            `Cannot reject a booking that is ${booking.status}`,
            409
          );
        }

        // Restore bed only if it had been previously decremented on accept.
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
        notifTitle = "Bed Request Rejected";
        notifMessage = rejectionReason
          ? `${hospital.name} could not fulfill your ${booking.bedType.name} bed request: ${rejectionReason}`
          : `${hospital.name} could not fulfill your ${booking.bedType.name} bed request.`;
      } else {
        // complete: keeps available_beds unchanged
        if (booking.status !== "accepted") {
          throw new BookingTransactionError(
            "Only accepted bookings can be marked completed",
            409
          );
        }

        nextStatus = "completed";
        notifTitle = "Admission Completed";
        notifMessage = `Your ${booking.bedType.name} bed booking at ${hospital.name} has been marked completed.`;
      }

      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: nextStatus,
          bedDeducted: nextBedDeducted,
          rejectionReason:
            action === "reject" ? rejectionReason || null : undefined,
        },
        select: {
          id: true,
          patientId: true,
          status: true,
          isEmergency: true,
          bedDeducted: true,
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
    });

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
    console.error(
      "PATCH /api/hospital/me/bookings/[id] error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to update booking status", 500);
  }
}
