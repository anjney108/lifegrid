import { redirect } from "next/navigation";
import {
  HospitalDashboardClient,
  type DashboardBooking,
} from "@/components/hospital/HospitalDashboardClient";
import { expireOverdueBookings, getPlatformThresholds } from "@/lib/eta";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function HospitalDashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/hospital/login?next=/hospital/dashboard");
  if (user.role !== "hospital") redirect("/");

  const hospital = await prisma.hospital.findUnique({
    where: { userId: user.id },
    select: {
      id: true,
      name: true,
      type: true,
      city: true,
      latitude: true,
      longitude: true,
      bookingFee: true,
      imageUrl: true,
      isVerified: true,
      isActive: true,
    },
  });

  if (!hospital || !hospital.isActive) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#0F172A]">
          Hospital Account Unavailable
        </h1>
        <p className="mt-2 text-sm text-[#64748B]">
          No active hospital profile is linked to {user.email}. Please contact a
          LifeGrid administrator.
        </p>
      </main>
    );
  }

  await expireOverdueBookings();
  const thresholds = await getPlatformThresholds();

  const bookingWhere =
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

  const [bedTypes, bedRows, logRows, bookingRows] = await Promise.all([
    prisma.bedType.findMany({
      orderBy: { displayOrder: "asc" },
      select: { id: true, slug: true, name: true, displayOrder: true },
    }),
    prisma.hospitalBed.findMany({
      where: { hospitalId: hospital.id },
      select: {
        bedTypeId: true,
        totalBeds: true,
        availableBeds: true,
        booking_fee: true,
        daily_charge: true,
        commission_percent: true,
        updatedAt: true,
      },
    }),
    prisma.bedUpdateLog.findMany({
      where: { hospitalId: hospital.id },
      orderBy: { changedAt: "desc" },
      take: 10,
      select: {
        id: true,
        previousTotal: true,
        newTotal: true,
        previousAvailable: true,
        newAvailable: true,
        changedAt: true,
        bedType: { select: { name: true } },
      },
    }),
    prisma.booking.findMany({
      where: bookingWhere,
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
        bedType: { select: { id: true, slug: true, name: true } },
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
    }),
  ]);

  const byType = new Map(bedRows.map((r) => [r.bedTypeId, r]));

  const initialBeds = bedTypes.map((bt) => {
    const match = byType.get(bt.id);
    return {
      bedTypeId: bt.id,
      slug: bt.slug,
      name: bt.name,
      displayOrder: bt.displayOrder,
      totalBeds: match?.totalBeds ?? 0,
      availableBeds: match?.availableBeds ?? 0,
      bookingFee: match ? toNumber(match.booking_fee, 0) : 0,
      dailyCharge:
        match && match.daily_charge !== null
          ? toNumber(match.daily_charge, 0)
          : null,
      commissionPercent: match ? toNumber(match.commission_percent, 0) : 0,
      updatedAt: match ? match.updatedAt.toISOString() : null,
    };
  });

  const initialLogs = logRows.map((l) => ({
    id: l.id,
    bedTypeName: l.bedType.name,
    previousTotal: l.previousTotal,
    newTotal: l.newTotal,
    previousAvailable: l.previousAvailable,
    newAvailable: l.newAvailable,
    changedAt: l.changedAt.toISOString(),
  }));

  const initialBookings: DashboardBooking[] = bookingRows.map((b) => ({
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
  }));

  return (
    <HospitalDashboardClient
      hospital={{
        ...hospital,
        latitude: toNumber(hospital.latitude),
        longitude: toNumber(hospital.longitude),
      }}
      operatorEmail={user.email}
      stayAlertHours={thresholds.stayAlertHours}
      maxBookingFee={thresholds.maxBookingFee}
      initialBeds={initialBeds}
      initialLogs={initialLogs}
      initialBookings={initialBookings}
    />
  );
}
