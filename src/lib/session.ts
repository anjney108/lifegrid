import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import { jsonError } from "./api";
import { AUTH_COOKIE_NAME, verifyAuthToken, type UserRole } from "./auth";
import { prisma } from "./prisma";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  hospital: {
    id: string;
    name: string;
    isVerified: boolean;
    isActive: boolean;
  } | null;
}

/**
 * Reads and verifies the httpOnly JWT session cookie and loads the safe user profile.
 * Never selects or exposes passwordHash.
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;

  const payload = await verifyAuthToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      avatar_url: true,
      role: true,
      isActive: true,
      createdAt: true,
      hospital: {
        select: {
          id: true,
          name: true,
          isVerified: true,
          isActive: true,
        },
      },
    },
  });

  if (!user || !user.isActive) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatar_url,
    role: user.role,
    isActive: user.isActive,
    createdAt: user.createdAt,
    hospital: user.hospital,
  };
}

export type RequireSessionResult =
  | { user: SessionUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse };

/**
 * Re-verifies authentication and role inside API route handlers.
 */
export async function requireSessionUser(
  allowedRoles?: UserRole[]
): Promise<RequireSessionResult> {
  const user = await getSessionUser();
  if (!user) {
    return { errorResponse: jsonError("Unauthorized", 401) };
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return { errorResponse: jsonError("Forbidden", 403) };
  }
  return { user };
}
