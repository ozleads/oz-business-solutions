import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  LEGACY_PORTAL_COOKIES,
  LEGACY_SESSION_COOKIES,
  PORTAL_COOKIE,
  readCookie,
  readPortalSession,
  readSession,
  SESSION_COOKIE,
} from "@/lib/session";

const STAFF_PUBLIC = new Set([
  "/staff/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/intake",
  "/robots.txt",
  "/icon",
]);

function staffToken(request: NextRequest) {
  return readSession(readCookie(request.cookies, [SESSION_COOKIE, ...LEGACY_SESSION_COOKIES]));
}

function portalToken(request: NextRequest) {
  return readPortalSession(readCookie(request.cookies, [PORTAL_COOKIE, ...LEGACY_PORTAL_COOKIES]));
}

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

  if (pathname === "/api/webhooks/whop" || pathname.startsWith("/api/webhooks/whop/")) return NextResponse.next();
  if (pathname === "/api/webhooks/signalhouse" || pathname.startsWith("/api/webhooks/signalhouse/")) return NextResponse.next();

  if (pathname === "/" || pathname === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = staffToken(request) ? "/staff" : "/staff/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  const isPortal = pathname === "/portal" || pathname.startsWith("/portal/") || pathname.startsWith("/api/portal");
  if (isPortal) {
    const portal = portalToken(request);
    const portalPublic = pathname === "/portal/login" || pathname === "/api/portal/login" || pathname === "/api/portal/logout";
    if (!portal && !portalPublic) {
      if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
      const url = request.nextUrl.clone();
      url.pathname = "/portal/login";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (portal && pathname === "/portal/login") return NextResponse.redirect(new URL("/portal", request.url));
    return NextResponse.next();
  }

  const session = staffToken(request);
  const isPublic = STAFF_PUBLIC.has(pathname);
  if (!session && !isPublic) {
    if (pathname.startsWith("/api/")) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
    const url = request.nextUrl.clone();
    url.pathname = "/staff/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (session && pathname === "/staff/login") return NextResponse.redirect(new URL("/staff", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|fonts/).*)"],
};
