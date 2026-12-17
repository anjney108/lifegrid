import type { NextRequest } from "next/server";
import { z } from "zod";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";
import { patchHospitalAdminSchema } from "@/lib/validators";

const uuidSchema = z.string().uuid();

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid hospital ID", 400);
  }

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = patchHospitalAdminSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  try {
    const existing = await prisma.hospital.findUnique({
      where: { id },
      select: { id: true, type: true },
    });
    if (!existing) return jsonError("Hospital not found", 404);

    const { isVerified, isActive, bookingFee, beds } = parsed.data;

    await prisma.$transaction(async (tx) => {
      await tx.hospital.update({
        where: { id },
        data: {
          ...(typeof isVerified === "boolean" ? { isVerified } : {}),
          ...(typeof isActive === "boolean" ? { isActive } : {}),
          ...(typeof bookingFee === "number"
            ? {
                bookingFee:
                  existing.type === "government" ? 0 : bookingFee,
              }
            : {}),
        },
      });

      if (beds && beds.length > 0) {
        for (const item of beds) {
          await tx.hospitalBed.upsert({
            where: {
              hospitalId_bedTypeId: {
                hospitalId: id,
                bedTypeId: item.bedTypeId,
              },
            },
            update: {
              ...(typeof item.bookingFee === "number"
                ? { booking_fee: item.bookingFee }
                : {}),
              ...(item.dailyCharge !== undefined
                ? { daily_charge: item.dailyCharge }
                : {}),
              ...(typeof item.commissionPercent === "number"
                ? { commission_percent: item.commissionPercent }
                : {}),
            },
            create: {
              hospitalId: id,
              bedTypeId: item.bedTypeId,
              totalBeds: 0,
              availableBeds: 0,
              booking_fee: item.bookingFee ?? 0,
              daily_charge: item.dailyCharge ?? null,
              commission_percent: item.commissionPercent ?? 0,
            },
          });
        }
      }
    });

    return jsonOk({ ok: true }, 200);
  } catch (err) {
    console.error(
      "PATCH /api/admin/hospitals/[id] error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to update hospital", 500);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return jsonError("Invalid hospital ID", 400);
  }

  try {
    const existing = await prisma.hospital.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        _count: { select: { bookings: true } },
      },
    });
    if (!existing) return jsonError("Hospital not found", 404);

    if (existing._count.bookings > 0) {
      await prisma.hospital.update({
        where: { id },
        data: { isActive: false, isVerified: false },
      });
      return jsonOk(
        {
          ok: true,
          mode: "soft",
          message: `${existing.name} has existing bookings and was deactivated (soft-deleted).`,
        },
        200
      );
    }

    await prisma.hospital.delete({ where: { id } });
    return jsonOk(
      {
        ok: true,
        mode: "hard",
        message: `${existing.name} permanently deleted.`,
      },
      200
    );
  } catch (err) {
    console.error(
      "DELETE /api/admin/hospitals/[id] error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to delete hospital", 500);
  }
}
