import { cookies } from "next/headers";
import { LEGACY_SESSION_COOKIE, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export async function POST() {
  const jar = await cookies();
  const cleared = { ...sessionCookieOptions, maxAge: 0 };
  jar.set(SESSION_COOKIE, "", cleared);
  jar.set(LEGACY_SESSION_COOKIE, "", cleared);
  return Response.json({ ok: true });
}
