import { jsonError, jsonOk } from "@/lib/api";
import { expireOverdueBookings, getPlatformThresholds } from "@/lib/eta";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

export async function GET() {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    await expireOverdueBookings();
    const thresholds = await getPlatformThresholds();

    const rows = await prisma.booking.findMany({
      where: {
        status: { in: ["accepted", "arrived", "admitted"] },
        final_bill_amount: null,
        booking_documents: { none: {} },
      },
      orderBy: [{ admitted_at: "asc" }, { createdAt: "asc" }],
      select: {
        id: true,
        patientName: true,
        patientPhone: true,
        status: true,
        isEmergency: true,
        admission_code: true,
        admitted_at: true,
        arrived_at: true,
        stay_alert_notified_at: true,
        stay_extension_reason: true,
        createdAt: true,
        updatedAt: true,
        hospital: { select: { id: true, name: true, city: true, type: true } },
        bedType: { select: { id: true, name: true } },
      },
    });

    const nowMs = Date.now();

    return jsonOk(
      {
        stayAlertHours: thresholds.stayAlertHours,
        admissions: rows.map((b) => {
          const refDate = b.admitted_at ?? b.arrived_at ?? b.updatedAt;
          const hoursStayed = Number(
            ((nowMs - refDate.getTime()) / (1000 * 60 * 60)).toFixed(1)
          );
          return {
            id: b.id,
            patientName: b.patientName,
            patientPhone: b.patientPhone,
            status: b.status,
            isEmergency: b.isEmergency,
            admissionCode: b.admission_code,
            admittedAt: b.admitted_at ? b.admitted_at.toISOString() : null,
            stayAlertNotifiedAt: b.stay_alert_notified_at
              ? b.stay_alert_notified_at.toISOString()
              : null,
            stayExtensionReason: b.stay_extension_reason,
            hoursStayed,
            isOverStayLimit: hoursStayed > thresholds.stayAlertHours,
            hospital: b.hospital,
            bedType: b.bedType,
            createdAt: b.createdAt.toISOString(),
          };
        }),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/admin/admissions error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load active admissions", 500);
  }
}
