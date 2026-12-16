import type { NextRequest } from "next/server";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";
import { stayAlertNotifySchema } from "@/lib/validators";

const uuidSchema = z.string().uuid();

export async function POST(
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

    const parsed = stayAlertNotifySchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const booking = await prisma.booking.findFirst({
      where: {
        id,
        hospitalId: scope.hospital.id,
        status: { in: ["accepted", "arrived", "admitted"] },
      },
      select: {
        id: true,
        patientName: true,
        admission_code: true,
      },
    });

    if (!booking) {
      return jsonError("Active booking not found", 404);
    }

    const now = new Date();
    const admins = await prisma.user.findMany({
      where: { role: "admin", isActive: true },
      select: { id: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          stay_alert_notified_at: now,
          stay_extension_reason: parsed.data.reason,
        },
      });

      if (admins.length > 0) {
        await tx.notification.createMany({
          data: admins.map((admin) => ({
            userId: admin.id,
            bookingId: booking.id,
            title: `Extended Stay Alert: ${scope.hospital.name}`,
            message: `${booking.patientName} (${
              booking.admission_code ?? booking.id
            }) extended stay reason: ${parsed.data.reason}`,
          })),
        });
      }
    });

    return jsonOk(
      {
        ok: true,
        stayAlertNotifiedAt: now.toISOString(),
        reason: parsed.data.reason,
      },
      200
    );
  } catch (err) {
    console.error(
      "POST /api/hospital/me/bookings/[id]/stay-alert error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to submit stay extension notice", 500);
  }
}
