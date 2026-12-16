import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  signAuthToken,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const OAUTH_STATE_COOKIE = "lifegrid_oauth_state";

function getAppBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(
    /\/+$/,
    ""
  );
}

function redirectWithError(baseUrl: string, message: string) {
  const response = NextResponse.redirect(
    new URL(`/login?error=${encodeURIComponent(message)}`, baseUrl)
  );
  response.cookies.delete(OAUTH_STATE_COOKIE);
  return response;
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

interface GoogleUserInfo {
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(req: NextRequest) {
  const baseUrl = getAppBaseUrl();
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return redirectWithError(baseUrl, "Google Sign-In is not configured");
  }

  const { searchParams } = req.nextUrl;
  const oauthError = searchParams.get("error");
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const cookieState = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  if (oauthError) {
    return redirectWithError(baseUrl, "Google sign-in was cancelled or denied");
  }

  if (!code || !state || !cookieState || state !== cookieState) {
    return redirectWithError(baseUrl, "Invalid Google sign-in state");
  }

  try {
    const redirectUri = `${baseUrl}/api/auth/google/callback`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithError(baseUrl, "Failed to verify Google sign-in");
    }

    const tokenData = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenData.access_token) {
      return redirectWithError(baseUrl, "Failed to obtain Google access token");
    }

    const userInfoRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );

    if (!userInfoRes.ok) {
      return redirectWithError(baseUrl, "Unable to fetch Google profile");
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfo;
    if (!profile.email || profile.email_verified === false) {
      return redirectWithError(
        baseUrl,
        "A verified Google email address is required"
      );
    }

    const email = profile.email.trim().toLowerCase();
    const displayName =
      profile.name?.trim().slice(0, 120) || email.split("@")[0] || "Patient";
    const avatarUrl = profile.picture?.trim() || null;

    let user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        role: true,
        isActive: true,
        avatar_url: true,
        hospital: { select: { isActive: true } },
      },
    });

    if (user) {
      if (!user.isActive) {
        return redirectWithError(baseUrl, "This account has been deactivated");
      }
      if (
        user.role === "hospital" &&
        (!user.hospital || !user.hospital.isActive)
      ) {
        return redirectWithError(
          baseUrl,
          "Hospital account is inactive or not linked"
        );
      }
      if (avatarUrl && !user.avatar_url) {
        await prisma.user.update({
          where: { id: user.id },
          data: { avatar_url: avatarUrl, updatedAt: new Date() },
        });
      }
    } else {
      user = await prisma.user.create({
        data: {
          name: displayName,
          email,
          passwordHash: null,
          role: "patient",
          auth_provider: "google",
          avatar_url: avatarUrl,
          isActive: true,
        },
        select: {
          id: true,
          role: true,
          isActive: true,
          avatar_url: true,
          hospital: { select: { isActive: true } },
        },
      });
    }

    const token = await signAuthToken({ sub: user.id, role: user.role });

    const response = NextResponse.redirect(new URL("/", baseUrl));
    response.cookies.delete(OAUTH_STATE_COOKIE);
    response.cookies.set(AUTH_COOKIE_NAME, token, getAuthCookieOptions());
    return response;
  } catch (err) {
    console.error(
      "Google OAuth callback error:",
      err instanceof Error ? err.message : "unknown"
    );
    return redirectWithError(baseUrl, "Unable to complete Google Sign-In");
  }
}
