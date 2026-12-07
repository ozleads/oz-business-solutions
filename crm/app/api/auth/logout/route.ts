import { cookies } from "next/headers";
import { LEGACY_SESSION_COOKIES, SESSION_COOKIE, sessionCookieOptions } from "@/lib/session";

export async function POST() {
  const jar = await cookies();
  const cleared = { ...sessionCookieOptions, maxAge: 0 };
  jar.set(SESSION_COOKIE, "", cleared);
  for (const name of LEGACY_SESSION_COOKIES) jar.set(name, "", cleared);
  return Response.json({ ok: true });
}
