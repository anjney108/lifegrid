import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { toNumber } from "@/lib/geo";
import { getGlobalBedPricing } from "@/lib/globalPricing";
import { prisma } from "@/lib/prisma";
import { requireSessionUser } from "@/lib/session";
import { createHospitalAdminSchema } from "@/lib/validators";

export async function GET() {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  try {
    const hospitals = await prisma.hospital.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        type: true,
        registrationNumber: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        bookingFee: true,
        imageUrl: true,
        rating: true,
        totalReviews: true,
        isVerified: true,
        isActive: true,
        createdAt: true,
        operator: {
          select: { id: true, name: true, email: true },
        },
        hospitalBeds: {
          orderBy: { bedType: { displayOrder: "asc" } },
          select: {
            bedTypeId: true,
            totalBeds: true,
            availableBeds: true,
            booking_fee: true,
            daily_charge: true,
            commission_percent: true,
            bedType: { select: { id: true, slug: true, name: true } },
          },
        },
        _count: {
          select: { bookings: true },
        },
      },
    });

    return jsonOk(
      {
        hospitals: hospitals.map((h) => ({
          id: h.id,
          name: h.name,
          type: h.type,
          registrationNumber: h.registrationNumber,
          phone: h.phone,
          address: h.address,
          city: h.city,
          state: h.state,
          bookingFee: h.bookingFee,
          imageUrl: h.imageUrl,
          rating: toNumber(h.rating),
          totalReviews: h.totalReviews,
          isVerified: h.isVerified,
          isActive: h.isActive,
          operator: h.operator,
          bookingsCount: h._count.bookings,
          createdAt: h.createdAt.toISOString(),
          beds: h.hospitalBeds.map((b) => ({
            bedTypeId: b.bedTypeId,
            slug: b.bedType.slug,
            name: b.bedType.name,
            totalBeds: b.totalBeds,
            availableBeds: b.availableBeds,
            bookingFee: toNumber(b.booking_fee, 0),
            dailyCharge:
              b.daily_charge !== null ? toNumber(b.daily_charge, 0) : null,
            commissionPercent: toNumber(b.commission_percent, 0),
          })),
        })),
      },
      200
    );
  } catch (err) {
    console.error(
      "GET /api/admin/hospitals error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to load hospitals", 500);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireSessionUser(["admin"]);
  if (auth.errorResponse) return auth.errorResponse;

  const body = await parseJsonBody(req);
  if (body === null) return jsonError("Invalid JSON request body", 400);

  const parsed = createHospitalAdminSchema.safeParse(body);
  if (!parsed.success) return jsonError(formatZodError(parsed.error), 400);

  const d = parsed.data;

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email: d.operatorEmail },
      select: { id: true },
    });
    if (existingUser) {
      return jsonError("An account with this operator email already exists", 409);
    }

    const passwordHash = await hashPassword(d.operatorPassword);
    const [bedTypes, globalBedPricing] = await Promise.all([
      prisma.bedType.findMany({
        orderBy: { displayOrder: "asc" },
        select: { id: true, slug: true },
      }),
      getGlobalBedPricing(),
    ]);
    const pricingByBedId = new Map(
      globalBedPricing.map((item) => [item.bedTypeId, item])
    );

    const emergencyDefaultFee =
      globalBedPricing.find((item) => item.slug === "emergency")?.bookingFee ??
      globalBedPricing[0]?.bookingFee ??
      0;
    const effectiveFee =
      d.type === "government"
        ? 0
        : d.bookingFee > 0
          ? d.bookingFee
          : Math.round(emergencyDefaultFee);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          name: d.operatorName,
          email: d.operatorEmail,
          phone: d.phone,
          passwordHash,
          role: "hospital",
          isActive: true,
        },
        select: { id: true, email: true, name: true },
      });

      const hospital = await tx.hospital.create({
        data: {
          userId: user.id,
          name: d.hospitalName,
          type: d.type,
          registrationNumber: d.registrationNumber || null,
          email: d.hospitalEmail || null,
          phone: d.phone,
          address: d.address,
          city: d.city,
          state: d.state,
          pincode: d.pincode || null,
          latitude: d.latitude,
          longitude: d.longitude,
          bookingFee: effectiveFee,
          description: d.description || null,
          isVerified: d.isVerified,
          isActive: true,
        },
        select: { id: true, name: true },
      });

      if (bedTypes.length > 0) {
        await tx.hospitalBed.createMany({
          data: bedTypes.map((bt) => {
            const globalEntry = pricingByBedId.get(bt.id);
            const bedFee =
              d.type === "government"
                ? 0
                : globalEntry?.bookingFee ?? effectiveFee;
            const bedCommission =
              d.type === "government"
                ? 0
                : globalEntry?.commissionPercent ?? 0;
            return {
              hospitalId: hospital.id,
              bedTypeId: bt.id,
              totalBeds: 0,
              availableBeds: 0,
              booking_fee: bedFee,
              commission_percent: bedCommission,
            };
          }),
        });
      }

      return { hospital, user };
    });

    return jsonOk({ hospital: created.hospital, operator: created.user }, 201);
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      return jsonError("Duplicate email or hospital entry", 409);
    }
    console.error(
      "POST /api/admin/hospitals error:",
      err instanceof Error ? err.message : "unknown"
    );
    return jsonError("Unable to create hospital", 500);
  }
}
