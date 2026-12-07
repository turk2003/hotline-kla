import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE, adminCookieValue, safeEqual } from "@/lib/token";

// The app is open: anyone with the address can view and log jobs.
// Only /admin needs the PIN. Server actions re-check via requireAdmin().
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname === "/admin/login") return NextResponse.next();
  const admin = request.cookies.get(ADMIN_COOKIE)?.value ?? "";
  if (!safeEqual(admin, await adminCookieValue())) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
