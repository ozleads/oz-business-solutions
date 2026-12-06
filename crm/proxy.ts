import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  LEGACY_PORTAL_COOKIE,
  LEGACY_SESSION_COOKIE,
  PORTAL_COOKIE,
  readCookie,
  readPortalSession,
  readSession,
  SESSION_COOKIE,
} from "@/lib/session";

const STAFF_PUBLIC = new Set(["/login", "/api/auth/login", "/api/intake", "/robots.txt", "/icon"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest"
  ) {
    return NextResponse.next();
  }

  if (pathname === "/api/webhooks/whop" || pathname.startsWith("/api/webhooks/whop/")) {
    return NextResponse.next();
  }

  const isPortal = pathname === "/portal" || pathname.startsWith("/portal/") || pathname.startsWith("/api/portal");
  if (isPortal) {
    const portal = readPortalSession(readCookie(request.cookies, PORTAL_COOKIE, LEGACY_PORTAL_COOKIE));
    const portalPublic = pathname === "/portal/login" || pathname === "/api/portal/login" || pathname === "/api/portal/logout";
    if (!portal && !portalPublic) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Sign in required." }, { status: 401 });
      }
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.search = "as=client";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (portal && pathname === "/portal/login") {
      return NextResponse.redirect(new URL("/portal", request.url));
    }
    return NextResponse.next();
  }

  const session = readSession(readCookie(request.cookies, SESSION_COOKIE, LEGACY_SESSION_COOKIE));
  const isPublic = STAFF_PUBLIC.has(pathname);

  if (!session && !isPublic) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (session && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|fonts/).*)"],
};
