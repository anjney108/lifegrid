import { Suspense } from "react";
import { redirect } from "next/navigation";
import {
  MyBookingsClient,
  type PatientBookingItem,
} from "@/components/patient/MyBookingsClient";
import { expireOverdueBookings } from "@/lib/eta";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { getRefundMapForUser } from "@/lib/refunds";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function MyBookingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/my-bookings");

  await expireOverdueBookings();

  const [bookings, reviews, refundMap] = await Promise.all([
    prisma.booking.findMany({
      where: { patientId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        hospitalId: true,
        patientName: true,
        patientPhone: true,
        patient_area: true,
        notes: true,
        isEmergency: true,
        status: true,
        rejectionReason: true,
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
        last_lat: true,
        last_lng: true,
        last_location_at: true,
        remaining_eta_minutes: true,
        createdAt: true,
        updatedAt: true,
        bedType: { select: { id: true, name: true, slug: true } },
        hospital: {
          select: {
            id: true,
            name: true,
            type: true,
            phone: true,
            address: true,
            city: true,
            bookingFee: true,
            hospitalBeds: {
              select: { bedTypeId: true, booking_fee: true },
            },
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
    }),
    prisma.review.findMany({
      where: { userId: user.id },
      select: { hospitalId: true },
    }),
    getRefundMapForUser(user.id),
  ]);

  const reviewedIds = new Set(reviews.map((r) => r.hospitalId));

  const initialBookings: PatientBookingItem[] = bookings.map((b) => {
    const matchedBed = b.hospital.hospitalBeds.find(
      (hb) => hb.bedTypeId === b.bedType.id
    );
    const bedFee = matchedBed ? toNumber(matchedBed.booking_fee, 0) : 0;
    const resolvedFee =
      b.hospital.type === "private" && !b.isEmergency ? bedFee : 0;
    const advanceFeeDue =
      resolvedFee > 0 && (!b.payment || b.payment.status !== "paid")
        ? resolvedFee
        : 0;

    return {
      id: b.id,
      hospital: {
        id: b.hospital.id,
        name: b.hospital.name,
        type: b.hospital.type,
        phone: b.hospital.phone,
        address: b.hospital.address,
        city: b.hospital.city,
        bookingFee: b.hospital.bookingFee,
      },
      bedType: b.bedType,
      patientName: b.patientName,
      patientPhone: b.patientPhone,
      patientArea: b.patient_area,
      notes: b.notes,
      isEmergency: b.isEmergency,
      status: b.status,
      rejectionReason: b.rejectionReason,
      admissionCode: b.admission_code,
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
      lastLat: b.last_lat,
      lastLng: b.last_lng,
      lastLocationAt: b.last_location_at
        ? b.last_location_at.toISOString()
        : null,
      remainingEtaMinutes: b.remaining_eta_minutes,
      advanceFeeDue,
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
      hasReviewedHospital: reviewedIds.has(b.hospitalId),
      refundStatus: refundMap.get(b.id)?.status ?? null,
      refundReason: refundMap.get(b.id)?.reason ?? null,
      createdAt: b.createdAt.toISOString(),
      updatedAt: b.updatedAt.toISOString(),
    };
  });

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">
          Loading bookings...
        </div>
      }
    >
      <MyBookingsClient
        user={{ id: user.id, name: user.name, email: user.email }}
        initialBookings={initialBookings}
      />
    </Suspense>
  );
}
