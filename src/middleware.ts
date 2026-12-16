import { NextResponse, type NextRequest } from "next/server";
import {
  AUTH_COOKIE_NAME,
  verifyAuthToken,
  type UserRole,
} from "@/lib/jwt";

function getRequiredRoles(pathname: string): UserRole[] | null {
  if (pathname.startsWith("/my-bookings") || pathname.startsWith("/profile")) {
    return ["patient", "hospital", "admin"];
  }
  if (pathname.startsWith("/hospital/dashboard")) return ["hospital"];
  if (pathname.startsWith("/admin")) return ["admin"];
  return null;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const requiredRoles = getRequiredRoles(pathname);
  if (!requiredRoles) {
    return NextResponse.next();
  }

  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("next", pathname);

  const token = req.cookies.get(AUTH_COOKIE_NAME)?.value;
  if (!token) {
    return NextResponse.redirect(loginUrl);
  }

  const payload = await verifyAuthToken(token);
  if (!payload) {
    const response = NextResponse.redirect(loginUrl);
    response.cookies.delete(AUTH_COOKIE_NAME);
    return response;
  }

  if (!requiredRoles.includes(payload.role)) {
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/my-bookings/:path*",
    "/profile/:path*",
    "/hospital/dashboard/:path*",
    "/admin/:path*",
  ],
};
