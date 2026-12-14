import { redirect } from "next/navigation";
import {
  HospitalDashboardClient,
  type DashboardBooking,
} from "@/components/hospital/HospitalDashboardClient";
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
      bookingFee: true,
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

  const bookingWhere =
    hospital.type === "private"
      ? {
          hospitalId: hospital.id,
          OR: [{ isEmergency: true }, { payment: { status: "paid" as const } }],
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
        notes: true,
        isEmergency: true,
        status: true,
        rejectionReason: true,
        bedDeducted: true,
        createdAt: true,
        updatedAt: true,
        bedType: { select: { id: true, slug: true, name: true } },
        payment: {
          select: { status: true, amountPaise: true, paidAt: true },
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
  }));

  return (
    <HospitalDashboardClient
      hospital={hospital}
      operatorEmail={user.email}
      initialBeds={initialBeds}
      initialLogs={initialLogs}
      initialBookings={initialBookings}
    />
  );
}
