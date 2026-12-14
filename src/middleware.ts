import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  verifyAuthToken,
  type UserRole,
} from "@/lib/jwt";

function getLoginPathForRoute(pathname: string): string {
  if (pathname.startsWith("/hospital/dashboard")) {
    return "/hospital/login";
  }
  return "/login";
}

function getRequiredRole(pathname: string): UserRole | null {
  if (pathname.startsWith("/my-bookings")) return "patient";
  if (pathname.startsWith("/hospital/dashboard")) return "hospital";
  if (pathname.startsWith("/admin")) return "admin";
  return null;
}

function getDefaultHomeForRole(role: UserRole): string {
  switch (role) {
    case "patient":
      return "/my-bookings";
    case "hospital":
      return "/hospital/dashboard";
    case "admin":
      return "/admin";
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const requiredRole = getRequiredRole(pathname);
  if (!requiredRole) {
    return NextResponse.next();
  }

  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    const loginUrl = new URL(getLoginPathForRoute(pathname), req.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  const payload = await verifyAuthToken(token);
  if (!payload) {
    const loginUrl = new URL(getLoginPathForRoute(pathname), req.url);
    loginUrl.searchParams.set("next", pathname);
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(AUTH_COOKIE_NAME);
    return response;
  }

  if (payload.role !== requiredRole) {
    return NextResponse.redirect(
      new URL(getDefaultHomeForRole(payload.role), req.url)
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/my-bookings/:path*", "/hospital/dashboard/:path*", "/admin/:path*"],
};
