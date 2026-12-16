import type { NextResponse } from "next/server";
import { jsonError } from "./api";
import { toNumber } from "./geo";
import { prisma } from "./prisma";
import { requireSessionUser, type SessionUser } from "./session";

export interface ScopedHospital {
  id: string;
  name: string;
  type: "government" | "private";
  city: string;
  latitude: number;
  longitude: number;
  bookingFee: number;
  isVerified: boolean;
  isActive: boolean;
}

export type RequireHospitalResult =
  | { user: SessionUser; hospital: ScopedHospital; errorResponse?: never }
  | { user?: never; hospital?: never; errorResponse: NextResponse };

/**
 * Ensures the caller is an authenticated `hospital` user linked to an active hospital.
 * Strictly scopes all hospital queries/mutations to their own hospital record.
 */
export async function requireHospitalSession(): Promise<RequireHospitalResult> {
  const auth = await requireSessionUser(["hospital"]);
  if (auth.errorResponse) {
    return { errorResponse: auth.errorResponse };
  }

  const hospital = await prisma.hospital.findUnique({
    where: { userId: auth.user.id },
    select: {
      id: true,
      name: true,
      type: true,
      city: true,
      latitude: true,
      longitude: true,
      bookingFee: true,
      isVerified: true,
      isActive: true,
    },
  });

  if (!hospital) {
    return {
      errorResponse: jsonError(
        "No hospital profile is linked to this account",
        403
      ),
    };
  }

  if (!hospital.isActive) {
    return {
      errorResponse: jsonError("This hospital account is deactivated", 403),
    };
  }

  return {
    user: auth.user,
    hospital: {
      id: hospital.id,
      name: hospital.name,
      type: hospital.type,
      city: hospital.city,
      latitude: toNumber(hospital.latitude),
      longitude: toNumber(hospital.longitude),
      bookingFee: hospital.bookingFee,
      isVerified: hospital.isVerified,
      isActive: hospital.isActive,
    },
  };
}
