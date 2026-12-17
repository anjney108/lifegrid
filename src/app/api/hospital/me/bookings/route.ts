import { jsonError, jsonOk } from "@/lib/api";
import { expireOverdueBookings, getPlatformThresholds } from "@/lib/eta";
import { toNumber } from "@/lib/geo";
import { requireHospitalSession } from "@/lib/hospitalScope";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const scope = await requireHospitalSession();
    if (scope.errorResponse) return scope.errorResponse;

    await expireOverdueBookings();
    const thresholds = await getPlatformThresholds();

    const { hospital } = scope;

    // Private hospitals see paid bookings, UTR-submitted (pending_verification) bookings, and emergency bookings.
    const whereClause =
      hospital.type === "private"
        ? {
            hospitalId: hospital.id,
            OR: [
              { isEmergency: true },
              {
                payment: {
                  status: { in: ["paid" as const, "pending_verification" as const] },
                },
              },
            ],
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
        patient_area: true,
        notes: true,
        isEmergency: true,
        status: true,
        rejectionReason: true,
        bedDeducted: true,
        admission_code: true,
        eta_minutes: true,
        arrive_by: true,
        arrived_at: true,
        admitted_at: true,
        discharged_at: true,
        final_bill_amount: true,
        advance_adjusted: true,
        patient_due: true,
        final_payment_status: true,
        commission_amount: true,
        stay_alert_notified_at: true,
        stay_extension_reason: true,
        last_lat: true,
        last_lng: true,
        last_location_at: true,
        remaining_eta_minutes: true,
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
            utr_number: true,
            paidAt: true,
          },
        },
        booking_documents: {
          orderBy: { uploaded_at: "desc" },
          select: {
            id: true,
            doc_type: true,
            file_name: true,
            file_url: true,
            uploaded_at: true,
          },
        },
      },
    });

    return jsonOk(
      {
        hospital,
        stayAlertHours: thresholds.stayAlertHours,
        bookings: bookings.map((b) => ({
          id: b.id,
          patientName: b.patientName,
          patientPhone: b.patientPhone,
          patientArea: b.patient_area,
          notes: b.notes,
          isEmergency: b.isEmergency,
          status: b.status,
          rejectionReason: b.rejectionReason,
          bedDeducted: b.bedDeducted,
          admissionCode:
            b.status === "admitted" || b.status === "completed"
              ? b.admission_code
              : b.status === "accepted" || b.status === "arrived"
                ? b.admission_code
                  ? `${b.admission_code.slice(0, 8)}****`
                  : null
                : null,
          etaMinutes: b.eta_minutes,
          arriveBy: b.arrive_by ? b.arrive_by.toISOString() : null,
          arrivedAt: b.arrived_at ? b.arrived_at.toISOString() : null,
          admittedAt: b.admitted_at ? b.admitted_at.toISOString() : null,
          dischargedAt: b.discharged_at ? b.discharged_at.toISOString() : null,
          finalBillAmount:
            b.final_bill_amount !== null ? toNumber(b.final_bill_amount) : null,
          advanceAdjusted: toNumber(b.advance_adjusted),
          patientDue: toNumber(b.patient_due),
          finalPaymentStatus: b.final_payment_status,
          commissionAmount: toNumber(b.commission_amount),
          stayAlertNotifiedAt: b.stay_alert_notified_at
            ? b.stay_alert_notified_at.toISOString()
            : null,
          stayExtensionReason: b.stay_extension_reason,
          lastLat: b.last_lat,
          lastLng: b.last_lng,
          lastLocationAt: b.last_location_at
            ? b.last_location_at.toISOString()
            : null,
          remainingEtaMinutes: b.remaining_eta_minutes,
          bedType: b.bedType,
          payment: b.payment
            ? {
                status: b.payment.status,
                amountPaise: b.payment.amountPaise,
                utrNumber: b.payment.utr_number,
                paidAt: b.payment.paidAt ? b.payment.paidAt.toISOString() : null,
              }
            : null,
          documents: b.booking_documents.map((d) => ({
            id: d.id,
            docType: d.doc_type,
            fileName: d.file_name,
            fileUrl: `/api/documents/${d.id}`,
            uploadedAt: d.uploaded_at.toISOString(),
          })),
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
