import { cookies } from "next/headers";
import { LEGACY_PORTAL_COOKIE, PORTAL_COOKIE, sessionCookieOptions } from "@/lib/session";

export async function POST() {
  const jar = await cookies();
  const cleared = { ...sessionCookieOptions, maxAge: 0 };
  jar.set(PORTAL_COOKIE, "", cleared);
  jar.set(LEGACY_PORTAL_COOKIE, "", cleared);
  return Response.json({ ok: true });
}
