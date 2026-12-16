import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  signAuthToken,
  verifyPassword,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";
import { loginSchema } from "@/lib/validators";

// Precomputed dummy bcrypt hash to equalize timing when email is not found.
const DUMMY_BCRYPT_HASH =
  "$2b$12$CwTycUXWue0Thq9StjUM0uJ8hN6S8R6J2u1kR4c/9wH4V0k3O2W6e";

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    keyPrefix: "auth:login",
    limit: 15,
    windowSeconds: 15 * 60,
  });
  if (!rate.allowed) {
    return jsonError(
      "Too many login attempts. Please try again later.",
      429,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  const body = await parseJsonBody(req);
  if (body === null) {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), 400);
  }

  const { email, password, role: requestedRole } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        passwordHash: true,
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

    if (user && user.passwordHash === null) {
      return jsonError("This account uses Google Sign-In", 400);
    }

    const passwordValid = await verifyPassword(
      password,
      user && user.passwordHash ? user.passwordHash : DUMMY_BCRYPT_HASH
    );

    if (!user || !passwordValid) {
      return jsonError("Invalid email or password", 401);
    }

    if (!user.isActive) {
      return jsonError("This account has been deactivated", 403);
    }

    if (requestedRole && user.role !== requestedRole) {
      return jsonError(
        `This account is registered as "${user.role}", not "${requestedRole}". Please select the matching role.`,
        403
      );
    }

    if (user.role === "hospital" && (!user.hospital || !user.hospital.isActive)) {
      return jsonError("Hospital account is inactive or not linked", 403);
    }

    const token = await signAuthToken({ sub: user.id, role: user.role });

    const safeUser = {
      id: user.id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt,
      hospital: user.hospital,
    };

    const response = jsonOk({ user: safeUser }, 200);
    response.cookies.set(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    return response;
  } catch (err) {
    console.error("Login error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to sign in", 500);
  }
}
