import { jsonError, jsonOk } from "@/lib/api";
import { toNumber } from "@/lib/geo";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";

export async function GET() {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const [pendingPayments, pendingFinalBookings] = await Promise.all([
      prisma.payment.findMany({
        where: { status: "pending_verification" },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          bookingId: true,
          razorpayOrderId: true,
          amountPaise: true,
          utr_number: true,
          updatedAt: true,
          hospital: { select: { id: true, name: true, city: true } },
          booking: {
            select: {
              patientName: true,
              patientPhone: true,
              final_payment_status: true,
              bedType: { select: { name: true } },
            },
          },
        },
      }),
      prisma.booking.findMany({
        where: { final_payment_status: "pending_verification" },
        orderBy: { updatedAt: "desc" },
        select: {
          id: true,
          patientName: true,
          patientPhone: true,
          patient_due: true,
          updatedAt: true,
          hospital: { select: { id: true, name: true, city: true } },
          bedType: { select: { name: true } },
          payment: {
            select: { id: true, status: true, utr_number: true },
          },
        },
      }),
    ]);

    const seenBookingIds = new Set<string>();
    const items: Array<{
      id: string;
      bookingId: string;
      purpose: "booking_advance" | "final_bill";
      orderId: string;
      utrNumber: string | null;
      amountInr: number;
      patientName: string;
      patientPhone: string;
      hospitalName: string;
      hospitalCity: string;
      bedTypeName: string;
      submittedAt: string;
    }> = [];

    for (const p of pendingPayments) {
      seenBookingIds.add(p.bookingId);
      const isFinal = p.booking.final_payment_status === "pending_verification";
      items.push({
        id: p.id,
        bookingId: p.bookingId,
        purpose: isFinal ? "final_bill" : "booking_advance",
        orderId: p.razorpayOrderId,
        utrNumber: p.utr_number,
        amountInr: Number((p.amountPaise / 100).toFixed(2)),
        patientName: p.booking.patientName,
        patientPhone: p.booking.patientPhone,
        hospitalName: p.hospital.name,
        hospitalCity: p.hospital.city,
        bedTypeName: p.booking.bedType.name,
        submittedAt: p.updatedAt.toISOString(),
      });
    }

    for (const b of pendingFinalBookings) {
      if (seenBookingIds.has(b.id)) continue;
      items.push({
        id: b.id,
        bookingId: b.id,
        purpose: "final_bill",
        orderId: `FINAL-${b.id.slice(0, 8)}`,
        utrNumber: b.payment?.utr_number ?? null,
        amountInr: toNumber(b.patient_due, 0),
        patientName: b.patientName,
        patientPhone: b.patientPhone,
        hospitalName: b.hospital.name,
        hospitalCity: b.hospital.city,
        bedTypeName: b.bedType.name,
        submittedAt: b.updatedAt.toISOString(),
      });
    }

    return jsonOk({ payments: items }, 200);
  } catch (err) {
    console.error(
      "GET /api/admin/payments error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load pending UPI verifications", 500);
  }
}
