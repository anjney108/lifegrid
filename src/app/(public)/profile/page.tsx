import { redirect } from "next/navigation";
import {
  ProfileClient,
  type ProfileBookingSummary,
  type ProfileUser,
} from "@/components/patient/ProfileClient";
import { toNumber } from "@/lib/geo";
import { getUserMedicalRecords } from "@/lib/medical-records";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    redirect("/login?next=/profile");
  }

  const [profile, bookings, medicalRecords] = await Promise.all([
    prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        auth_provider: true,
        avatar_url: true,
        city: true,
        emergency_contact: true,
        createdAt: true,
      },
    }),
    prisma.booking.findMany({
      where: { patientId: sessionUser.id },
      orderBy: { createdAt: "desc" },
      take: 25,
      select: {
        id: true,
        admission_code: true,
        status: true,
        isEmergency: true,
        final_bill_amount: true,
        patient_due: true,
        final_payment_status: true,
        createdAt: true,
        hospital: {
          select: {
            name: true,
            city: true,
          },
        },
        bedType: {
          select: { name: true },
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
    getUserMedicalRecords(sessionUser.id),
  ]);

  if (!profile) {
    redirect("/login?next=/profile");
  }

  const initialUser: ProfileUser = {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    phone: profile.phone,
    role: profile.role,
    authProvider: profile.auth_provider,
    avatarUrl: profile.avatar_url,
    city: profile.city,
    emergencyContact: profile.emergency_contact,
    createdAt: profile.createdAt.toISOString(),
  };

  const initialBookings: ProfileBookingSummary[] = bookings.map((b) => ({
    id: b.id,
    admissionCode: b.admission_code,
    status: b.status,
    isEmergency: b.isEmergency,
    hospitalName: b.hospital.name,
    hospitalCity: b.hospital.city,
    bedTypeName: b.bedType.name,
    finalBillAmount:
      b.final_bill_amount !== null ? toNumber(b.final_bill_amount) : null,
    patientDue: toNumber(b.patient_due),
    finalPaymentStatus: b.final_payment_status,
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
  }));

  const initialRecords = medicalRecords.map((r) => ({
    id: r.id,
    title: r.title,
    notes: r.notes,
    fileName: r.fileName,
    fileUrl: r.fileUrl ? `/api/profile/records/${r.id}` : null,
    createdAt: r.createdAt,
  }));

  return (
    <ProfileClient
      initialUser={initialUser}
      initialBookings={initialBookings}
      initialRecords={initialRecords}
    />
  );
}
