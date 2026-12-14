import { SignJWT, jwtVerify } from "jose";

export type UserRole = "patient" | "hospital" | "admin";

export interface AuthTokenPayload {
  sub: string;
  role: UserRole;
}

export const AUTH_COOKIE_NAME = "lifegrid_token";
export const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

function getSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET environment variable must be set (minimum 16 characters)."
    );
  }
  return new TextEncoder().encode(secret);
}

function isUserRole(value: unknown): value is UserRole {
  return value === "patient" || value === "hospital" || value === "admin";
}

export async function signAuthToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({ role: payload.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifyAuthToken(
  token: string
): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ["HS256"],
    });
    if (typeof payload.sub !== "string" || !isUserRole(payload.role)) {
      return null;
    }
    return {
      sub: payload.sub,
      role: payload.role,
    };
  } catch {
    return null;
  }
}
