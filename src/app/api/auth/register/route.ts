import type { NextRequest } from "next/server";
import { formatZodError, jsonError, jsonOk, parseJsonBody } from "@/lib/api";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  hashPassword,
  signAuthToken,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rateLimit";
import { registerSchema } from "@/lib/validators";

export async function POST(req: NextRequest) {
  const rate = checkRateLimit(req, {
    keyPrefix: "auth:register",
    limit: 10,
    windowSeconds: 15 * 60,
  });
  if (!rate.allowed) {
    return jsonError(
      "Too many registration attempts. Please try again later.",
      429,
      { "Retry-After": String(rate.retryAfterSeconds) }
    );
  }

  const body = await parseJsonBody(req);
  if (body === null) {
    return jsonError("Invalid JSON request body", 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(formatZodError(parsed.error), 400);
  }

  const { name, email, phone, password } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return jsonError("An account with this email already exists", 409);
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        passwordHash,
        role: "patient",
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    const token = await signAuthToken({ sub: user.id, role: user.role });
    const response = jsonOk({ user }, 201);
    response.cookies.set(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    return response;
  } catch (err) {
    console.error("Register error:", err instanceof Error ? err.message : "unknown");
    return jsonError("Unable to complete registration", 500);
  }
}
