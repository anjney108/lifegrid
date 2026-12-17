import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { toNumber } from "@/lib/geo";
import { getUserMedicalRecords } from "@/lib/medical-records";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";
import { updateProfileSchema } from "@/lib/validators";

export async function GET() {
  try {
    const auth = await requireSessionUser(["patient", "hospital", "admin"]);
    if (auth.errorResponse) return auth.errorResponse;

    const [profile, bookings, medicalRecords] = await Promise.all([
      prisma.user.findUnique({
        where: { id: auth.user.id },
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
        where: { patientId: auth.user.id },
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
              id: true,
              name: true,
              city: true,
              type: true,
              bookingFee: true,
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
      getUserMedicalRecords(auth.user.id),
    ]);

    if (!profile) {
      return jsonError("User not found", 404);
    }

    return jsonOk(
      {
        user: {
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
        },
        bookings: bookings.map((b) => ({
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
        })),
        medicalRecords: medicalRecords.map((r) => ({
          id: r.id,
          title: r.title,
          notes: r.notes,
          fileName: r.fileName,
          fileUrl: r.fileUrl ? `/api/profile/records/${r.id}` : null,
          createdAt: r.createdAt,
        })),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/profile error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load profile", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireSessionUser(["patient", "hospital", "admin"]);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await parseJsonBody(req);
    if (body === null) {
      return jsonError("Invalid JSON request body", 400);
    }

    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(formatZodError(parsed.error), 400);
    }

    const {
      name,
      phone,
      city,
      emergencyContact,
      emergency_contact,
      currentPassword,
      newPassword,
    } = parsed.data;

    const resolvedEmergencyContact =
      (emergencyContact ?? emergency_contact ?? "").trim() || null;

    const existing = await prisma.user.findUnique({
      where: { id: auth.user.id },
      select: {
        id: true,
        auth_provider: true,
        passwordHash: true,
      },
    });

    if (!existing) {
      return jsonError("User not found", 404);
    }

    let nextPasswordHash: string | undefined;
    if (newPassword && newPassword.length > 0) {
      if (existing.auth_provider !== "local" || !existing.passwordHash) {
        return jsonError(
          "Password change is only available for local accounts",
          400
        );
      }
      if (!currentPassword) {
        return jsonError("Current password is required", 400);
      }
      const validCurrent = await verifyPassword(
        currentPassword,
        existing.passwordHash
      );
      if (!validCurrent) {
        return jsonError("Current password is incorrect", 400);
      }
      nextPasswordHash = await hashPassword(newPassword);
    }

    const updated = await prisma.user.update({
      where: { id: auth.user.id },
      data: {
        name,
        phone: phone?.trim() || null,
        city: city?.trim() || null,
        emergency_contact: resolvedEmergencyContact,
        ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
        updatedAt: new Date(),
      },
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
    });

    return jsonOk(
      {
        user: {
          id: updated.id,
          name: updated.name,
          email: updated.email,
          phone: updated.phone,
          role: updated.role,
          authProvider: updated.auth_provider,
          avatarUrl: updated.avatar_url,
          city: updated.city,
          emergencyContact: updated.emergency_contact,
          createdAt: updated.createdAt.toISOString(),
        },
      },
      200
    );
  } catch (err) {
    console.error(
      "PATCH /api/profile error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to update profile", 500);
  }
}
