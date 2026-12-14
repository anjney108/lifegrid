import { jsonError, jsonOk } from "@/lib/api";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const scope = await requireHospitalSession();
    if (scope.errorResponse) return scope.errorResponse;

    const { hospital } = scope;

    // Private hospitals only see paid bookings, EXCEPT emergency bookings which are visible immediately.
    const whereClause =
      hospital.type === "private"
        ? {
            hospitalId: hospital.id,
            OR: [{ isEmergency: true }, { payment: { status: "paid" as const } }],
          }
        : { hospitalId: hospital.id };

    const bookings = await prisma.booking.findMany({
      where: whereClause,
      orderBy: [{ isEmergency: "desc" }, { createdAt: "desc" }],
      take: 100,
      select: {
        id: true,
        patientName: true,
        patientPhone: true,
        notes: true,
        isEmergency: true,
        status: true,
        rejectionReason: true,
        bedDeducted: true,
        createdAt: true,
        updatedAt: true,
        bedType: {
          select: {
            id: true,
            slug: true,
            name: true,
          },
        },
        payment: {
          select: {
            status: true,
            amountPaise: true,
            paidAt: true,
          },
        },
      },
    });

    return jsonOk(
      {
        hospital,
        bookings: bookings.map((b) => ({
          id: b.id,
          patientName: b.patientName,
          patientPhone: b.patientPhone,
          notes: b.notes,
          isEmergency: b.isEmergency,
          status: b.status,
          rejectionReason: b.rejectionReason,
          bedDeducted: b.bedDeducted,
          bedType: b.bedType,
          payment: b.payment
            ? {
                status: b.payment.status,
                amountPaise: b.payment.amountPaise,
                paidAt: b.payment.paidAt ? b.payment.paidAt.toISOString() : null,
              }
            : null,
          createdAt: b.createdAt.toISOString(),
          updatedAt: b.updatedAt.toISOString(),
        })),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/hospital/me/bookings error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load hospital bookings", 500);
  }
}
